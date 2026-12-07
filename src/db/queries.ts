// Parameterized SQL only (Constitution Principle IV, task T008).
import type { Book, BookSummary, Category } from './schema';

const SUMMARY_COLUMNS = 'id, title, author, price_cents, stock, category_id';
const DETAIL_COLUMNS =
  'id, category_id, title, author, description, isbn, price_cents, stock, published_date, created_at, updated_at';

// FR-011: title ascending (case-insensitive), then id as a tie-breaker.
const ORDER_BY = 'ORDER BY title COLLATE NOCASE, id';

export const SEARCH_LIMIT = 10; // FR-005, AC-SEARCH-04

export async function selectAllBooks(db: D1Database): Promise<BookSummary[]> {
  const { results } = await db.prepare(`SELECT ${SUMMARY_COLUMNS} FROM books ${ORDER_BY}`).all<BookSummary>();
  return results;
}

export async function selectBookById(db: D1Database, id: number): Promise<Book | null> {
  return db.prepare(`SELECT ${DETAIL_COLUMNS} FROM books WHERE id = ?`).bind(id).first<Book>();
}

// FR-003/FR-004: LIKE on title or author; SQLite LIKE is case-insensitive for ASCII.
// FR-012: one row per book, because the query reads a single table with OR.
// The query string is used as-is (no trimming), see spec Clarifications 2026-12-06.
export async function searchBooks(db: D1Database, query: string): Promise<BookSummary[]> {
  const pattern = `%${query}%`;
  const { results } = await db
    .prepare(`SELECT ${SUMMARY_COLUMNS} FROM books WHERE title LIKE ? OR author LIKE ? ${ORDER_BY} LIMIT ?`)
    .bind(pattern, pattern, SEARCH_LIMIT)
    .all<BookSummary>();
  return results;
}

export async function selectAllCategories(db: D1Database): Promise<Category[]> {
  const { results } = await db
    .prepare('SELECT id, name, description, created_at FROM categories ORDER BY name COLLATE NOCASE, id')
    .all<Category>();
  return results;
}
