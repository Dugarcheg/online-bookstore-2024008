# Test Results and Lessons

## Runs

| Date | What | Result | Source |
|---|---|---|---|
| 2026-12-07 | `npx vitest run` after implementing catalog and search | 3 files, 15 passed (15) | raw/2026-12-07-vitest-catalog-search.txt |
| 2026-12-07 | Manual curl against `npx wrangler dev` | 8 requests; see table below | raw/2026-12-07-curl-catalog-search.txt |
| 2026-12-07 | `npx vitest run` with new CHG-001 tests, before the fix | 2 failed, 14 passed (16) | raw/2026-12-07-vitest-chg-001-before.txt |
| 2026-12-07 | `npx vitest run` after the CHG-001 fix | 3 files, 16 passed (16) | raw/2026-12-07-vitest-chg-001-after.txt |

`npm run typecheck` exit 0 after implementation and after CHG-001: reported in the terminal, no log file in raw/ (Not verified by a raw/ source).

## Manual curl results (before CHG-001)

Source: raw/2026-12-07-curl-catalog-search.txt.

| Request | Status | Result |
|---|---|---|
| `search?q=database` | 200 | books matching title or author |
| `search?q=DATABASE` | 200 | same list as lowercase (AC-SEARCH-02) |
| `search?q=unknown-book-xyz` | 200 | `[]` (AC-SEARCH-03) |
| `search?q=` | 400 | `empty_query` (AC-SEARCH-05) |
| `books/1` | 200 | full book detail |
| `books/999999` | 404 | `not_found` |
| `categories` | 200 | three categories ordered by name |
| `search?q=%20%20database%20%20` | 200 | `[]`: the defect, see CHG-001 |

## Defects and fixes

### Whitespace around the search query (CHG-001)

- Found: manually, after implementation, as Lab 1 Step 7 expects. The spec had no rule, so the tests passed while the behaviour was wrong.
- Fix: spec first (FR-SEARCH-06, AC-SEARCH-06, docs/changes.md), then the tests failed (2 of 16), then `q` was trimmed in src/routes/books.ts, then 16 of 16 passed.
- Retest with curl after the fix returned books with HTTP 200 (reported in the terminal; Not verified by a raw/ source).

## Lessons

- Passing tests only prove the written criteria. A rule that is missing from the spec cannot be caught by its tests; it has to be found by trying real input and then added to the spec.
- The seed must be designed for the criteria: 13 books match "database" so the 10-result limit is really exercised (AC-SEARCH-04).
- The test D1 starts empty; migrations and seed are loaded in tests/apply-migrations.ts, otherwise every test fails with "no such table".
- AI output needed review at every step (details in docs/ai-prompt-log.md): wrong package and config names in the plan, a forbidden trim rule in the first spec draft, an incorrect claim that whitespace-only queries return `[]`.

## Open

- T013 (empty catalog returns `[]`) is not implemented: the test database always contains the seed.
- No tests yet for orders, purchases or the extension.

## Session 2 runs (student machine, 2026-12-08, commit 848c776)

| What | Result | Source |
|---|---|---|
| typecheck, build | exit 0 | terminal (Step 16 commands) |
| test:unit | 1 passed (1) | evidence/tests/2026-12-08-lab2-unit.txt |
| test:ui | 21 passed (21) | evidence/tests/2026-12-08-lab2-ui.txt |
| test:integration | 10 files, 56 passed (56) | evidence/tests/2026-12-08-lab2-integration.txt |
| 20 concurrency trials | 20/20 PASS | evidence/tests/2026-12-08-lab2-concurrency.txt |
| Negative controls | A overselling 20; B partial 20; C correct 20 | evidence/tests/2026-12-08-lab2-negative-control.txt |
| Local migrations 0002/0003 | applied; 17 of 17 books indexed | evidence/sql/2026-12-08-lab2-fts-backfill.txt |
| Browser + SQL Step 9.4 | order 3 receipt = SQL JOIN | evidence/browser/lab2-*.png, evidence/sql/2026-12-08-lab2-purchase-verification.txt |

## Session 2 defects and lessons
- D1 LIKE pattern limit (50 bytes): a long search returned 500. Found only because a boundary test was written; fixed through CHG-004 (spec first).
- The main agent's Step 2 report: two findings were false (branch, "placeholder" D1 ID). The "file-handle bug" was first judged false (it passed on Node 22) but later reproduced on Node 22 as an intermittent wrangler 4.50.0 `d1 execute --file` error. Lesson: one passing run does not disprove an intermittent failure; check reports against real commands, repeatedly.
- Fix: SQL files are passed with `--command=<sql>` in the test runner and tests.
- `wrangler d1 execute --json` prints NULL as "null"; compare with `IS NULL` in SQL.
- A green HTTP response is not proof: every integration test reads D1 directly. See [[concurrency-control]], [[database-transactions]].

## Session 4 (2026-12-10, commit 366cad1, student machine)

- typecheck and build exit 0; unit 32/32, ui 35/35, integration 89/89 (evidence/tests/2026-12-10-session4-*.txt).
- New tests: purchase quantity validation (8), React cancellation and late responses (4), API regression table (11, includes route order: `/api/books/semantic` is not parsed as a book ID).
- Concurrency 20/20 again; negative controls A 20 overselling, B 20 partial, C 20 correct.
- Lessons:
  - A trailing slash in `BASE_URL` made every smoke request go to `//api/...`, which bypassed `run_worker_first` and returned empty 404s; the Worker was fine. Check the exact URL before reading a failing smoke test.
  - The remote rate limiter is approximate: one burst of 11 passed, another blocked from request 12.
  - `sales_daily` vs the order aggregate differs only for seed order 1 (legacy events); compare read models only over events the consumer handles.
