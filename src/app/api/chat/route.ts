import {
  streamText,
  convertToModelMessages,
  isStepCount,
  type UIMessage,
} from 'ai';
import { google } from '@ai-sdk/google';
import { resolveToken } from '@/lib/services/auth';
import { buildAgentTools } from '@/lib/agent/tools';
import { buildSystemPrompt } from '@/lib/agent/prompt';

export const runtime = 'nodejs';
export const maxDuration = 60;

function extractBearerToken(request: Request): string | null {
  const authHeader = request.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  return authHeader.substring('Bearer '.length).trim() || null;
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

  const system = await buildSystemPrompt(user);

  let result;
  try {
    result = streamText({
      model: google('gemini-3.5-flash-lite'),
      system,
      messages: await convertToModelMessages(messages),
      tools: buildAgentTools(user),
      stopWhen: isStepCount(12),
      temperature: 0.3,
    });
  } catch (err) {
    console.error('Chat model setup error:', err);
    return Response.json(
      { error: 'model_unavailable', message: 'The ordering agent is temporarily unavailable. Please try again later.' },
      { status: 503 }
    );
  }

  return result.toUIMessageStreamResponse();
}
