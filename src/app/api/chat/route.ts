import {
  streamText,
  convertToModelMessages,
  isStepCount,
  type UIMessage,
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

async function runChatStream(
  user: UserRow,
  messages: UIMessage[],
): Promise<{ providerInfo: ProviderInfo; result: ReturnType<typeof streamText> }> {
  const primaryModel = google('gemini-3.5-flash-lite');
  const fallbackModel = groq('openai/gpt-oss-120b');

  const attempt = async (
    model: typeof primaryModel | typeof fallbackModel,
    provider: 'google' | 'groq',
    modelName: string,
  ) => {
    const system = await buildSystemPrompt(user);
    const result = streamText({
      model,
      system,
      messages: await convertToModelMessages(messages),
      tools: buildAgentTools(user),
      stopWhen: isStepCount(12),
      temperature: 0.3,
    });
    return { providerInfo: { provider, model: modelName }, result };
  };

  try {
    const result = await attempt(primaryModel, 'google', 'gemini-3.5-flash-lite');
    return result;
  } catch (primaryErr) {
    console.error('Gemini primary failed, falling back to Groq:', primaryErr instanceof Error ? primaryErr.message : String(primaryErr));
    try {
      const result = await attempt(fallbackModel, 'groq', 'openai/gpt-oss-120b');
      return result;
    } catch (fallbackErr) {
      console.error('Groq fallback also failed:', fallbackErr instanceof Error ? fallbackErr.message : String(fallbackErr));
      throw new Error('Both Gemini and Groq are unavailable. Please try again later.');
    }
  }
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
  const messages = body.messages;
  if (!Array.isArray(messages) || messages.length === 0) {
    return Response.json(
      { error: 'bad_request', message: 'messages[] required' },
      { status: 400 }
    );
  }

  try {
    const { result } = await runChatStream(user, messages);
    return result.toUIMessageStreamResponse();
  } catch (err) {
    console.error('Chat error:', err);
    return Response.json(
      { error: 'model_unavailable', message: 'The ordering agent is temporarily unavailable. Please try again later.' },
      { status: 503 }
    );
  }
}
