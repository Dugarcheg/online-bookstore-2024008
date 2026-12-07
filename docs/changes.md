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
