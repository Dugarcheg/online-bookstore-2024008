# Individual extension: University Textbook Store (M:N)

Sources: specs/004-university-textbook-store (AC-EXT-01..06, CHG-005, CHG-006), migrations/0005_courses.sql, sql/seed-extension.sql, src/routes/courses.ts, client/components/ExtensionPanel.tsx, tests/integration/courses.test.ts.

## Design
- `courses` 1:N `course_books` N:1 `books` → M:N. Composite PK `(course_id, book_id)` rejects duplicate links; `required` (0/1, CHECK) belongs to the pair.
- `GET /api/courses`, `GET /api/courses/{id}/books[?all=true]`; 404 `COURSE_NOT_FOUND`; empty course → `[]`.
- CHG-006: required textbooks by default, `all=true` for all (AC-EXT-06).

## AI error analysis (Session 3 Step 7)
- **Instructor-seeded fault exercise**, not an observed agent error: `SELECT * FROM books WHERE category_id = 1` treats a category as a course. On the seed it returns 12 books; DB301 has 3 linked textbooks (1, 3, 7). Violates AC-EXT-04. Correct: JOIN on `course_books`. Regression test in courses.test.ts.

## Verified
- Student run 2026-12-10 at 6b9d68c: integration exit 0 (AC-EXT-01..05); manual curl: course list, course 1 books, 99999 → 404.
- AC-EXT-06 (CHG-006): Claude's run only (courses 9/9, ui 31/31); student run Not run.

Related: [[design-decisions]].
