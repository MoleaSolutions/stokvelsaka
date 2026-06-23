// ════════════════════════════════════════════════════════════════
// Stokvelsaka — Loops.so transactional email client (Edge Functions)
// Docs: https://loops.so/docs/api-reference/send-transactional-email
//
// The API key is server-side only (set as a Supabase secret):
//   supabase secrets set LOOPS_API_KEY=...
// ════════════════════════════════════════════════════════════════

const LOOPS_API = 'https://app.loops.so/api/v1';

export interface LoopsResult {
  ok: boolean;
  id?: string;
  error?: string;
}

/**
 * Send a Loops transactional email.
 * @param transactionalId  The template id created in the Loops dashboard.
 * @param email            Recipient address.
 * @param dataVariables    Merge variables referenced by the template ({{name}}, etc.).
 */
export async function sendTransactional(
  transactionalId: string,
  email: string,
  dataVariables: Record<string, unknown> = {},
): Promise<LoopsResult> {
  const apiKey = Deno.env.get('LOOPS_API_KEY');
  if (!apiKey) return { ok: false, error: 'LOOPS_API_KEY is not set' };
  if (!transactionalId) return { ok: false, error: 'Missing Loops transactional template id' };

  try {
    const res = await fetch(`${LOOPS_API}/transactional`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ transactionalId, email, dataVariables }),
    });

    const body = await res.json().catch(() => ({}));
    if (!res.ok || body?.success === false) {
      return { ok: false, error: body?.message ?? `Loops responded ${res.status}` };
    }
    return { ok: true, id: body?.id ?? body?.transactionalId };
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
}
