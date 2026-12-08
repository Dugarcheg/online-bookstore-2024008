# Concurrency Control and Race Conditions

Sources: specs/002-purchase/spec.md (AC-ORDER-03, SC-001, SC-002), tests/concurrency/, evidence/tests/2026-12-08-lab2-concurrency.txt, evidence/tests/2026-12-08-lab2-negative-control.txt, commit 848c776.

## Verified observations (student machine, 2026-12-08)
- 20 independent trials over HTTP against the real local Worker: each trial a new book with stock 1 and two new customers buying at the same time (`Promise.all`). Every trial: statuses [201, 409], the 409 is `INSUFFICIENT_STOCK`, stock 0, 1 order, 1 item, 1 event.
- Negative controls, 20 trials each, own fresh local D1 per experiment (tests/concurrency/negative-control.test.ts):

| Experiment | CHECK | Atomic batch | Overselling | Partial writes | Correct |
|---|---|---|---|---|---|
| A unsafe, tests/fixtures/unsafe-schema.sql | No | No | 20 | 0 | 0 |
| B unsafe, approved migrations | Yes | No | 0 | 20 | 0 |
| C real createPurchase() | Yes | Yes | 0 | 0 | 20 |

- In A both buyers read stock 1 before either UPDATE, so both orders complete and stock becomes -1 (the read-then-write race). The race appeared in every trial without an extra barrier.
- In B the CHECK stops the second UPDATE, but that buyer's order row was already committed without item and event.

## Lessons
- CHECK protects the value; the batch protects the whole purchase. They complement each other ([[database-transactions]]).
- 20/20 passing trials do not prove every interleaving is safe; the negative controls show the test can detect a wrong implementation.
- The unsafe code lives only under tests/ and is never imported by src/.

Related: [[idempotency]], [[test-results-and-lessons]].
