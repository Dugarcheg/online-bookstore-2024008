// Recoverable outbox publication: specs/003-events-recommendation FR-EVT-02..04 (tasks T303), AC-EVT-01, 03, 04.
// The event row was committed in the purchase batch (Session 2). Publication happens after the commit;
// published_at is written only after send() succeeded, so a failed send leaves the event for the drain.
export type OrderEventMessage = {eventId: number};
export type EventSender = {send(body: OrderEventMessage): Promise<unknown>};

export const DRAIN_BATCH_SIZE = 50;

export async function publishOrderEvent(db: D1Database, queue: EventSender, eventId: number): Promise<boolean> {
  const event = await db.prepare(
    `SELECT id FROM order_events WHERE id = ? AND event_type = 'order.created' AND published_at IS NULL`,
  ).bind(eventId).first<{id: number}>();
  if (!event) return false;
  await queue.send({eventId: event.id});
  await db.prepare(
    `UPDATE order_events SET published_at = CURRENT_TIMESTAMP WHERE id = ? AND published_at IS NULL`,
  ).bind(event.id).run();
  return true;
}

/** Looks up the order.created event of a committed order and publishes it. Never throws (FR-EVT-03). */
export async function publishOrderCreated(db: D1Database, queue: EventSender | undefined, orderId: number): Promise<void> {
  try {
    if (!queue) throw new Error('ORDER_QUEUE binding missing');
    const event = await db.prepare(
      `SELECT id FROM order_events WHERE order_id = ? AND event_type = 'order.created'`,
    ).bind(orderId).first<{id: number}>();
    if (event) await publishOrderEvent(db, queue, event.id);
  } catch (err) {
    // The purchase is already committed; the scheduled drain retries (AC-EVT-03).
    console.error('Event publication failed; cron will retry', err instanceof Error ? err.name : 'unknown');
  }
}

/** Publishes up to DRAIN_BATCH_SIZE unpublished events, oldest first. Returns the number published (AC-EVT-04). */
export async function drainOutbox(db: D1Database, queue: EventSender): Promise<number> {
  const {results} = await db.prepare(
    `SELECT id FROM order_events WHERE published_at IS NULL AND event_type = 'order.created' ORDER BY id LIMIT ?`,
  ).bind(DRAIN_BATCH_SIZE).all<{id: number}>();
  let published = 0;
  for (const event of results) {
    try {
      if (await publishOrderEvent(db, queue, event.id)) published++;
    } catch (err) {
      console.error('Outbox retry failed', event.id, err instanceof Error ? err.name : 'unknown');
    }
  }
  return published;
}
