# Online Bookstore — One-page Proposal

Student: 2024008 · Individual extension: **University Textbook Store**

## Problem and target users
University students waste time finding which books each course requires, and often buy the wrong edition or a book the store does not actually stock. Instructors have no single place to publish a reading list that is tied to real store inventory.

Target users:
- **Students**: browse and buy the required and optional books for the courses they take.
- **Instructors / store staff**: attach books from the catalog to a course and mark them as required or optional.

## Common system (CORE-01 … CORE-09)
Book catalog and search (D1, FTS5), customers and orders (3NF, FK), atomic purchase with stock integrity and concurrent purchase control, order events (outbox, queue consumer with idempotency), semantic search (Vectorize) and recommendations (Workers AI, RAG), tests and deployment (vitest-pool-workers, GitHub Actions, Wrangler).

## Individual extension: University Textbook Store
New data (candidate tables):

| Table | Columns (draft) | Key constraints |
|---|---|---|
| `courses` | `id` PK, `code` (e.g. `CS101`), `title`, `term` (e.g. `2026-FALL`) | `UNIQUE(code, term)` |
| `course_books` | `course_id` FK → `courses.id`, `book_id` FK → `books.id`, `requirement` (`required` / `optional`) | `PRIMARY KEY(course_id, book_id)` (no duplicate links); `CHECK(requirement IN ('required','optional'))` |

`course_books` is the M:N relationship between `courses` and `books`.

## User Story
As a **student**, I want to see all books required for my course in one list, with price and stock, so that I can buy the right books without searching the whole catalog.

## Acceptance Criteria
1. **AC-1 (M:N JOIN)**: `GET /api/courses/{id}/books` returns every book linked to the course, with title, price, stock and `requirement`, produced by a JOIN of `course_books` and `books`; a course with no books returns an empty list with status 200.
2. **AC-2 (duplicate prevention)**: Linking the same book to the same course twice is rejected (409) and the table still contains exactly one row for that pair (verified with `SELECT COUNT(*)`).
3. **AC-3 (referential integrity)**: Linking a non-existent book or course is rejected with 404 and no row is inserted.
4. **AC-4 (reverse lookup)**: `GET /api/books/{id}/courses` lists every course that uses the book, so one book can belong to many courses.
5. **AC-5 (unknown course)**: `GET /api/courses/{id}/books` for a course that does not exist returns 404.

## Out of scope
- Student enrolment, login and authentication (no student accounts tied to courses).
- Integration with real university systems (LMS, timetable).
- Real payments (purchase uses the common CORE-04 flow with test data only).
- Used-book trading, rentals, and edition/ISBN comparison.
- Instructor approval workflow for reading lists.
