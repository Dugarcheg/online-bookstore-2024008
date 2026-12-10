# Specification Changes

## CHG-001: Trim leading and trailing whitespace in book search (2026-12-07)

- Feature: specs/001-catalog-search
- Found by: manual test after implementation (Lab 1 Step 7), evidence in docs/llm-wiki/raw/2026-12-07-curl-catalog-search.txt
- Observed: `GET /api/books/search?q=%20%20database%20%20` returned `[]` (HTTP 200), while `q=database` returned 10 books.
- Reason: the spec had no whitespace rule. The 2026-12-06 clarification said the query is used as-is, so the code searched for `%  database  %`.
- Change: add FR-SEARCH-06 "Trim leading and trailing whitespace" and AC-SEARCH-06 "`  database  ` returns the same results as `database`".
- Impact:
  - FR-007 / AC-SEARCH-05: a whitespace-only `q` is now empty after trimming and returns 400 (before: searched as-is, 200). This supersedes the Q1 clarification for whitespace-only input.
  - Code: `src/routes/books.ts` trims `q` before validation and search. No schema change.
  - Inner spaces are kept (`q=database%20systems` is unchanged).
- New tests: `AC-SEARCH-06 (CHG-001)` and `CHG-001: whitespace-only query ... returns HTTP 400` in tests/integration/books.test.ts.
- Approved by: student, 2026-12-07.
- Status: implemented, see test logs 2026-12-07-vitest-chg-001-before.txt (fails) and 2026-12-07-vitest-chg-001-after.txt (passes).

## CHG-002: Move the project onto the instructor Starter v0.1.0 (2026-12-08)

- Feature: specs/001-catalog-search (contract only) and project structure.
- Trigger: on 2026-12-08 the instructor sent the React edition of Lab 0 and Session 1 and the official Starter ZIP (`online-bookstore-full-stack-starter.zip`, Starter v0.1.0, Rev. 2). Lab 0 section 13.4 allows Starter-dependent work to be completed late.
- How: the unchanged Starter is commit "Import instructor Starter v0.1.0" on branch `starter-v0.1.0`; it was merged into this repository with `--allow-unrelated-histories`, so both histories are kept.
- Changes:
  - Error body: `{error: "<code>", message}` becomes the Starter envelope `{error: {code, message}}`. Codes: `INVALID_INPUT` (400: bad book id, empty query), `BOOK_NOT_FOUND` (404), `NOT_FOUND` (404: unknown API route), `WRITES_DISABLED` (403), `INTERNAL_ERROR` (500). `contracts/openapi.yaml` ErrorResponse updated. Success bodies (arrays of books and categories, snake_case fields) are unchanged.
  - `GET /api/health` now runs `SELECT 1` on D1 and returns `{status: "ok", d1: 1}` (Lab 0 requirement). Before: a static `{status, service, phase}`.
  - Non-GET requests to `/api/*` return 403 `WRITES_DISABLED` while `WRITES_ENABLED` is not `"true"` (Starter write guard). Before: 404.
  - Non-API paths are served from `public/` (React shell) instead of a plain-text page.
  - Tests: `@cloudflare/vitest-plugin` removed. Unit and UI tests run in Node/jsdom (`npm run test:unit`, `npm run test:ui`); integration tests call a fresh local Worker over HTTP (`npm run test:integration`). `scripts/test-integration.mjs` now applies `migrations/` and `sql/seed.sql` to that local D1 before the tests.
  - Tool versions follow the Starter pins (Node 22, wrangler 4.50.0, vitest 3.2.4, React 19.1.1).
  - Wiki moves from `docs/llm-wiki/` to `wiki/` (Starter layout). Older entries in this file and in docs/ai-prompt-log.md keep their original paths; `docs/llm-wiki/raw/X` is now `wiki/raw/X`.
- Impact on ACs: AC-SEARCH-01..06 unchanged; only the error body shape in the AC-SEARCH-05 and 404 tests changed.
- Approved by: student, 2026-12-08.
- Status: implemented on branch `feature/starter-migration`; evidence to be recorded from the student's machine.

## CHG-003: React user interface for catalog and search (2026-12-08)

- Feature: specs/001-catalog-search.
- Trigger: the React edition of Session 1 requires a React frontend (Step 5) and AC-UI-01..03; the original spec 001 covered only the API.
- Change: add User Story 4, AC-UI-01..03, FR-UI-01..03 to spec.md and tasks T042-T047. API behaviour unchanged.
- New tests: tests/ui/KeywordSearch.test.tsx and tests/ui/app.test.tsx (mocked fetch).
- Approved by: student, 2026-12-08.
- Status: implemented on branch `feature/starter-migration`; browser and SQL comparison evidence pending.

## CHG-004: Search mode and query length limit (2026-12-08)

- Feature: specs/001-catalog-search (search contract), introduced by specs/002-purchase (Session 2 Step 5.6).
- Trigger: Session 2 adds FTS5. The guide proposes an optional `mode=fts` parameter and says the route must reject excessively long queries and unsupported modes. Replacing LIKE with FTS5 would change observable results (`base` matches "Database" with LIKE, not with FTS5 tokens), so LIKE stays the default.
- Change:
  - `GET /api/books/search` accepts `mode=like|fts`; missing `mode` = `like`. AC-SEARCH-01..06 keep their behavior for `like`.
  - Unknown `mode` → 400 `INVALID_INPUT`.
  - `q` longer than 100 characters after trimming → 400 `INVALID_INPUT` for both modes (before: no limit in the Worker; the UI already limits input to 100).
  - `mode=like` and `q` longer than 48 UTF-8 bytes → 400 `INVALID_INPUT`. Found 2026-12-08 while writing the length test: D1 rejects LIKE patterns over 50 bytes ("LIKE or GLOB pattern too complex: SQLITE_ERROR"), so `q` of 49 ASCII characters (or 25 Cyrillic letters) returned HTTP 500 in the Session 1 code. These two limits are the only behavior changes for existing LIKE requests.
  - `mode=fts` with no letters or digits in `q` → 200 `[]`.
- Impact: spec 001 gets FR-SEARCH-07 (length limit) and a note that `mode` exists; OpenAPI gets the `mode` parameter. Schema: new migration 0002_fts.sql (no change to existing tables).
- New tests: AC-FTS-03 (default mode unchanged), AC-FTS-04 (bad mode, 101 characters), 48/49-byte LIKE boundary (ASCII and Cyrillic).
- Approved by: student, 2026-12-08 (together with specs/002-purchase/spec.md).
- Status: approved; implementation on branch `feature/002-purchase` (tasks T005, T010).

## CHG-005: Align the individual extension spec with Session 3 (2026-12-10)

- **Previous**: `specs/004-university-textbook-store` Lab 1 draft: `courses(code, title, term)`, `course_books.requirement TEXT`, AC-EXT-01..05 in its own numbering, staff POST links and a reverse lookup endpoint.
- **New**: Session 3 Step 6-4/6-5 model and numbering: `courses(course_code UNIQUE, course_name)`, `course_books.required 0/1`, AC-EXT-01..05 as in the course document; links from seed only; migration `0005_courses.sql`.
- **Reason**: the review checks the Session 3 acceptance criteria; one numbering avoids mismatches between spec, tests and demo.
- **Impact**: spec 004, migration 0005, `sql/seed-extension.sql`, `src/routes/courses.ts`, `client/components/ExtensionPanel.tsx`, `tests/integration/courses.test.ts`, UI tests.
- **Status**: proposed by Claude 2026-12-10, student approval pending.

## CHG-006: Show required textbooks by default (2026-12-10)

- **Origin**: Session 3 Step 7. The AI error used here (`SELECT * FROM books WHERE category_id = 1` for course textbooks) is an **instructor-seeded fault exercise**: the agent did not actually produce it in this project.
- **Fault analysis**: `category_id` is a book classification, not a course. On the seed it returns 12 books of category 1, while DB301 has 3 linked textbooks (1, 3, 7). It ignores the M:N junction table and violates AC-EXT-04. Corrected query: parameterized JOIN of `course_books` and `books` on `cb.course_id = ?`. Regression test: `tests/integration/courses.test.ts` ("Step 7 fault exercise").
- **Previous requirement**: display all linked textbooks.
- **New requirement**: display required textbooks by default; `GET /api/courses/{id}/books?all=true` and the "Show all textbooks" checkbox show all (AC-EXT-06).
- **Reason**: students find required textbooks faster.
- **Impact**: spec 004 (AC-EXT-06, FR-EXT-06), `src/routes/courses.ts` (`AND (? = 1 OR cb.required = 1)`), `client/api.ts`, `ExtensionPanel`, integration and UI tests. AC-EXT-01/02/04 tests now use `?all=true`.
- **Status**: proposed by Claude 2026-12-10, student approval pending.
