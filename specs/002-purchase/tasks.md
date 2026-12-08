---
description: "Task list for Atomic Book Purchase and Full-Text Search (Session 2, Core A)"
---

# Tasks: Atomic Book Purchase and Full-Text Search

**Input**: specs/002-purchase/spec.md, plan.md, data-model.md. **Status**: Draft (waiting for student approval).

Status values: `[ ]` not started, `[x]` done and verified by the student's own run (with evidence path).

| ID | Task | Files | AC / FR | Verification |
|---|---|---|---|---|
| T001 | [ ] Verify existing constraints in the real local schema | (read only) | FR-ORDER-05, FR-ORDER-06 | Step 4.2 `sqlite_schema` dump → evidence/sql/lab2-schema.txt |
| T002 | [ ] Design the atomic purchase SQL (4 statements, one batch) | data-model.md | FR-ORDER-03, FR-ORDER-04 | review |
| T003 | [ ] FTS5 migration with backfill | migrations/0002_fts.sql | FR-FTS-01, AC-FTS-02 | fts-backfill.test.ts; Step 5.4 query |
| T003a | [ ] Outbox and integer-type migration | migrations/0003_outbox.sql | FR-DB-01, FR-DB-02, AC-ORDER-05 | purchase.test.ts TC-12; fts-backfill.test.ts (copied rows) |
| T004 | [ ] FTS5 INSERT/UPDATE/DELETE triggers | migrations/0002_fts.sql | AC-FTS-02 | fts.test.ts TC-17 |
| T005 | [ ] Search API `mode=like|fts`, length limits (CHG-004) | src/services/search.ts, src/routes/books.ts | FR-FTS-02, FR-FTS-03, AC-FTS-01, 03, 04, 05 | fts.test.ts; books.test.ts unchanged |
| T006 | [ ] Purchase service | src/services/purchase.ts | FR-ORDER-03..08 | purchase.test.ts, idempotency.test.ts |
| T007 | [ ] POST /api/orders route, validation, write guard, error envelope | src/routes/orders.ts, src/index.ts | FR-ORDER-01, 02, 09; AC-ORDER-07, 08, 09 | purchase.test.ts, write-guard.test.ts |
| T008 | [ ] React PurchaseForm (+ BookDetail, App lock and refresh, BookCard/BookCatalog disabled) | client/components/PurchaseForm.tsx, BookDetail.tsx, BookCard.tsx, BookCatalog.tsx, client/App.tsx | FR-UI-04, FR-UI-06, AC-UI-04, AC-UI-05 | PurchaseForm.test.tsx, app.test.tsx; browser Step 9.2 |
| T008a | [ ] Search mode selector | client/components/KeywordSearch.tsx, client/api.ts | FR-UI-07, AC-FTS-01 | KeywordSearch.test.tsx, app.test.tsx |
| T009 | [ ] React OrderReceipt | client/components/OrderReceipt.tsx | FR-UI-05, AC-UI-04 | OrderReceipt.test.tsx; browser receipt = SQL Step 9.4 |
| T010 | [ ] Integration tests and runner with read-only + write-enabled Workers | scripts/test-integration.mjs, tests/fixtures/purchase-fixtures.ts, tests/integration/*.test.ts, vitest.integration.config.ts | AC-ORDER-01..09, AC-FTS-01..05 | `npm run test:integration` → evidence/tests/lab2-integration.txt |
| T011 | [ ] 20-trial concurrency test | tests/concurrency/purchase-concurrency.test.ts | AC-ORDER-03, SC-001 | evidence/tests/lab2-concurrency.txt |
| T012 | [ ] Negative controls A, B, C | tests/concurrency/negative-control.test.ts, unsafe-purchase.ts, tests/fixtures/unsafe-schema.sql, tests/tsconfig.worker.json, package.json (typecheck) | SC-002 | evidence/tests/lab2-negative-control.txt |
| T013 | [ ] Convergence, traceability, wiki | docs/traceability.md, wiki/*.md | all | Step 14 report; Step 15 lint |

Also: `.dev.vars` with `WRITES_ENABLED=true` for local browser testing (student creates it; never committed). `wrangler.jsonc` keeps `"false"`.

## Order

T001 → T002 → T003/T003a/T004 (apply locally) → T005 → T006/T007 → T010 (API tests) → T011 → T012 → T008/T008a/T009 → browser check → T013.
