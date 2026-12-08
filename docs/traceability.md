# Traceability matrix

Add extension ACs according to the approved spec. Do not mark PASS until executed.

Session 2 (2026-12-08): the filled rows come from the student's own runs of commit `848c776` (branch feature/002-purchase): typecheck and build exit 0, unit 1/1, ui 21/21, integration 56/56, plus the browser, curl and SQL checks in evidence/. Rows still marked "Not run" belong to later sessions.

| AC | Spec | Migration / SQL | Worker / UI | Test / evidence | Last actual result |
|---|---|---|---|---|---|
| AC-SEARCH-01 | 001 US3 | 0001 books | src/routes/books.ts, src/db/queries.ts (LIKE) | tests/integration/books.test.ts; evidence/tests/2026-12-08-lab2-integration.txt | PASS 2026-12-08 at 848c776 (student machine, integration 56/56) |
| AC-SEARCH-02 | 001 US3 | 0001 books | src/db/queries.ts | tests/integration/books.test.ts; evidence/tests/2026-12-08-lab2-integration.txt | PASS 2026-12-08 at 848c776 (student machine, integration 56/56) |
| AC-SEARCH-03 | 001 US3 | 0001 books | src/db/queries.ts | tests/integration/books.test.ts; evidence/tests/2026-12-08-lab2-integration.txt | PASS 2026-12-08 at 848c776 (student machine, integration 56/56) |
| AC-SEARCH-04 | 001 FR-005 | sql/seed.sql (13 matches) | SEARCH_LIMIT = 10 | tests/integration/books.test.ts; evidence/tests/2026-12-08-lab2-integration.txt | PASS 2026-12-08 at 848c776 (student machine, integration 56/56) |
| AC-SEARCH-05 | 001 FR-007, FR-SEARCH-07 (CHG-004) | - | src/routes/books.ts | books.test.ts; fts.test.ts (100 characters, 48 bytes); evidence/tests/2026-12-08-lab2-integration.txt | PASS 2026-12-08 at 848c776 (student machine, integration 56/56) |
| AC-SEARCH-06 | 001 FR-SEARCH-06 (CHG-001) | - | src/routes/books.ts (trim) | tests/integration/books.test.ts; evidence/tests/2026-12-08-lab2-integration.txt | PASS 2026-12-08 at 848c776 (student machine, integration 56/56) |
| AC-ORDER-01 | 002 US1 | 0001 stock CHECK; one D1 batch | src/services/purchase.ts | purchase.test.ts TC-01; evidence/tests/2026-12-08-lab2-integration.txt; evidence/sql/2026-12-08-lab2-purchase-verification.txt (order 3) | PASS 2026-12-08 at 848c776 (student machine, integration 56/56); SQL order 3 equals the browser receipt |
| AC-ORDER-02 | 002 US1 | stock CHECK + batch | purchase.ts post-rollback diagnosis | purchase.test.ts TC-02; evidence/tests/2026-12-08-lab2-integration.txt; evidence/browser/lab2-sold-out.png | PASS 2026-12-08 at 848c776 (student machine, integration 56/56); browser: 409, no order for the second tab |
| AC-ORDER-03 | 002 US1, SC-001 | stock CHECK + atomic batch | purchase.ts | tests/concurrency/purchase-concurrency.test.ts (TC-18); evidence/tests/2026-12-08-lab2-concurrency.txt | PASS 2026-12-08 at 848c776 (student machine, integration 56/56); 20/20 trials |
| AC-ORDER-04 | 002 FR-ORDER-06 | orders.request_key UNIQUE | purchase.ts findOrder / replay | idempotency.test.ts TC-09..11; evidence/sql/2026-12-08-lab2-curl-orders.txt | PASS 2026-12-08 at 848c776 (student machine, integration 56/56); curl 201, 200 (same order 2), 409 |
| AC-ORDER-05 | 002 FR-DB-01 | 0003 order_events (order.created, UNIQUE(order_id, event_type)) | purchase.ts SQL 4 | purchase.test.ts TC-12; evidence/sql/2026-12-08-lab2-purchase-verification.txt Q4 | PASS 2026-12-08 at 848c776 (student machine, integration 56/56) |
| AC-ORDER-06 | 002 FR-ORDER-04 | D1 batch rollback | purchase.ts | purchase.test.ts TC-03, TC-13; negative control C; evidence/tests/2026-12-08-lab2-negative-control.txt | PASS 2026-12-08 at 848c776 (student machine, integration 56/56) |
| AC-ORDER-07 | 002 FR-ORDER-01 | FKs; 0003 integer triggers | src/routes/orders.ts parsePurchase | purchase.test.ts TC-04..08; evidence/tests/2026-12-08-lab2-integration.txt | PASS 2026-12-08 at 848c776 (student machine, integration 56/56) |
| AC-ORDER-08 | 002 FR-ORDER-02 | - | src/index.ts guard, src/routes/orders.ts | write-guard.test.ts TC-14 (read-only Worker); evidence/tests/2026-12-08-lab2-integration.txt | PASS 2026-12-08 at 848c776 (student machine, integration 56/56) |
| AC-ORDER-09 | 002 FR-ORDER-09 | - | src/http.ts apiError | purchase.test.ts TC-15; evidence/tests/2026-12-08-lab2-integration.txt | PASS 2026-12-08 at 848c776 (student machine, integration 56/56) |
| AC-UI-01 | 001 US4 | - | BookCatalog, BookCard | tests/ui/app.test.tsx; evidence/browser/2026-12-08-catalog.png | PASS 2026-12-08 at 848c776 (student machine, ui 21/21) |
| AC-UI-02 | 001 US4 | - | App, KeywordSearch, client/api.ts | tests/ui/app.test.tsx; evidence/sql/2026-12-08-search-database.txt | PASS 2026-12-08 at 848c776 (student machine, ui 21/21) |
| AC-UI-03 | 001 US4 | - | App, BookDetail, StatusMessage | tests/ui/app.test.tsx | PASS 2026-12-08 at 848c776 (student machine, ui 21/21) |
| AC-UI-04 | 002 US3 | - | PurchaseForm, OrderReceipt, BookDetail refresh | PurchaseForm.test.tsx, OrderReceipt.test.tsx, app.test.tsx; evidence/browser/lab2-purchase.png, lab2-receipt.png | PASS 2026-12-08 at 848c776 (student machine, ui 21/21); browser order 3 |
| AC-UI-05 | 002 US3 | - | PurchaseForm (pendingPurchase ref), App navigation lock | PurchaseForm.test.tsx, app.test.tsx; evidence/browser/lab2-sold-out.png, lab2-retry.png | PASS 2026-12-08 at 848c776 (student machine, ui 21/21); browser |
| AC-FTS-01 | 002 US2 | 0002 books_fts, bm25 | src/services/search.ts, KeywordSearch mode | fts.test.ts, app.test.tsx; evidence/sql/2026-12-08-lab2-fts-backfill.txt; evidence/browser/lab2-purchase.png (mode=fts); evidence/tests/2026-12-08-lab2-integration.txt | PASS 2026-12-08 at 848c776 (student machine, integration 56/56) |
| AC-FTS-02 | 002 US2 (TC-17) | 0002 triggers + rebuild | - | fts.test.ts, fts-backfill.test.ts; evidence/sql/2026-12-08-lab2-fts-backfill.txt (17 of 17 indexed); evidence/tests/2026-12-08-lab2-integration.txt | PASS 2026-12-08 at 848c776 (student machine, integration 56/56) |
| AC-FTS-03 | 002 US2 (CHG-004) | - | src/routes/books.ts (default like) | fts.test.ts, books.test.ts; evidence/tests/2026-12-08-lab2-integration.txt | PASS 2026-12-08 at 848c776 (student machine, integration 56/56) |
| AC-FTS-04 | 002 US2 (CHG-004) | - | src/routes/books.ts | fts.test.ts; evidence/tests/2026-12-08-lab2-integration.txt | PASS 2026-12-08 at 848c776 (student machine, integration 56/56) |
| AC-FTS-05 | 002 US2 | - | buildFtsQuery | fts.test.ts; evidence/tests/2026-12-08-lab2-integration.txt | PASS 2026-12-08 at 848c776 (student machine, integration 56/56) |
| AC-UI-06 | | | | | Not run |
| AC-UI-07 | | | | | Not run |
| AC-EVT-01 | | | | | Not run |
| AC-EVT-02 | | | | | Not run |
| AC-EVT-03 | | | | | Not run |
| AC-EVT-04 | | | | | Not run |
| AC-EVT-05 | | | | | Not run |
| AC-SEM-01 | | | | | Not run |
| AC-SEM-02 | | | | | Not run |
| AC-RAG-01 | | | | | Not run |
| AC-RAG-02 | | | | | Not run |
| AC-RAG-03 | | | | | Not run |
| AC-SEC-01 | | | | | Not run |
| AC-EXT-01 | | | | | Not run |
| AC-EXT-02 | | | | | Not run |
| AC-EXT-03 | | | | | Not run |
