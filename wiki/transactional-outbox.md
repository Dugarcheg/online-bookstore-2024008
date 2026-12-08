# Transactional Outbox

Sources: specs/002-purchase/spec.md (AC-ORDER-05, FR-DB-01), migrations/0003_outbox.sql, evidence/sql/2026-12-08-lab2-purchase-verification.txt, commit 848c776.

## Verified observations
- Every successful order has exactly one `order_events` row `order.created` with `published_at` and `processed_at` NULL (TC-12; SQL Q4 after the browser and curl purchases).
- Rejected purchases leave no event (TC-13, negative control C).
- 0003 rebuilt `order_events` and kept the two seeded rows (`created`, `paid`) unchanged (fts-backfill.test.ts).

## Design
- The event is the fourth statement of the purchase batch, so an order cannot commit without its event.
- `UNIQUE(order_id, event_type)` prevents duplicate events for one order.
- Session 3 will read rows `WHERE published_at IS NULL` (partial index `idx_order_events_unpublished`) and publish them to a Queue. Not implemented yet.

Related: [[database-transactions]], [[design-decisions]].
