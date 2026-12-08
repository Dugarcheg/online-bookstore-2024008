# Implementation Plan: Atomic Book Purchase and Full-Text Search

**Branch**: `feature/002-purchase` | **Date**: 2026-12-08 | **Spec**: specs/002-purchase/spec.md

## Summary

Add POST /api/orders (one D1 batch: order, stock, item, outbox event), FTS5 search as an optional `mode=fts`, and the React PurchaseForm / OrderReceipt. Integrity comes from D1: `CHECK (stock >= 0)` + atomic batch + `UNIQUE(request_key)` + foreign keys. Prove it with real local D1 tests, 20 concurrent trials and negative controls.

## Technical Context

- TypeScript 5.9 (strict), React 19.1.1, Cloudflare Worker, D1 (local only), wrangler 4.50.0, Node 22, Vitest 3.2.4 (Starter pins).
- Unit/UI tests: Node + jsdom with mocked fetch. Integration: `scripts/test-integration.mjs` starts **two** isolated local Workers with fresh D1 (migrations + seed): read-only (`WRITES_ENABLED=false`) and write-enabled (`--var WRITES_ENABLED:true`). Tests read D1 with `wrangler d1 execute --local --persist-to <state>`.
- Negative controls: `getPlatformProxy()` from wrangler gives a local D1 binding in Node, so the test-only unsafe purchase never enters `src/`.

## Constitution Check

- Spec first (this spec + CHG-004 approved before code). D1 is the source of price and stock. Parameterized SQL only. Local only; no remote migrations or deploy. Evidence comes from real runs.

## Design

### Database (data-model.md)
- `0002_fts.sql`: external-content FTS5 `books_fts`, three triggers, `rebuild` backfill.
- `0003_outbox.sql`: rebuild `order_events` (+ `order.created`, `published_at`, `processed_at`, `UNIQUE(order_id, event_type)`); `typeof()` integer triggers.
- `0001_initial.sql` is not edited.

### Worker
- `src/services/purchase.ts`: `createPurchase()`; `findOrder()`; four-statement batch; post-rollback diagnosis (FR-ORDER-07).
- `src/routes/orders.ts`: write guard, JSON parsing, `parsePurchase()` validation.
- `src/services/search.ts`: `buildFtsQuery()` (quoted tokens joined by AND), `searchFts()` (bm25, id, LIMIT 10).
- `src/routes/books.ts`: `mode` and length checks (CHG-004). `src/index.ts`: route POST /api/orders.

### Purchase SQL (one `DB.batch`)
1. `INSERT INTO orders (customer_id, total_cents, status, request_key) VALUES (?, ? * (SELECT price_cents FROM books WHERE id = ?), 'paid', ?)`
2. `UPDATE books SET stock = stock - ? WHERE id = ?` (CHECK aborts on oversell; zero updated rows alone would NOT abort, which is why the CHECK is the guard)
3. `INSERT INTO order_items ... SELECT o.id, ?, ?, (SELECT price_cents ...) FROM orders o WHERE o.request_key = ?`
4. `INSERT INTO order_events (order_id, event_type) SELECT id, 'order.created' FROM orders WHERE request_key = ?`

### React
- `PurchaseForm.tsx` (state: qty, busy, error, receipt, unresolved; refs: pendingPurchase, inFlight), `OrderReceipt.tsx`.
- `BookDetail.tsx` hosts the form (customer 1); after a purchase it re-reads `GET /api/books/{id}` and asks App to reload the current list, without unmounting the form.
- `App.tsx`: `pending` locks search, "Show all books", "Close details" and "View details"; `refreshKey` reloads catalog or the active search.
- `KeywordSearch.tsx`: "Search mode" select; `api.searchBooks(q, signal, mode)` adds `&mode=fts` only for FTS (the LIKE URL stays as in AC-UI-02).

### Tests (tasks T010-T012)
| File | Covers |
|---|---|
| tests/integration/purchase.test.ts | TC-01..08, 12, 13, 15, 16 |
| tests/integration/idempotency.test.ts | TC-09..11, simultaneous same-key retries |
| tests/integration/write-guard.test.ts | TC-14 (read-only Worker) |
| tests/integration/fts.test.ts, fts-backfill.test.ts | AC-FTS-01..05, TC-17, CHG-004 |
| tests/concurrency/purchase-concurrency.test.ts | TC-18, 20 trials over HTTP |
| tests/concurrency/negative-control.test.ts + unsafe-purchase.ts, tests/fixtures/unsafe-schema.sql | Experiments A, B, C (20 trials each) |
| tests/ui/PurchaseForm.test.tsx, OrderReceipt.test.tsx, app.test.tsx, KeywordSearch.test.tsx | AC-UI-04, AC-UI-05, FR-UI-04..07 |

`tests/tsconfig.worker.json` type-checks the two files that use Worker types (`D1Database`); `npm run typecheck` runs it too.

### Verification plan
- SQL: Step 4.2 schema dump, Step 5.1 `EXPLAIN QUERY PLAN` for LIKE, Step 5.4 FTS query, Step 9.4 queries 1-5 after a browser purchase → `evidence/sql/`.
- Browser: Step 9.2 scenario with DevTools Network (POST /api/orders 201, GET /api/books 200) → `evidence/browser/lab2-*.png`.
- Tests: `npm run test:*` output → `evidence/tests/lab2-*.txt`.
