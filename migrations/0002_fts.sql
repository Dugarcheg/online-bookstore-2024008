-- Migration 0002: FTS5 full-text index over books.title and books.author.
-- Source: specs/002-purchase (FR-FTS-01, AC-FTS-01, AC-FTS-02), Session 2 Step 5.2.
-- books stays the source of truth; books_fts is a derived index (external content).

CREATE VIRTUAL TABLE books_fts USING fts5(
  title,
  author,
  content = 'books',
  content_rowid = 'id'
);

CREATE TRIGGER books_fts_ai AFTER INSERT ON books
BEGIN
  INSERT INTO books_fts (rowid, title, author) VALUES (new.id, new.title, new.author);
END;

CREATE TRIGGER books_fts_ad AFTER DELETE ON books
BEGIN
  INSERT INTO books_fts (books_fts, rowid, title, author) VALUES ('delete', old.id, old.title, old.author);
END;

-- Stock and price updates do not touch the index.
CREATE TRIGGER books_fts_au AFTER UPDATE OF id, title, author ON books
BEGIN
  INSERT INTO books_fts (books_fts, rowid, title, author) VALUES ('delete', old.id, old.title, old.author);
  INSERT INTO books_fts (rowid, title, author) VALUES (new.id, new.title, new.author);
END;

-- Backfill books that existed before this migration.
INSERT INTO books_fts (books_fts) VALUES ('rebuild');
