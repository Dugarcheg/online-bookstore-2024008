# sales_daily: materialized read model

Sources: migrations/0004_event_processing.sql, specs/003-events-recommendation (SC-EVT-01), tests/integration/events.test.ts, evidence/sql/2026-12-10-session3-outbox-drain.txt.

- Derived data, not a source of truth: it can be rebuilt from `orders` + `order_items` (controlled denormalization).
- Primary key `(day, book_id)`, `CHECK (qty_sold >= 0)`; updated only by the consumer.
- Verified: test SC-EVT-01 compares the full table with `SELECT DATE(o.created_at), oi.book_id, SUM(oi.quantity) ... GROUP BY` after all events are consumed (equal; student run 2026-12-10, integration exit 0).
- Local dev after the cron drain: 2026-12-08 books 2 (2), 7 (1), 12 (1), 13 (1); 2026-12-10 book 7 (2). Not separately compared with the aggregate query by hand.

Related: [[idempotent-consumer]], [[transactional-outbox]].
