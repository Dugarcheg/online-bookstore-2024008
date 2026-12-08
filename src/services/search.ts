// FTS5 search: specs/002-purchase FR-FTS-02 (tasks T005).
import type { BookSummary } from '../db/schema';
import { SEARCH_LIMIT } from '../db/queries';

// Each run of Unicode letters/digits becomes one quoted token; user FTS5 syntax is never interpreted.
export function buildFtsQuery(input: string): string {
  const tokens = input.trim().match(/[\p{L}\p{N}]+/gu) ?? [];
  return tokens.map(token => `"${token}"`).join(' AND ');
}

// FTS5 decides which books match; price and stock come from books (D1 source of truth).
export async function searchFts(db: D1Database, input: string): Promise<BookSummary[]> {
  const query = buildFtsQuery(input);
  if (!query) return [];
  const { results } = await db.prepare(
    `SELECT b.id, b.title, b.author, b.price_cents, b.stock, b.category_id
     FROM books_fts JOIN books b ON b.id = books_fts.rowid
     WHERE books_fts MATCH ?
     ORDER BY bm25(books_fts), b.id
     LIMIT ?`,
  ).bind(query, SEARCH_LIMIT).all<BookSummary>();
  return results;
}
