# Project proposal — Lab 0
Status: Submitted in Lab 0 (2026-12-06). Full text: `wiki/raw/proposal.md`. This page fills the Starter template from that text.
- Student ID: 2024008
- GitHub URL / actual absolute repository path: https://github.com/Dugarcheg/online-bookstore-2024008 · `~/Projects/online-bookstore-2024008` (WSL2 Ubuntu)
- Problem and intended users: university students cannot easily find which books each course requires and buy the wrong edition or a book that is not stocked. Users: students; instructors / store staff who attach books to a course.
- Selected extension and why it needs a new entity/relationship: **University Textbook Store**. A course needs many books and one book is used in many courses (M:N), so the schema needs `courses` and the link table `course_books` with a `requirement` attribute; this cannot be stored in `books` or `categories`.
- Proposed ERD/cardinality: `courses` (id PK, code, title, term, UNIQUE(code, term)) 1—N `course_books` (course_id FK, book_id FK, requirement CHECK IN ('required','optional'), PRIMARY KEY(course_id, book_id)) N—1 `books`.
- User story: As a student, I want to see all books required for my course in one list, with price and stock, so that I can buy the right books without searching the whole catalog.
- AC-EXT-01 (measurable): `GET /api/courses/{id}/books` for a course with two linked books returns both books with title, price, stock and `requirement` (JOIN of `course_books` and `books`); a course with no books returns `[]` with 200. (Proposal AC-1.)
- AC-EXT-02 (measurable): linking the same book to the same course twice is rejected with 409 and `SELECT COUNT(*)` for that pair stays 1. (Proposal AC-2.)
- AC-EXT-03 (failure/boundary): `GET /api/courses/{id}/books` for a course that does not exist returns 404. (Proposal AC-5.)
- Additional ACs in the proposal: AC-3 (linking a non-existent book or course returns 404, no row inserted) and AC-4 (`GET /api/books/{id}/courses` lists every course using the book).
- Expected SQL and visible React interaction: `SELECT b.id, b.title, b.price_cents, b.stock, cb.requirement FROM course_books cb JOIN books b ON b.id = cb.book_id WHERE cb.course_id = ?`; in React the student picks a course and sees its book list with required/optional labels.
- Out of scope: student enrolment and login, LMS/timetable integration, real payments, used-book trading and rentals, instructor approval workflow.
- Actual environment evidence and approval: Lab 0 screenshots uploaded to Classroom on 2026-12-06. Starter-dependent evidence (npm ci, typecheck, build, React shell, health with D1) is redone after CHG-002 and stored in `evidence/setup/`.
