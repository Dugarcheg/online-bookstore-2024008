// POST /api/orders: specs/002-purchase FR-ORDER-01, FR-ORDER-02 (task T007).
import { apiError, writesAllowed } from '../http';
import { createPurchase, type Purchase } from '../services/purchase';

const positiveInteger = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n > 0;

export function parsePurchase(value: unknown): Purchase | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const { customerId, bookId, qty, requestKey } = value as Record<string, unknown>;
  if (!positiveInteger(customerId) || !positiveInteger(bookId) || !positiveInteger(qty)) return null;
  if (typeof requestKey !== 'string' || requestKey.length < 1 || requestKey.length > 128 ||
      requestKey.trim() !== requestKey) return null;
  return { customerId, bookId, qty, requestKey };
}

export async function handleOrder(request: Request, env: Env): Promise<Response> {
  // FR-ORDER-02: the guard runs before the body is read (also enforced globally in src/index.ts).
  if (!writesAllowed(env.WRITES_ENABLED)) return apiError(403, 'WRITES_DISABLED', 'Purchases are disabled.');
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError(400, 'INVALID_INPUT', 'Invalid JSON body.');
  }
  const input = parsePurchase(body);
  if (!input) return apiError(400, 'INVALID_INPUT', 'Invalid purchase input.');
  return createPurchase(env.DB, input);
}
