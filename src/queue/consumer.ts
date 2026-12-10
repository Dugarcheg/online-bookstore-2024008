// Idempotent Queue consumer (Inbox pattern): specs/003-events-recommendation FR-EVT-05, 06 (task T304), AC-EVT-02, 03.
// Delivery is at-least-once; the business effect is applied once because the inbox insert,
// the sales_daily upsert and processed_at are one D1 batch (one transaction).
import {writesAllowed} from '../http';
import type {OrderEventMessage} from '../services/outbox';

export class UnknownEventError extends Error { name = 'UnknownEventError'; }

export async function processOrderEvent(db: D1Database, eventId: number): Promise<'processed' | 'duplicate'> {
  const event = await db.prepare(
    `SELECT id FROM order_events WHERE id = ? AND event_type = 'order.created'`,
  ).bind(eventId).first<{id: number}>();
  // Unknown or non-order.created event: no business effect; retried, then dead-lettered.
  if (!event) throw new UnknownEventError('Unknown order event');
  try {
    await db.batch([
      db.prepare('INSERT INTO processed_events (event_id) VALUES (?)').bind(eventId),
      db.prepare(
        `INSERT INTO sales_daily (day, book_id, qty_sold)
         SELECT DATE(o.created_at), oi.book_id, oi.quantity
         FROM order_events e
         JOIN orders o ON o.id = e.order_id
         JOIN order_items oi ON oi.order_id = o.id
         WHERE e.id = ?
         ON CONFLICT (day, book_id) DO UPDATE SET qty_sold = qty_sold + excluded.qty_sold`,
      ).bind(eventId),
      db.prepare('UPDATE order_events SET processed_at = CURRENT_TIMESTAMP WHERE id = ? AND processed_at IS NULL').bind(eventId),
    ]);
    return 'processed';
  } catch (error) {
    const processed = await db.prepare('SELECT event_id FROM processed_events WHERE event_id = ?').bind(eventId).first();
    if (processed) return 'duplicate'; // Safe duplicate: the batch rolled back, nothing changed.
    throw error; // Real failure: the message is retried.
  }
}

export const isEventId = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v > 0;

export async function handleQueueBatch(batch: MessageBatch<OrderEventMessage>, env: Env): Promise<void> {
  // Read-only deployments never mutate data (FR-EVT-04 edge case): leave messages for a writer.
  if (!writesAllowed(env.WRITES_ENABLED)) {
    batch.retryAll();
    return;
  }
  for (const message of batch.messages) {
    const eventId = (message.body as Partial<OrderEventMessage> | null)?.eventId;
    if (!isEventId(eventId)) {
      console.error('Invalid order event message');
      message.retry();
      continue;
    }
    try {
      await processOrderEvent(env.DB, eventId);
      message.ack();
    } catch (err) {
      console.error('Order event processing failed', err instanceof Error ? err.name : 'unknown');
      message.retry();
    }
  }
}
