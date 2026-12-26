import { NextResponse } from 'next/server';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { WebStandardStreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js';
import { resolveToken, UserRow } from '@/lib/services/auth';
import { isServiceError } from '@/lib/services/errors';
import { CartView } from '@/lib/services/cart';
import { TOOL_DEFS, ToolData } from '@/lib/agent/definitions';

export const runtime = 'nodejs';

// ============================================================
// AUTH — bearer token resolved to a user before any transport work
// ============================================================

function extractBearerToken(request: Request): string | null {
  const authHeader = request.headers.get('authorization');
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  return authHeader.substring('Bearer '.length).trim() || null;
}

async function authUser(request: Request): Promise<UserRow | null> {
  const token = extractBearerToken(request);
  if (!token) return null;
  return resolveToken(token);
}

// ============================================================
// TOOL RESULT HELPERS
// ============================================================

function cartSummary(data: CartView): string {
  const n = data.items.reduce((sum, i) => sum + i.quantity, 0);
  const where = data.restaurant ? ` from ${data.restaurant.name}` : '';
  return `Cart: ${data.items.length} line(s), ${n} item(s)${where}, total ₹${data.total} (subtotal ₹${data.subtotal} + fee ₹${data.delivery_fee} + tax ₹${data.tax}), ETA ${data.eta_minutes} min.`;
}

function summarize(name: string, data: ToolData): string {
  switch (name) {
    case 'search_restaurants': {
      const count = (data.count as number) ?? 0;
      if (count === 0) return 'No restaurants matched. Try a broader query, another cuisine, or drop filters.';
      const first = (data.results as Array<{ name: string; is_open: boolean }>).slice(0, 3);
      const names = first.map((r) => `${r.name}${r.is_open ? '' : ' (closed)'}`).join(', ');
      return `Found ${count} restaurant(s): ${names}${count > 3 ? ', …' : ''}.`;
    }
    case 'get_menu': {
      const restaurant = data.restaurant as { name: string };
      const dishes = data.dishes as Array<{ safe_for_you: boolean }>;
      const unsafe = dishes.filter((d) => !d.safe_for_you).length;
      return `Menu for ${restaurant.name}: ${dishes.length} dish(es)${unsafe > 0 ? `, ${unsafe} flagged unsafe for this user` : ''}.`;
    }
    case 'add_to_cart':
    case 'update_cart_item':
    case 'view_cart':
    case 'clear_cart':
      return cartSummary(data as unknown as CartView);
    case 'preview_order': {
      const p = data as unknown as {
        confirmation_id: string;
        expires_at: string;
        total: number;
        requires_high_value_ack: boolean;
        summary: { restaurant: string; items: Array<{ name: string; quantity: number }> };
      };
      const items = p.summary.items.map((i) => `${i.quantity}× ${i.name}`).join(', ');
      return `Preview for ${p.summary.restaurant}: ${items}. Total ₹${p.total}. Confirmation ${p.confirmation_id} valid until ${p.expires_at}.${p.requires_high_value_ack ? ' HIGH VALUE: total is above ₹2,000 — place_order requires acknowledge_high_value=true after the user confirms.' : ''} Do NOT place the order until the user explicitly approves this summary.`;
    }
    case 'place_order': {
      const p = data as unknown as { order_id: string; status: string; total: number; eta_minutes: number };
      return `Order ${p.order_id} placed — status ${p.status}, total ₹${p.total}, ETA ${p.eta_minutes} min. Share the order id with the user and offer track_order.`;
    }
    case 'track_order': {
      const t = data as unknown as { order_id: string; status: string; eta_minutes: number; restaurant: string };
      return `Order ${t.order_id} (${t.restaurant}): ${t.status}, ${t.eta_minutes} min remaining.`;
    }
    case 'cancel_order': {
      const c = data as unknown as { order_id: string; status: string };
      return `Order ${c.order_id} is now ${c.status}.`;
    }
    case 'search_dishes': {
      const count = (data.count as number) ?? 0;
      if (count === 0) return 'No dishes matched. Try a broader query or drop filters.';
      const first = (data.results as Array<{ name: string; restaurant_name: string }>)
        .slice(0, 3)
        .map((d) => `${d.name} (${d.restaurant_name})`)
        .join(', ');
      return `Found ${count} dish(es): ${first}${count > 3 ? ', …' : ''}.`;
    }
    default:
      return JSON.stringify(data);
  }
}

// ============================================================
// SERVER — 11 tools over the official MCP SDK, one per request (stateless)
// Tool definitions live in src/lib/agent/definitions.ts (shared with Gemini)
// ============================================================

function registerTools(server: McpServer, user: UserRow): void {
  for (const def of TOOL_DEFS) {
    server.registerTool(
      def.name,
      { description: def.description, inputSchema: def.input.shape, outputSchema: def.output },
      async (args: Record<string, unknown>) => {
        try {
          const data = await def.run(user, args);
          return {
            content: [{ type: 'text' as const, text: summarize(def.name, data) }],
            structuredContent: data,
          };
        } catch (err) {
          if (isServiceError(err)) {
            return {
              content: [{ type: 'text' as const, text: JSON.stringify(err.toJSON()) }],
              isError: true,
            };
          }
          return {
            content: [
              {
                type: 'text' as const,
                text: JSON.stringify({
                  code: 'INTERNAL_ERROR',
                  message: err instanceof Error ? err.message : String(err),
                }),
              },
            ],
            isError: true,
          };
        }
      }
    );
  }
}

// ============================================================
// ROUTES — stateless Streamable HTTP: one transport per request
// ============================================================

export async function POST(request: Request) {
  const user = await authUser(request);
  if (!user) {
    return NextResponse.json(
      { error: 'unauthorized', message: 'Authorization: Bearer <token> required' },
      { status: 401 }
    );
  }

  const server = new McpServer({ name: 'twiggy-genie', version: '1.0.0' });
  registerTools(server, user);

  const transport = new WebStandardStreamableHTTPServerTransport({
    sessionIdGenerator: undefined, // stateless: no session id, no initialize requirement
    enableJsonResponse: true, // plain application/json responses (buffered, safe to close after)
  });

  await server.connect(transport);
  try {
    return await transport.handleRequest(request);
  } finally {
    await transport.close();
    await server.close();
  }
}

export async function GET(request: Request) {
  const user = await authUser(request);
  if (!user) {
    return NextResponse.json(
      { error: 'unauthorized', message: 'Authorization: Bearer <token> required' },
      { status: 401 }
    );
  }
  // Stateless server: no server-push SSE stream; tool discovery happens over JSON-RPC POST.
  return NextResponse.json(
    { error: 'method_not_allowed', message: 'Use POST with JSON-RPC (initialize / tools/list / tools/call)' },
    { status: 405 }
  );
}

export async function DELETE(request: Request) {
  return GET(request);
}
