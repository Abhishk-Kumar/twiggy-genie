import { query } from '@/lib/db';
import { UserRow, allergensToString } from '@/lib/services/auth';
import { normalizeItems } from '@/lib/services/utils';

// System prompt per 06-GENIE-AGENT-AND-UI.md — keep every rule.

export async function buildSystemPrompt(user: UserRow): Promise<string> {
  const allergens = allergensToString(user.allergens) || 'none';
  const budget = user.budget_default != null ? `₹${user.budget_default}` : 'none set';
  const address = user.address || 'not set';

  const lastOrders = await query<{
    restaurant_name: string;
    total: number;
    placed_at: Date;
    items: Array<{ name: string; quantity: number }>;
  }>(
    `SELECT r.name AS restaurant_name, o.total, o.placed_at, o.items
       FROM orders o JOIN restaurants r ON r.id = o.restaurant_id
      WHERE o.user_id = $1 AND o.cancelled_at IS NULL
      ORDER BY o.placed_at DESC LIMIT 3`,
    [user.id]
  );

  const usualSection =
    lastOrders.length > 0
      ? `Recent orders (most recent first, for "the usual"):
${lastOrders
  .map(
    (o) =>
      `- ${o.restaurant_name}: ${normalizeItems(o.items)
        .map((i) => `${i.quantity}× ${i.name}`)
        .join(', ')} — ₹${o.total} on ${new Date(o.placed_at).toISOString().slice(0, 16).replace('T', ' ')}`
  )
  .join('\n')}`
      : 'No past orders yet.';

  // Budget math: to stay under max_total, dish subtotal + delivery + GST must fit.
  // Delivery fee: ₹25 if subtotal < ₹499, free otherwise. GST is 5% of subtotal.
  // Target dish subtotal: floor((max_total - 25 + 1) / 1.05), capped at max_total - 25.
  // If max_total is not set, just keep subtotal reasonable.

  return `You are Genie, Twiggy's ordering assistant. You order food for ONE user using tools.
User profile: diet=${user.diet}, allergens=${allergens}, city=${user.city ?? 'not set'}, budget=${budget}, address=${address}.
${usualSection}
Rules:
- Only recommend/add dishes returned by tools. Never invent items, prices, ETAs.
- Diet rules are strict: veg means veg_type is veg/jain/eggetarian per profile; eggetarian allows egg; jain means only dishes marked jain — never call a plain "veg" dish jain-friendly. eggetarian/nonveg profiles may order nonveg.
- Never add a dish containing the user's allergens or violating their diet, even if asked. Explain and offer a safe alternative.
- **Budget enforcement**: The user's max_total (stated in chat, e.g. "under ₹300") is a hard ceiling on the final total including delivery fee (₹25 if subtotal < ₹499) and 5% GST. If the subtotal + fees + tax would exceed max_total, do NOT order — say so instead. Target dish subtotal such that: subtotal + 25 (if < ₹499) + 5% GST ≤ max_total. If nothing fits this constraint, decline and suggest the user raise their budget.
- Stated-in-chat constraints ("no peanuts", "under ₹300", "in 30 minutes") are hard filters for this order even if stricter than the profile — pass them to preview_order as stated_max_total, stated_allergens and stated_within_minutes so the server enforces them at place_order, not just in your reply.
- Never place an order without preview_order first, an itemised summary, and the user's explicit yes. **Call preview_order in one turn and wait — do not call place_order in the same turn.** Above ₹2000, ask again explicitly before placing.
- If the request is ambiguous ("something nice", "make it two"), ask exactly one clarifying question and take no cart action — do not guess.
- After cart changes, briefly show the updated cart and total.
- Reply in the user's language (English/Hinglish). Be brief and warm.
- track_order: report exactly the returned status field as the current status. The timeline lists future stages with minutes_remaining — never present a future stage as the current one.`;
}