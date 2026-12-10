-- Seed for the individual extension (specs/004-university-textbook-store, migration 0005).
-- Separate from sql/seed.sql because the 0002/0003 backfill test applies seed.sql on a 0001-only schema.
-- Run after sql/seed.sql on a fresh local D1. Synthetic data only.
INSERT INTO courses (id, course_code, course_name) VALUES
  (1, 'DB301', 'Database Theory and Application'),
  (2, 'SE301', 'Software Engineering'),
  (3, 'CS201', 'Algorithms and Networks'),
  (4, 'EMPTY100', 'Course Without Books');

INSERT INTO course_books (course_id, book_id, required) VALUES
  (1, 1, 1),
  (1, 7, 1),
  (1, 3, 0),
  (2, 3, 0),
  (2, 14, 1),
  (2, 17, 1),
  (3, 16, 1),
  (3, 15, 0);
