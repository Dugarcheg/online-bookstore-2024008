-- Migration 0005: University Textbook Store (individual extension).
-- Source: specs/004-university-textbook-store (FR-EXT-01..04, AC-EXT-01..05), Session 3 Step 6-5.

CREATE TABLE courses (
  id INTEGER PRIMARY KEY,
  course_code TEXT NOT NULL UNIQUE,
  course_name TEXT NOT NULL
);

-- Junction table for the M:N relationship courses <-> books.
-- The composite primary key rejects a duplicate course-book pair (AC-EXT-03).
-- required belongs to the pair (course, book), not to the book or the course (3NF).
CREATE TABLE course_books (
  course_id INTEGER NOT NULL REFERENCES courses(id) ON DELETE CASCADE,
  book_id INTEGER NOT NULL REFERENCES books(id) ON DELETE RESTRICT,
  required INTEGER NOT NULL DEFAULT 1 CHECK (required IN (0, 1)),
  PRIMARY KEY (course_id, book_id)
);

CREATE INDEX idx_course_books_book_id ON course_books(book_id);
