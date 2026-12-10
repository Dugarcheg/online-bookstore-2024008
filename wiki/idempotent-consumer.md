# Idempotent Queue Consumer (Inbox pattern)

Sources: specs/003-events-recommendation (AC-EVT-02, AC-EVT-03, FR-EVT-05), migrations/0004_event_processing.sql, src/queue/consumer.ts, tests/integration/events.test.ts, evidence/tests/2026-12-10-session3-integration.txt.

## Problem
Cloudflare Queues deliver at least once: the same `{eventId}` can arrive twice.

## Design decision
- `processed_events.event_id` is the PRIMARY KEY (inbox).
- One D1 batch: INSERT processed_events, UPSERT sales_daily (`ON CONFLICT (day, book_id) DO UPDATE SET qty_sold = qty_sold + excluded.qty_sold`), UPDATE order_events.processed_at. A duplicate fails on the PK, the batch rolls back, the consumer sees the inbox row and acks.
- Unknown or non-`order.created` events throw `UnknownEventError` → retry → DLQ `bookstore-2024008-order-events-dlq` (max_retries 3).
- Read-only deployment (`WRITES_ENABLED` not "true"): `retryAll()`, no writes.

## Verified
- Test "same event delivered twice": processed_events 1 row, sales_daily = order quantity (2). Student run 2026-12-10 at 6b9d68c, integration exit 0.
- Test "consumer failure": a trigger makes the sales_daily insert fail; none of the three writes is kept; retry succeeds.
- Manual run with the real local Queue in `wrangler dev`: order 6 (book 7, qty 2) published 02:13:20, processed 02:13:25 UTC; sales_daily 2026-12-10 / 7 / 2.

Related: [[transactional-outbox]], [[sales-daily-read-model]], [[design-decisions]].
