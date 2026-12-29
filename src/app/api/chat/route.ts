import {
  streamText,
  convertToModelMessages,
  isStepCount,
  toUIMessageStream,
  createUIMessageStreamResponse,
  type UIMessage,
  type UIMessageChunk,
} from 'ai';
import { google } from '@ai-sdk/google';
import { groq } from '@ai-sdk/groq';
import { resolveToken, type UserRow } from '@/lib/services/auth';
import { buildAgentTools } from '@/lib/agent/tools';
import { buildSystemPrompt } from '@/lib/agent/prompt';

export const runtime = 'nodejs';
export const maxDuration = 60;

function extractBearerToken(request: Request): string | null {
  const authHeader = request.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  return authHeader.substring('Bearer '.length).trim() || null;
}

type ProviderInfo = { provider: 'google' | 'groq'; model: string };

type IncomingMessage = { id?: unknown; role?: unknown; parts?: unknown; content?: unknown };

const MESSAGE_ROLES = new Set(['system', 'user', 'assistant']);

// convertToModelMessages() reads message.parts on every message before it does
// anything else, so a caller sending the older { role, content } shape (no
// `parts`) throws "Cannot read properties of undefined (reading 'some')" inside
// warnIfUIMessageHasDeprecatedRawInput() and both providers fail. Rebuild
// `parts` from `content` at the boundary where client JSON enters the SDK.
function legacyContentToParts(content: unknown): UIMessage['parts'] {
  if (typeof content === 'string') {
    return content.length > 0 ? [{ type: 'text', text: content }] : [];
  }
  if (!Array.isArray(content)) return [];
  const parts: UIMessage['parts'] = [];
  for (const item of content) {
    if (item == null || typeof item !== 'object') continue;
    const candidate = item as { type?: unknown; text?: unknown };
    if (candidate.type === 'text' && typeof candidate.text === 'string' && candidate.text.length > 0) {
      parts.push({ type: 'text', text: candidate.text });
    }
  }
  return parts;
}

function toUIMessage(raw: unknown, index: number): UIMessage | null {
  if (raw == null || typeof raw !== 'object') return null;
  const message = raw as IncomingMessage;
  const role: UIMessage['role'] =
    typeof message.role === 'string' && MESSAGE_ROLES.has(message.role)
      ? (message.role as UIMessage['role'])
      : 'user';
  const id = typeof message.id === 'string' && message.id.length > 0 ? message.id : `msg_${index}`;

  let parts: UIMessage['parts'] = Array.isArray(message.parts)
    ? (message.parts as UIMessage['parts'])
    : [];
  if (parts.length === 0) parts = legacyContentToParts(message.content);
  if (parts.length === 0) return null;

  return { id, role, parts };
}

// Keeps messages that already carry `parts` untouched; only shape-varied ones
// are repaired, and messages with no content at all are dropped.
function normalizeMessages(raw: UIMessage[]): UIMessage[] {
  return raw.map(toUIMessage).filter((message): message is UIMessage => message !== null);
}

type StartedAttempt = {
  providerInfo: ProviderInfo;
  stream: ReadableStream<UIMessageChunk>;
};

// Chunks that carry no user-visible content. While only these have been
// emitted, an error means the model call died before any output and the
// request can still be served by the fallback provider.
const PRE_OUTPUT_CHUNKS = new Set<string>(['start', 'start-step']);

type PeekResult =
  | { kind: 'ok'; stream: ReadableStream<UIMessageChunk> }
  | { kind: 'failed'; errorText: string };

function errorTextOf(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}

// Replays what was already buffered, then the rest of the original stream.
function replayBuffered(
  reader: ReadableStreamDefaultReader<UIMessageChunk>,
  buffered: UIMessageChunk[],
): ReadableStream<UIMessageChunk> {
  let index = 0;
  return new ReadableStream<UIMessageChunk>({
    async pull(controller) {
      if (index < buffered.length) {
        controller.enqueue(buffered[index++]);
        return;
      }
      try {
        const { value, done } = await reader.read();
        if (done) controller.close();
        else controller.enqueue(value);
      } catch (err) {
        controller.error(err);
      }
    },
    cancel(reason) {
      return reader.cancel(reason);
    },
  });
}

// Reads the head of a UI stream before anything reaches the client. A failure
// with no output yet can still be moved to the fallback provider; once real
// output has been emitted the stream is handed over untouched, so a later
// error reaches the client instead of restarting the reply mid-flight.
async function peekBeforeOutput(stream: ReadableStream<UIMessageChunk>): Promise<PeekResult> {
  const reader = stream.getReader();
  const buffered: UIMessageChunk[] = [];
  for (;;) {
    const { value, done } = await reader.read();
    if (done) return { kind: 'ok', stream: replayBuffered(reader, buffered) };
    buffered.push(value);
    if (value.type === 'error') {
      const emittedOutput = buffered.some(
        (chunk) => chunk.type !== 'error' && !PRE_OUTPUT_CHUNKS.has(chunk.type),
      );
      if (!emittedOutput) {
        await reader.cancel();
        return { kind: 'failed', errorText: value.errorText };
      }
      return { kind: 'ok', stream: replayBuffered(reader, buffered) };
    }
    if (!PRE_OUTPUT_CHUNKS.has(value.type)) {
      return { kind: 'ok', stream: replayBuffered(reader, buffered) };
    }
  }
}

// streamText() reports provider failures asynchronously, through the stream
// itself, so a try/catch around the call never sees them. Peeking the first
// chunks is what makes the Groq fallback reachable for a real Gemini outage.
async function runChatStream(
  user: UserRow,
  messages: UIMessage[],
): Promise<{ providerInfo: ProviderInfo; stream: ReadableStream<UIMessageChunk> }> {
  const primaryModel = google('gemini-3.5-flash-lite');
  const fallbackModel = groq('openai/gpt-oss-120b');
  const system = await buildSystemPrompt(user);
  const modelMessages = await convertToModelMessages(messages);
  const tools = buildAgentTools(user);

  const start = (
    model: typeof primaryModel | typeof fallbackModel,
    provider: 'google' | 'groq',
    modelName: string,
  ): StartedAttempt => {
    const result = streamText({
      model,
      system,
      messages: modelMessages,
      tools,
      stopWhen: isStepCount(12),
      temperature: 0.3,
    });
    return {
      providerInfo: { provider, model: modelName },
      stream: toUIMessageStream({ stream: result.stream, tools }),
    };
  };

  let primary: StartedAttempt | null = null;
  let primaryFailure: string | null = null;
  try {
    primary = start(primaryModel, 'google', 'gemini-3.5-flash-lite');
  } catch (primaryErr) {
    primaryFailure = errorTextOf(primaryErr);
  }

  if (primary) {
    const peeked = await peekBeforeOutput(primary.stream);
    if (peeked.kind === 'ok') return { providerInfo: primary.providerInfo, stream: peeked.stream };
    primaryFailure = peeked.errorText;
  }

  console.error(`Gemini primary failed, falling back to Groq: ${primaryFailure}`);

  let fallback: StartedAttempt;
  try {
    fallback = start(fallbackModel, 'groq', 'openai/gpt-oss-120b');
  } catch (fallbackErr) {
    console.error('Groq fallback also failed:', errorTextOf(fallbackErr));
    throw new Error('Both Gemini and Groq are unavailable. Please try again later.');
  }

  const fallbackPeek = await peekBeforeOutput(fallback.stream);
  if (fallbackPeek.kind === 'failed') {
    console.error(`Groq fallback also failed: ${fallbackPeek.errorText}`);
    throw new Error('Both Gemini and Groq are unavailable. Please try again later.');
  }

  console.log('Groq fallback engaged: serving reply with openai/gpt-oss-120b');
  return { providerInfo: fallback.providerInfo, stream: fallbackPeek.stream };
}

export async function POST(request: Request) {
  const token = extractBearerToken(request);
  const user = token ? await resolveToken(token) : null;
  if (!user) {
    return Response.json(
      { error: 'unauthorized', message: 'Authorization: Bearer <token> required' },
      { status: 401 }
    );
  }

  let body: { messages?: UIMessage[] };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'bad_request', message: 'Invalid JSON body' }, { status: 400 });
  }
  const messages = normalizeMessages(Array.isArray(body.messages) ? body.messages : []);
  if (messages.length === 0) {
    return Response.json(
      { error: 'bad_request', message: 'messages[] required' },
      { status: 400 }
    );
  }

  try {
    const { stream } = await runChatStream(user, messages);
    return createUIMessageStreamResponse({ stream });
  } catch (err) {
    console.error('Chat error:', err);
    return Response.json(
      { error: 'model_unavailable', message: 'The ordering agent is temporarily unavailable. Please try again later.' },
      { status: 503 }
    );
  }
}
