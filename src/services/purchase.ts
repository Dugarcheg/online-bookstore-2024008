// Atomic purchase service: specs/002-purchase FR-ORDER-03..08 (tasks T002, T006).
// One D1 batch = one transaction: orders, books.stock, order_items, order_events (outbox).
// CHECK (stock >= 0) makes an oversell fail, which rolls back the whole batch.
import { apiError } from '../http';

export type Purchase = { customerId: number; bookId: number; qty: number; requestKey: string };
type StoredOrder = { orderId: number; customerId: number; bookId: number; qty: number; unitPriceCents: number };

async function findOrder(db: D1Database, requestKey: string): Promise<StoredOrder | null> {
  return db.prepare(
    `SELECT o.id AS orderId, o.customer_id AS customerId, i.book_id AS bookId,
            i.quantity AS qty, i.unit_price_cents AS unitPriceCents
     FROM orders o JOIN order_items i ON i.order_id = o.id
     WHERE o.request_key = ?`,
  ).bind(requestKey).first<StoredOrder>();
}

// FR-ORDER-08: receipt values are the stored purchase-time values, not the current catalog price.
function receiptResponse(order: StoredOrder, status: 200 | 201): Response {
  return Response.json(
    { orderId: order.orderId, bookId: order.bookId, qty: order.qty, unitPriceCents: order.unitPriceCents,
      totalCents: order.qty * order.unitPriceCents },
    { status, headers: { 'Cache-Control': 'no-store' } },
  );
}

const samePayload = (o: StoredOrder, p: Purchase) =>
  o.customerId === p.customerId && o.bookId === p.bookId && o.qty === p.qty;

// FR-ORDER-06: same key + same payload = replay (200); same key + other payload = conflict (409).
function replay(order: StoredOrder, input: Purchase): Response {
  return samePayload(order, input)
    ? receiptResponse(order, 200)
    : apiError(409, 'IDEMPOTENCY_CONFLICT', 'Request key belongs to another purchase.');
}

export function purchaseStatements(db: D1Database, p: Purchase): D1PreparedStatement[] {
  return [
    // SQL 1: order; total from the D1 price (NULL when the book is missing -> NOT NULL fails).
    db.prepare(
      `INSERT INTO orders (customer_id, total_cents, status, request_key)
       VALUES (?, ? * (SELECT price_cents FROM books WHERE id = ?), 'paid', ?)`,
    ).bind(p.customerId, p.qty, p.bookId, p.requestKey),
    // SQL 2: stock; CHECK (stock >= 0) aborts the batch on oversell.
    db.prepare('UPDATE books SET stock = stock - ? WHERE id = ?').bind(p.qty, p.bookId),
    // SQL 3: item with the purchase-time price.
    db.prepare(
      `INSERT INTO order_items (order_id, book_id, quantity, unit_price_cents)
       SELECT o.id, ?, ?, (SELECT price_cents FROM books WHERE id = ?)
       FROM orders o WHERE o.request_key = ?`,
    ).bind(p.bookId, p.qty, p.bookId, p.requestKey),
    // SQL 4: transactional outbox event, committed together with the order.
    db.prepare(
      `INSERT INTO order_events (order_id, event_type)
       SELECT id, 'order.created' FROM orders WHERE request_key = ?`,
    ).bind(p.requestKey),
  ];
}

export async function createPurchase(db: D1Database, input: Purchase): Promise<Response> {
  const existing = await findOrder(db, input.requestKey);
  if (existing) return replay(existing, input);

  try {
    await db.batch(purchaseStatements(db, input));
  } catch (err) {
    // FR-ORDER-07: diagnose after rollback. Stock is read now, not at failure time (accepted limitation).
    const committed = await findOrder(db, input.requestKey);
    if (committed) return replay(committed, input);
    const book = await db.prepare('SELECT stock FROM books WHERE id = ?').bind(input.bookId).first<{ stock: number }>();
    if (!book) return apiError(404, 'BOOK_NOT_FOUND', 'Book not found.');
    const customer = await db.prepare('SELECT id FROM customers WHERE id = ?').bind(input.customerId).first();
    if (!customer) return apiError(404, 'CUSTOMER_NOT_FOUND', 'Customer not found.');
    if (book.stock < input.qty) {
      return apiError(409, 'INSUFFICIENT_STOCK', `Only ${book.stock} copies available.`);
    }
    console.error('Purchase batch failed', err instanceof Error ? err.name : 'unknown');
    return apiError(500, 'INTERNAL_ERROR', 'Purchase could not be completed.');
  }

  const order = await findOrder(db, input.requestKey);
  if (!order) return apiError(500, 'INTERNAL_ERROR', 'Order receipt could not be retrieved.');
  return receiptResponse(order, 201);
}
