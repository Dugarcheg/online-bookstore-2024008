# Feature Specification: University Textbook Store (individual extension)

**Feature Branch**: `004-university-textbook-store`
**Created**: 2026-12-07
**Status**: Revised 2026-12-10 for Session 3 (CHG-005: aligned with Session 3 Step 6-4/6-5); implemented on `feature/003-events-recommendation`, awaiting student approval
**Input**: wiki/raw/proposal.md (moved from docs/llm-wiki/raw/ by CHG-002) (Lab 0 Step 11)

## Problem and Users

University students waste time finding which books each course requires, and often buy the wrong edition or a book the store does not stock. Instructors have no single place to publish a reading list tied to real store inventory.

- **Student**: sees the required and optional books for a course, with price and stock, and buys them through the common purchase flow.
- **Instructor / store staff**: links catalog books to a course and marks each as required or optional.

## Why a new data entity is needed

The common schema has no notion of a course. A reading list is a many-to-many relationship: one course uses many books, and one book (for example an introductory text) is used by many courses. The relationship also carries its own attribute, `requirement` (required or optional), which belongs to the pair (course, book), not to the book or the course alone. Storing it in `books` would repeat course data per book and break 3NF, so two new tables are needed: `courses` and the junction table `course_books`.

## User Scenarios & Testing

### User Story 1: Course textbooks (Priority: P1)

As a university student, I want to select a course and view its associated textbooks, so that I can purchase the appropriate books for my studies.

**Acceptance Scenarios** (numbering of Session 3 Step 6-4):

1. **Given** course DB301 linked to books 1, 3 and 7, **When** `GET /api/courses/1/books`, **Then** 200 with exactly those three books (AC-EXT-01, AC-EXT-04), equal to the SQL JOIN of `course_books` and `books`.
2. **Given** book 3 linked to DB301 and SE301, **Then** it appears in both course lists (AC-EXT-02).
3. **Given** an existing pair (course 1, book 1), **When** the same pair is inserted again, **Then** the primary key rejects it and `COUNT(*)` stays 1 (AC-EXT-03).
4. **Given** an unknown course ID, **Then** 404 `COURSE_NOT_FOUND`; a malformed ID gives 400 `INVALID_INPUT` (AC-EXT-05).
5. **Given** an existing course without books, **Then** 200 `{"books": []}` (boundary).
6. **Given** a course with required and optional books, **When** `GET /api/courses/{id}/books` is called without `all=true`, **Then** only required books are returned; with `all=true` every linked book is returned (AC-EXT-06, CHG-006).
7. **Given** the Courses page, **When** the student selects a course, **Then** ExtensionPanel calls `GET /api/courses/{id}/books`, shows Required/Optional, D1 price and stock, and "View Book" opens the existing BookDetail.

## Requirements

- **FR-EXT-01**: `courses(id INTEGER PRIMARY KEY, course_code TEXT NOT NULL UNIQUE, course_name TEXT NOT NULL)`.
- **FR-EXT-02**: `course_books(course_id → courses.id ON DELETE CASCADE, book_id → books.id ON DELETE RESTRICT, required INTEGER NOT NULL DEFAULT 1 CHECK (required IN (0,1)), PRIMARY KEY (course_id, book_id))`, index on `book_id`. Migration `0005_courses.sql` (0003 and 0004 are taken).
- **FR-EXT-03**: Links are created only by seed data (`sql/seed-extension.sql`); there is no write API in this version (no authentication).
- **FR-EXT-04**: Deleting a linked book is blocked (RESTRICT); deleting a course removes its links (CASCADE).
- **FR-EXT-05**: `GET /api/courses` → `{courses: [{id, courseCode, courseName}]}` ordered by `course_code`.
- **FR-EXT-06**: `GET /api/courses/{id}/books[?all=true]` → `{books: [{id, title, author, priceCents, stock, required}]}` via JOIN on `course_books`, ordered by book ID; by default `required = 1` only, `all=true` (exactly this value) returns every link (CHG-006). The React panel has a "Show all textbooks" checkbox. ID must match `^[1-9]\d*$`.
- **FR-EXT-07**: All SQL is parameterized (Constitution IV). Error code `COURSE_NOT_FOUND` is added to the error contract.

## ERD (extension tables)

```mermaid
erDiagram
    COURSES ||--o{ COURSE_BOOKS : "has textbooks"
    BOOKS ||--o{ COURSE_BOOKS : "is used in"
    COURSES {
        INTEGER id PK
        TEXT course_code "NOT NULL UNIQUE"
        TEXT course_name "NOT NULL"
    }
    COURSE_BOOKS {
        INTEGER course_id PK "FK -> courses.id"
        INTEGER book_id PK "FK -> books.id"
        INTEGER required "NOT NULL DEFAULT 1, CHECK IN (0,1)"
    }
```

Cardinality: courses 1:N course_books, books 1:N course_books, so courses ↔ books is M:N. 3NF: `required` depends on the whole key (course_id, book_id); book data stays in `books` and is read by JOIN.

## Success Criteria

- **SC-EXT-01**: AC-EXT-01..06 each have an automated test against real local D1 (`tests/integration/courses.test.ts`): at least two normal and one failure/boundary test.
- **SC-EXT-02**: The API response for course 1 equals the direct SQL JOIN result (test + evidence).

## Out of Scope

- Write API for links, enrolment, login, terms/semesters, reverse lookup endpoint, real university systems, real payments.

## Clarifications

### Session 2026-12-10 (CHG-005)

- Q: Field names and AC numbering differ from Session 3 Step 6-4/6-5. → A (proposed): follow Session 3 (`course_code`, `course_name`, `required` 0/1, AC-EXT-01..05 as in the PDF). The Lab 1 draft is kept in git history and `wiki/raw/2026-12-07-spec-004-draft.md`.
- Q: RESTRICT or CASCADE when a linked book is deleted? → A (proposed): RESTRICT for books, CASCADE for courses.
- Q: Who creates links without authentication? → A (proposed): seed only.
