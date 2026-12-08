# Feature Specification: University Textbook Store (individual extension)

**Feature Branch**: `004-university-textbook-store`
**Created**: 2026-12-07
**Status**: Draft (Lab 1 Step 8: spec and draft ERD only, nothing implemented)
**Input**: wiki/raw/proposal.md (moved from docs/llm-wiki/raw/ by CHG-002) (Lab 0 Step 11)

## Problem and Users

University students waste time finding which books each course requires, and often buy the wrong edition or a book the store does not stock. Instructors have no single place to publish a reading list tied to real store inventory.

- **Student**: sees the required and optional books for a course, with price and stock, and buys them through the common purchase flow.
- **Instructor / store staff**: links catalog books to a course and marks each as required or optional.

## Why a new data entity is needed

The common schema has no notion of a course. A reading list is a many-to-many relationship: one course uses many books, and one book (for example an introductory text) is used by many courses. The relationship also carries its own attribute, `requirement` (required or optional), which belongs to the pair (course, book), not to the book or the course alone. Storing it in `books` would repeat course data per book and break 3NF, so two new tables are needed: `courses` and the junction table `course_books`.

## User Scenarios & Testing

### User Story 1: Course reading list (Priority: P1)

As a student, I want to see all books for my course in one list, with price and stock, so that I can buy the right books without searching the whole catalog.

**Acceptance Scenarios**:

1. **Given** a course with linked books, **When** the student requests `GET /api/courses/{id}/books`, **Then** the response is HTTP 200 with every linked book and its title, price_cents, stock and requirement, produced by a JOIN of `course_books` and `books` (AC-EXT-01).
2. **Given** a course with no linked books, **When** the student requests its reading list, **Then** the response is HTTP 200 with `[]` (AC-EXT-01).
3. **Given** a course id that does not exist, **When** the student requests its reading list, **Then** the response is HTTP 404 (AC-EXT-05).

### User Story 2: Manage course-book links (Priority: P2)

As store staff, I want to link a catalog book to a course as required or optional, so that the reading list matches the course.

**Acceptance Scenarios**:

1. **Given** a book already linked to a course, **When** staff link the same book to the same course again, **Then** the request is rejected with HTTP 409 and `SELECT COUNT(*) FROM course_books WHERE course_id = ? AND book_id = ?` still returns 1 (AC-EXT-02).
2. **Given** a book id or course id that does not exist, **When** staff try to link them, **Then** the request is rejected with HTTP 404 and no row is inserted (AC-EXT-03).

### User Story 3: Reverse lookup (Priority: P3)

As a student or staff member, I want to see which courses use a book, so that I know one book can serve several courses.

**Acceptance Scenarios**:

1. **Given** a book linked to several courses, **When** `GET /api/books/{id}/courses` is requested, **Then** the response is HTTP 200 with every course that uses the book (AC-EXT-04).

### Edge Cases

- `requirement` other than `required` or `optional` is rejected (CHECK constraint, HTTP 400).
- The same course code in two different terms is two different courses (`UNIQUE(code, term)`).
- Deleting a book that is linked to a course: not decided yet (see Open Questions).

## Requirements

- **FR-EXT-01**: The system MUST store courses with code, title and term; the pair (code, term) MUST be unique.
- **FR-EXT-02**: The system MUST store course-book links in a junction table with requirement `required` or `optional`.
- **FR-EXT-03**: A course-book pair MUST appear at most once (primary key on `course_id, book_id`).
- **FR-EXT-04**: Links MUST reference existing courses and books (foreign keys); invalid references return 404.
- **FR-EXT-05**: `GET /api/courses/{id}/books` MUST return the reading list via a JOIN, ordered by requirement (required first), then title.
- **FR-EXT-06**: `GET /api/books/{id}/courses` MUST return all courses that use the book.
- **FR-EXT-07**: All SQL MUST be parameterized (Constitution Principle IV).

## Draft ERD (extension tables only)

```mermaid
erDiagram
    COURSES ||--o{ COURSE_BOOKS : "has reading list"
    BOOKS ||--o{ COURSE_BOOKS : "is used in"

    COURSES {
        INTEGER id PK
        TEXT code "NOT NULL, e.g. CS101"
        TEXT title "NOT NULL"
        TEXT term "NOT NULL, e.g. 2026-FALL"
    }

    COURSE_BOOKS {
        INTEGER course_id PK "FK -> courses.id"
        INTEGER book_id PK "FK -> books.id"
        TEXT requirement "NOT NULL, CHECK IN ('required','optional')"
    }
```

| Table | Key constraints |
|---|---|
| `courses` | PK `id`; `UNIQUE(code, term)`; `NOT NULL` on code, title, term |
| `course_books` | `PRIMARY KEY(course_id, book_id)`; FK `course_id` -> `courses(id)`; FK `book_id` -> `books(id)`; `CHECK(requirement IN ('required','optional'))` |

Cardinality: courses 1:N course_books, books 1:N course_books, so **courses <-> books is M:N** through `course_books`.

3NF: `courses` attributes depend only on `id`; `requirement` depends on the whole key (course_id, book_id); book data (title, price, stock) stays in `books` and is read by JOIN, not copied.

## Success Criteria

- **SC-EXT-01**: Each of AC-EXT-01..05 has one automated test that passes against real local D1.
- **SC-EXT-02**: A duplicate link attempt never creates a second row (verified by COUNT).

## Out of Scope

- Student enrolment, login and authentication.
- Integration with real university systems (LMS, timetable).
- Real payments (purchase uses the common flow with test data only).
- Used-book trading, rentals, edition/ISBN comparison.
- Instructor approval workflow for reading lists.

## Open Questions (for speckit-clarify later)

- Should deleting a book that is linked to a course be blocked (RESTRICT) or remove the links (CASCADE)?
- Who may create links in this capstone without authentication (admin token, seed only)?
- Is `requirement` enough, or is a per-course note (for example "chapters 1-5") needed?
