# Deployment Report

Session 4 (Lab 4, Step 4 and Step 5), 2026-12-10. Read-only public demo on Cloudflare Workers. Every remote command was run by the student from the terminal; outputs are in `evidence/deployments/`.

## Deployment information

| Item | Actual result |
|---|---|
| Worker name | `online-bookstore-2024008-demo` (wrangler environment `demo` in `wrangler.jsonc`) |
| Deployment URL | https://online-bookstore-2024008-demo.dugarcheg.workers.dev |
| Version ID | `84c8fab9-8c1f-4cf8-b901-4f19fe3eb3f1` |
| Commit SHA | `366cad1294f209f6f9e60d769439751d40e5a131` (branch `sprint-3-verify-release`) |
| Date / time | 2026-12-10 04:15:51 UTC (12:15 Irkutsk), taken right after `wrangler deploy` finished |
| Command | `npx -y wrangler@4.172.1 deploy --env demo` (the project pin 4.50.0 is kept for local work; 4.172.1 was used for all remote commands, as in Session 3) |
| Cloudflare account | The student's own account (`wrangler whoami` checked on screen; the account ID is intentionally not recorded) |
| D1 | `bookstore-db` (dedicated to this project, APAC, primary in HKG) |
| Remote migrations | 0001-0005 applied 2026-12-10; `migrations list --remote`: "No migrations to apply" |
| Vectorize | `bookstore-2024008-books-demo` (384 dims, cosine), 17 vectors built from the remote D1 |
| Queue | `bookstore-2024008-order-events` (DLQ `-dlq`); the demo Worker is producer and consumer |
| Cron | `*/5 * * * *` (outbox drain) |
| WRITES_ENABLED | `false` (also `DEV_ROUTES=false`) |
| AI cost guard | `AI_LIMITER` 10 requests / 60 s per client IP, checked before any Workers AI call |
| CI status | PR #5 (`sprint-3-verify-release` → `main`): CI `verify` passed on pull_request (2 min) and push (1 min) at 975c9bc (code 366cad1 + documents + evidence), 2026-12-10. The deployed code 366cad1 is unchanged in that head. |

Bindings printed by the deploy (evidence/deployments/2026-12-10-deploy.txt): ORDER_QUEUE, DB (bookstore-db), VECTORIZE (bookstore-2024008-books-demo), AI, AI_LIMITER (10 requests/60s), ASSETS, WRITES_ENABLED "false", DEV_ROUTES "false", SEMANTIC_MIN_SCORE "0.62", GENERATION_MODEL.

## Why a separate `demo` environment

Local development keeps the top-level configuration (Vectorize `-dev` index, local D1, `.dev.vars` with `WRITES_ENABLED=true`). The `demo` environment repeats every binding explicitly (bindings and vars are not inherited by wrangler environments) and changes two things: the Worker name and the `-demo` Vectorize index. The demo bindings for D1, AI and Vectorize carry `"remote": true`, which only affects `wrangler dev --env demo` (used once, for indexing). The integration test runner still builds its own local-only config from the top level and never sees `env.demo`.

## Step 4-1 to 4-4: checks before any change

Source: evidence/deployments/2026-12-10-remote-before.txt (and the terminal for `whoami`, `d1 list`, `queues list`, `vectorize list`, not saved because they show account identifiers).

- Remote `bookstore-db` was empty: only `_cf_KV`, `d1_migrations`, `sqlite_sequence`; all five migrations pending.
- Demo index existed with 0 vectors; queues existed with 0 producers and 0 consumers.
- `deploy --env demo --dry-run` showed the demo index and `WRITES_ENABLED "false"`.
- Migration order reviewed: 0001 tables with FKs and `CHECK (stock >= 0)`, 0002 FTS5 (external content, triggers, rebuild), 0003 outbox (rebuild of order_events), 0004 processed_events + sales_daily, 0005 courses + course_books. No statement deletes user data on an empty database (0003 rebuilds order_events by copy; it had no rows).

## Pre-deployment restore point (Step 4-4)

| Item | Value |
|---|---|
| Database | bookstore-db |
| Cloudflare account | student's own (ID not recorded) |
| Migration version before | none applied (empty database) |
| Restore bookmark (before any change) | `00000001-00000004-0000513d-fdb0d7a64a7ecd1bd8776fb5828feafb` (`wrangler d1 time-travel info`, 2026-12-10) |
| Bookmark after the seeds | `00000002-00000018-0000513d-305d72545efc14da9a86531463cbe397` (printed by the second `d1 execute --file`) |
| Backup verification | Not run: restore was not rehearsed. `wrangler d1 export` was not used because the database has FTS5 virtual tables (course plan limitation). |
| Student approval | The student ran the remote commands personally after reviewing block C (2026-12-10). No written instructor approval. |

Restore command (only for a real recovery, it changes the database): `npx wrangler d1 time-travel restore bookstore-db --bookmark=<bookmark>`.

## Step 4-5 to 4-7: remote database, seed and demo index

| Step | Command | Result | Evidence |
|---|---|---|---|
| Migrations | `d1 migrations apply bookstore-db --remote` | 0001-0005 ✅ (11, 6, 13, 3, 4 commands), exit 0; list: no migrations to apply | 2026-12-10-remote-migrate.txt |
| Seed | `d1 execute --remote --file sql/seed.sql`, then `sql/seed-extension.sql` | 6 + 2 queries, exit 0. Counts: books 17, books_fts 17, courses 4, course_books 8, orders 1 (seed order) | 2026-12-10-remote-seed.txt |
| Seed repeatability | — | The seed uses plain INSERT (no ON CONFLICT): it was run once on the empty database and must not be repeated; it never runs UPDATE on stock | sql/seed.sql |
| Demo index | temporary `wrangler@4.172.1 dev --env demo --port 8788 --var DEV_ROUTES:true --var WRITES_ENABLED:true`, `POST /api/dev/reindex`, then stopped | `{"indexed":17}`; `vectorize info`: vectorCount 17, processed up to 2026-12-10 04:03:16 UTC | 2026-12-10-demo-reindex.txt |

Source D1 for the demo index = remote D1 (vector id = remote `books.id`), model `@cf/baai/bge-small-en-v1.5`, 384 dimensions = index dimensions. Searchability was verified by the remote semantic smoke test below. While the temporary indexing Worker ran, writes to the remote D1 were enabled in that local process; only the reindex request was sent and the process was stopped right after.

## Step 4-8 and 4-9: build and deploy

- `npm run generate-types && npm run typecheck && npm run build`: exit 0; `public/assets/app.js` 200 KB.
- Upload: 4 assets (`index.html`, `styles.css`, `assets/app.js`, and a stale `assets/app.js.map` of 2026-12-08 left by `npm run dev`; it is gitignored and does not contain secrets, but it does not match the deployed bundle).
- `Deployed online-bookstore-2024008-demo triggers`: schedule `*/5 * * * *`, Producer and Consumer for `bookstore-2024008-order-events`.

## Step 5-1: remote smoke tests

Source: evidence/deployments/2026-12-10-remote-smoke.txt (2026-12-10 04:28-04:29 UTC).

| Resource | Expected | Actual |
|---|---|---|
| `HEAD /` | 200 | 200 text/html |
| `HEAD /styles.css` | 200 | 200 text/css |
| `HEAD /assets/app.js` | 200 | 200 text/javascript |
| `GET /api/health` | 200 | 200 `{"status":"ok","d1":1}` |
| `GET /api/books` | 200, D1 list | 200, 17 books |
| `GET /api/books/1` | 200 | 200, Database Basics, 3500 cents, stock 12 |
| `GET /api/books/search?q=database` | 200 | 200, ids 2, 1, 10, 12, 6, 4, 5, 9, 8, 11 (same as local) |
| `GET /api/books/search?q=database&mode=fts` | 200 | 200, ids 12, 1, 2, 3, 4, 5, 9, 6, 7, 8 (same as local) |
| `GET /api/books/999999` | 404 | 404 BOOK_NOT_FOUND |
| `GET /api/courses/1/books` | 200 | 200, books 1 and 7 (required) |
| `GET /api/courses/99999/books` | 404 | 404 COURSE_NOT_FOUND |
| `GET /api/orders/1/status` with a wrong key | 404 | 404 ORDER_NOT_FOUND |
| `GET /api/orders/999999/status` with a wrong key | 404, same body | 404, identical body |

First attempt (04:19 UTC) used `BASE_URL` with a trailing slash: every request went to `//...`, static files answered 307 and `//api/*` answered an empty 404 from the asset layer (not matched by `run_worker_first: /api/*`). No request reached the Worker; the evidence files were overwritten by the corrected run.

## Step 5-3: remote write guard

Source: evidence/deployments/2026-12-10-remote-write-guard.txt (04:30 UTC).

| Item | Before | After |
|---|---|---|
| Stock of book 1 | 12 | 12 |
| orders | 1 | 1 |
| order_items | 1 | 1 |
| order_events | 2 | 2 |

`POST /api/orders` → **403** `{"error":{"code":"WRITES_DISABLED","message":"Purchases and other writes are disabled."}}`. AC-ORDER-08 holds on the deployed Worker.

## Step 5-4: remote AI and rate limiting

Source: evidence/deployments/2026-12-10-remote-ai.txt.

- Semantic search `How to learn database design` (04:31 UTC): 200, ids 1, 12, 3, 7, 4, 10, 6, 11, 5, 2 (scores 0.749-0.630), prices and stock from the remote D1. Same top 4 as the local evaluation.
- Recommendation `Which book should I read first to learn SQL?`: 200, one verified book: 7 SQL for Database Beginners, 2900 cents, stock 20 (remote D1 values).
- Rate limit, first try (04:32 UTC, 11 requests back to back after a 65 s pause): 11 × 200, no 429.
- Rate limit, second try (06:56:45-06:57:11 UTC, 25 requests 0.3 s apart): requests 1-11 → 200, 12-19 → 429, 20 → 200, 21-25 → 429.
- Interpretation: the Workers Rate Limiting binding is approximate, counts per Cloudflare location and updates other instances in the background ([Cloudflare docs](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/)). The remote limiter does block (429 before any AI call, AC-SEC-01), but not exactly at request 11. A strict global limit would need a Durable Object limiter (not implemented). Local behaviour was exact in Session 3 (7 × 200 then 5 × 429 after 3 earlier calls).

## Local write acceptance (same code revision 366cad1)

Source: evidence/sql/2026-12-10-session4-local-api.txt, -local-purchase.txt, evidence/tests/2026-12-10-session4-*.txt.

- Local suite: typecheck and build exit 0; unit 32/32, ui 35/35, integration 89/89 (includes 20/20 concurrency trials, negative controls A 20 overselling, B 20 partial, C 20 correct, 11 regression tests).
- Local purchase (order 8): 201, identical retry 200 with the same order, stock 12 → 11 once, one order for the key, one `order.created` event published 03:42:44 and processed 03:42:49 (real local Queue), status `processed` with the right key, same 404 for a wrong key and an unknown order.
- `sales_daily` equals the SQL aggregate of orders/order_items for every day and book except 2026-12-07 book 1 (2 copies): that is seed order 1, whose legacy events `created`/`paid` (Lab 1 seed) are not `order.created` and are ignored by the drain and the consumer by design.

## Remote vs local verification

| Feature | Remote (read-only demo) | Local |
|---|---|---|
| Catalog, search, detail | Smoke 200 | Integration + browser |
| Purchase | 403, no row changed | 201/200 idempotent, stock decreases once |
| Concurrency, duplicate purchase | Not executed (by design) | 20/20 + negative controls |
| Queue | Producer/consumer attached; no new orders remotely | Full: publish, consume, drain, duplicate delivery |
| Semantic search, RAG | Real AI, D1 values | Fakes in tests + real AI in the evaluation |
| Rate limiting | 429 observed (approximate) | Exact in Session 3 |
| Extension | Read-only course books, 404 | Normal, failure and constraint tests |

## Rollback plan

- Worker code: `npx wrangler rollback --env demo` (or deploy an earlier commit). This does not roll back D1.
- D1: Time Travel restore to the bookmark above (only after approval; it overwrites the database).
- Demo index: re-run the indexing step against the restored D1.
- If a migration succeeds but a later deploy fails, do not roll back the Worker automatically: the schema stays at the new version.

## Limitations

- Restore was not rehearsed; no written instructor approval for deployment.
- Remote AI rate limit is approximate (see above).
- `assets/app.js.map` from an older build is publicly served (no secrets; repository is public anyway).
- The remote catalog is the synthetic seed; seed order 1 has legacy events that the consumer ignores.
- OAuth login of wrangler has broad permissions; `wrangler logout` is planned after the defense.
