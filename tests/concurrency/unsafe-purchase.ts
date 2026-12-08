// TEST ONLY: intentionally incorrect purchase (Session 2 Step 12, task T012).
// Read-then-write with separate statements and no transaction. Never import this from src/.
import type {Purchase} from '../../src/services/purchase';

export async function unsafePurchase(db: D1Database, input: Purchase): Promise<number> {
  // Step 1: read stock.
  const book = await db.prepare('SELECT stock, price_cents FROM books WHERE id = ?').bind(input.bookId)
    .first<{stock: number; price_cents: number}>();
  // Step 2: check stock (another request can run between this check and the UPDATE).
  if (!book || book.stock < input.qty) return 409;
  try {
    // Steps 3-6: four separate writes, each committed on its own.
    const order = await db.prepare(`INSERT INTO orders (customer_id, total_cents, status, request_key)
      VALUES (?, ?, 'paid', ?) RETURNING id`).bind(input.customerId, input.qty * book.price_cents, input.requestKey)
      .first<{id: number}>();
    await db.prepare('UPDATE books SET stock = stock - ? WHERE id = ?').bind(input.qty, input.bookId).run();
    await db.prepare('INSERT INTO order_items (order_id, book_id, quantity, unit_price_cents) VALUES (?, ?, ?, ?)')
      .bind(order!.id, input.bookId, input.qty, book.price_cents).run();
    await db.prepare(`INSERT INTO order_events (order_id, event_type) VALUES (?, 'order.created')`).bind(order!.id).run();
    return 201;
  } catch {
    return 409; // e.g. CHECK (stock >= 0) failed in Experiment B; earlier writes stay committed.
  }
}
