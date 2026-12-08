# Database Transactions (D1 batch)

Sources: specs/002-purchase/spec.md (FR-ORDER-04, AC-ORDER-01, AC-ORDER-06), src/services/purchase.ts, specs/002-purchase/data-model.md, commit 848c776.

## Verified observations
- A purchase is one `DB.batch()` of four statements: INSERT orders, UPDATE books stock, INSERT order_items, INSERT order_events (src/services/purchase.ts `purchaseStatements`).
- When any statement fails, nothing of the purchase remains: TC-03 and TC-13 (stock 1 or 2, quantity above stock) leave stock unchanged and 0 orders/items/events (evidence/tests/2026-12-08-lab2-integration.txt, 56/56 passed 2026-12-08).
- Browser order 3 (book 2, qty 2, $59.00) appears in all four tables, and the SQL JOIN equals the receipt (evidence/sql/2026-12-08-lab2-purchase-verification.txt).

## Theory (not a test result)
- Atomicity: all four writes or none. Four separate `run()` calls could commit the first two and lose the rest; see Experiment B in [[concurrency-control]].
- `UPDATE ... WHERE stock >= ?` that matches zero rows is not an error, so it would not roll back a batch. The guard is the CHECK constraint (see [[concurrency-control]]).
- Accepted limitation (spec Assumptions): after a failed batch the Worker re-reads stock for the error message; if stock is replenished in between, a rare 500 can replace 409.

Related: [[idempotency]], [[transactional-outbox]], [[design-decisions]].
