# FTS5 Full-Text Search

Sources: specs/002-purchase/spec.md (AC-FTS-01..05, FR-FTS-01..03), docs/changes.md CHG-004, migrations/0002_fts.sql, src/services/search.ts, evidence/sql/2026-12-08-lab2-like-query-plan.txt, evidence/sql/2026-12-08-lab2-fts-backfill.txt, commit 848c776.

## Verified observations
- `EXPLAIN QUERY PLAN` for `title LIKE '%database%'` shows `SCAN books`: a leading wildcard reads the whole table.
- After applying 0002 to the existing local database, all 17 books (inserted before the migration) were in `books_fts` (rebuild backfill).
- Integration tests (fts.test.ts): insert, rename and delete of a book update the index; a purchase changes stock and the FTS response shows the new stock, because price and stock come from `books`.
- `base` finds 10 books with LIKE and 0 with FTS5 (token match). This is why FTS5 is an optional `mode=fts` and LIKE stays the default (CHG-004).
- D1 rejects LIKE patterns over 50 bytes; a 49-character LIKE search returned HTTP 500 in the Session 1 code. Now 400 (CHG-004).

## Design
- External-content table (`content='books'`): the index is derived and can always be rebuilt with `INSERT INTO books_fts(books_fts) VALUES('rebuild')`.
- User input is never FTS5 syntax: letters/digits runs are quoted and joined with AND (`buildFtsQuery`).
- Backup: `wrangler d1 export` has limits with FTS5 tables (Not run here); see specs/002-purchase/data-model.md.

Related: [[design-decisions]], [[test-results-and-lessons]].
