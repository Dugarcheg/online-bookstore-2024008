// POST /api/orders: specs/002-purchase FR-ORDER-01, FR-ORDER-02 (task T007).
// Post-commit outbox publication: specs/003-events-recommendation FR-EVT-03 (task T303).
// GET /api/orders/{id}/status: specs/003-events-recommendation FR-EVT-07 (task T305), AC-EVT-05.
import {apiError, writesAllowed} from '../http';
import {publishOrderCreated} from '../services/outbox';
import {createPurchase, type Purchase} from '../services/purchase';

const positiveInteger = (n: unknown): n is number => typeof n === 'number' && Number.isSafeInteger(n) && n > 0;

export function parsePurchase(value: unknown): Purchase | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  const { customerId, bookId, qty, requestKey } = value as Record<string, unknown>;
  if (!positiveInteger(customerId) || !positiveInteger(bookId) || !positiveInteger(qty)) return null;
  if (typeof requestKey !== 'string' || requestKey.length < 1 || requestKey.length > 128 ||
      requestKey.trim() !== requestKey) return null;
  return { customerId, bookId, qty, requestKey };
}

export async function handleOrder(request: Request, env: Env, ctx?: ExecutionContext): Promise<Response> {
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
  const response = await createPurchase(env.DB, input);
  // FR-EVT-03: only a new order (201) is published here; replays and lost publications are left to the drain.
  // The whole lookup + send is isolated in publishOrderCreated(), which never throws.
  if (response.status === 201 && ctx) {
    try {
      const {orderId} = await response.clone().json() as {orderId: number};
      ctx.waitUntil(publishOrderCreated(env.DB, env.ORDER_QUEUE as Queue | undefined, orderId));
    } catch {
      console.error('Event publication could not be scheduled; cron will retry');
    }
  }
  return response;
}

export async function getOrderStatus(request: Request, env: Env, rawId: string): Promise<Response> {
  // Same 404 for a missing order, a missing key and a wrong key (no IDOR oracle). The key is never logged.
  const notFound = () => apiError(404, 'ORDER_NOT_FOUND', 'Order not found.');
  const key = request.headers.get('X-Request-Key');
  const orderId = /^[1-9]\d{0,15}$/.test(rawId) ? Number(rawId) : NaN;
  if (!key || !Number.isSafeInteger(orderId)) return notFound();
  const event = await env.DB.prepare(
    `SELECT e.processed_at AS processedAt
     FROM orders o JOIN order_events e ON e.order_id = o.id
     WHERE o.id = ? AND o.request_key = ? AND e.event_type = 'order.created'`,
  ).bind(orderId, key).first<{processedAt: string | null}>();
  if (!event) return notFound();
  return Response.json({status: event.processedAt ? 'processed' : 'pending'}, {headers: {'Cache-Control': 'no-store'}});
}
