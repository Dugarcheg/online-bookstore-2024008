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
