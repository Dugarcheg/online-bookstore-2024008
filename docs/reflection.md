# Final Reflection (draft)

Draft prepared with Claude on 2026-12-10 from the project evidence; the student reviews it and rewrites it in their own words before the final release. Facts cite the repository.

## 1. Project overview
An online bookstore (React + TypeScript, Cloudflare Workers, D1) with keyword and full-text search, an atomic idempotent purchase, a transactional outbox with a Queue consumer, semantic search and grounded recommendations, and the individual extension "University Textbook Store". A read-only demo is deployed at https://online-bookstore-2024008-demo.dugarcheg.workers.dev (docs/deployment-report.md).

## 2. Database concepts
- Relational modeling and normalization: categories, books, customers, orders, order_items, order_events; courses and course_books for the extension (migrations 0001, 0005). Order prices are copied into order_items (purchase-time price), everything else is stored once.
- Primary and foreign keys: FKs on every reference; composite PK (course_id, book_id) rejects duplicate links (AC-EXT-03).
- SQL JOIN: course books through course_books, not category_id (AC-EXT-04; the category_id query is an instructor-seeded fault exercise).
- Indexing: B-tree indexes on FKs; `EXPLAIN QUERY PLAN` shows that `LIKE '%database%'` still scans books (docs/search-evaluation.md).
- FTS5: external-content index on title and author with triggers and rebuild (0002); token search ranked by bm25.
- Transactions: one D1 batch writes the stock decrement, order, item and outbox event; `CHECK (stock >= 0)` makes the batch roll back (AC-ORDER-01, -06).
- Concurrency: 20 of 20 trials sell the last copy once; negative controls show what fails without CHECK (overselling) and without the batch (partial orders).
- Idempotency: UNIQUE request_key for purchases; processed_events PK for the Queue consumer (AC-ORDER-04, AC-EVT-02).

## 3. Full-stack development
React calls typed Worker endpoints (`client/api.ts`); the Worker validates input, enforces the write guard and reads D1 as the source of truth. Semantic search and RAG take only IDs from Vectorize or the model and re-read price and stock from D1.

## 4. Individual innovation
University Textbook Store: courses and an M:N course_books relation with a `required` flag, `GET /api/courses/:id/books` (required by default, `?all=true` for all, CHG-006), ExtensionPanel. Needed because a textbook belongs to many courses and a course has many textbooks.

## 5. AI contribution
OpenClaw (main agent, Telegram) helped with specs and reviews in Sessions 1-2; Claude wrote most code, tests and documents in Sessions 2-4 and handed them over as git bundles. The student ran every check, every remote command and the deployment, approved the change requests and decided what was accepted.

## 6. AI error analysis
Real AI errors are recorded in docs/ai-prompt-log.md (for example wrong test counts in a convergence report, a guessed generation model, a broken backfill test after a seed change). The Step 7 category_id query is labeled an instructor-seeded fault exercise.

## 7. Verification evidence
Session 4 at commit 366cad1: typecheck and build exit 0; unit 32/32, ui 35/35, integration 89/89; local purchase/queue SQL proofs; search evaluation with Precision@K and median latency; remote smoke, 403 write guard with unchanged counts, 429 rate limit (approximate). Matrix: docs/traceability.md.

## 8. Living specification
CHG-001 (trim), CHG-002 (starter migration), CHG-003 (React UI), CHG-004 (search limits), CHG-005 (spec 004 aligned with the guide), CHG-006 (required textbooks by default). See docs/changes.md.

## 9. Project wiki
Curated pages for transactions, concurrency, idempotency, FTS5, outbox, consumer, semantic search, RAG, the extension, search evaluation and deployment safety, each citing evidence files and commits (wiki/index.md).

## 10. Limitations and future work
- Remote rate limit is approximate (a Durable Object limiter would be strict).
- Time Travel restore not rehearsed; seed not repeatable on a non-empty database.
- OpenClaw prompts for Sessions 3-4 (convergence, wiki ingest/lint) were not run.
- Dataset of 17 books is too small to show FTS5 speed advantages.
