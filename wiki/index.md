# Online Bookstore Wiki: Index

First ingest: 2026-12-07 (Lab 1 Step 9). Rules: WIKI-RULES.md.

| Page | Summary |
|---|---|
| [design-decisions.md](design-decisions.md) | Six-table schema, constraints, catalog/search API rules, CHG-001, extension ERD draft |
| [test-results-and-lessons.md](test-results-and-lessons.md) | Real test runs (15/15, then 2 failed, then 16/16), the whitespace defect and lessons |
| [WIKI-RULES.md](WIKI-RULES.md) | Wiki rules from the instructor Starter (replace the earlier Lab 0 text) |
| [log.md](log.md) | Append-only history of wiki operations |
| [[database-transactions]] | D1 batch purchase, rollback evidence (Session 2) |
| [[concurrency-control]] | 20 concurrent trials, negative controls A/B/C |
| [[idempotency]] | Request key, replay 200, conflict 409, same-key retry |
| [[fts5-search]] | LIKE vs FTS5, triggers, backfill, CHG-004 limits |
| [[transactional-outbox]] | order.created rows written in the purchase batch |
| [[react-purchase-flow]] | PurchaseForm, OrderReceipt, inventory refresh |
| [[idempotent-consumer]] | Inbox pattern, one batch, duplicate delivery (Session 3) |
| [[sales-daily-read-model]] | Materialized read model, rebuildable |
| [[semantic-search]] | Embeddings, Vectorize, D1 hydration, threshold calibration |
| [[grounded-rag]] | Retrieval, generation, ID validation, D1 re-read |
| [[individual-extension]] | Courses M:N, CHG-006, seeded fault exercise |
| [[search-evaluation]] | LIKE vs FTS5 vs Vectorize: Precision@K, latency, query plans (Session 4) |
| [[deployment-safety]] | Read-only demo, Time Travel, write guard, approximate rate limit (Session 4) |

## Sources ingested

| Source | What it is |
|---|---|
| raw/proposal.md | One-page proposal, extension "University Textbook Store" |
| raw/2026-12-07-spec-001-catalog-search.md | Snapshot of specs/001-catalog-search/spec.md after CHG-001 |
| raw/2026-12-07-spec-004-draft.md | Snapshot of the extension spec draft |
| raw/2026-12-07-migration-0001-local.txt | Output of `wrangler d1 migrations apply bookstore-db --local` |
| raw/2026-12-07-vitest-catalog-search.txt | First full test run after implementation |
| raw/2026-12-07-curl-catalog-search.txt | Manual curl checks against `wrangler dev` |
| raw/2026-12-07-vitest-chg-001-before.txt | Test run with the new CHG-001 tests, before the fix |
| raw/2026-12-07-vitest-chg-001-after.txt | Test run after the CHG-001 fix |

## Session 2 sources (student evidence, 2026-12-08)

| Source | What it is |
|---|---|
| evidence/sql/2026-12-08-lab2-schema-before.txt, -schema-after.txt | Local schema before and after 0002/0003 |
| evidence/sql/2026-12-08-lab2-like-query-plan.txt | LIKE result and EXPLAIN QUERY PLAN (SCAN books) |
| evidence/sql/2026-12-08-lab2-fts-backfill.txt | FTS5 queries, 17 of 17 indexed, outbox rows |
| evidence/sql/2026-12-08-lab2-curl-orders.txt | POST /api/orders 201, 200, 409 |
| evidence/sql/2026-12-08-lab2-purchase-verification.txt | Step 9.4 queries 1-5 |
| evidence/tests/2026-12-08-lab2-*.txt | unit, ui, integration, concurrency, negative-control logs |
| evidence/browser/lab2-*.png | purchase + Network, receipt, sold out, retry |

## Session 4 sources (student evidence, 2026-12-10, commit 366cad1)

| Source | What it is |
|---|---|
| evidence/tests/2026-12-10-session4-*.txt | unit 32/32, ui 35/35, integration 89/89 |
| evidence/sql/2026-12-10-session4-local-api.txt, -local-purchase.txt | Local API table, purchase, retry, queue and sales_daily SQL |
| evidence/sql/2026-12-10-session4-search-eval.txt, .json, -query-plans.txt | Search evaluation and EXPLAIN QUERY PLAN |
| evidence/deployments/2026-12-10-*.txt | Remote before-state, migrations, seed, demo index, deploy, smoke, write guard, AI and rate limit |
