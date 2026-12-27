import { tool, type ToolSet } from 'ai';
import type { UserRow } from '@/lib/services/auth';
import { isServiceError } from '@/lib/services/errors';
import { TOOL_DEFS } from './definitions';

// Same 11 tools as the MCP server, wrapped for the Gemini agent:
// every result is { ok: true, ...data } or { ok: false, error: {code,message,hint} }
// so the model can read guardrail failures and recover.
export function buildAgentTools(user: UserRow): ToolSet {
  const tools: ToolSet = {};
  for (const def of TOOL_DEFS) {
    tools[def.name] = tool({
      description: def.description,
      inputSchema: def.input,
      execute: async (args: Record<string, unknown>) => {
        try {
          const data = await def.run(user, args ?? {});
          return { ok: true, ...data };
        } catch (err) {
          if (isServiceError(err)) {
            return { ok: false, error: err.toJSON() };
          }
          return {
            ok: false,
            error: {
              code: 'INTERNAL_ERROR',
              message: err instanceof Error ? err.message : String(err),
            },
          };
        }
      },
    });
  }
  return tools;
}
