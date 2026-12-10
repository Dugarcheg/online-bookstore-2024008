// Semantic retrieval with D1 hydration: specs/003-events-recommendation FR-SEM-03 (task T308), AC-SEM-01, AC-SEM-02.
// Vectorize only ranks IDs; every returned book, price and stock comes from D1.
import type {AiPort, VectorPort} from './ai';

export const TOP_K = 10;
export const MAX_QUERY_LENGTH = 500;

export type HydratedBook = {id: number; title: string; author: string; description: string | null; priceCents: number; stock: number};
export type RankedBook = HydratedBook & {score: number};

const BOOK_COLUMNS = 'id, title, author, description, price_cents AS priceCents, stock';

export async function getBookById(db: D1Database, id: number): Promise<HydratedBook | null> {
  return db.prepare(`SELECT ${BOOK_COLUMNS} FROM books WHERE id = ?`).bind(id).first<HydratedBook>();
}

/** Parses the approved threshold from configuration; falls back to 0.5 for invalid values. */
export function minScoreFrom(value: unknown): number {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : NaN;
  return Number.isFinite(n) && n >= -1 && n <= 1 ? n : 0.5;
}

export async function retrieveBooks(db: D1Database, ai: AiPort, vectors: VectorPort, query: string, minScore: number): Promise<RankedBook[]> {
  const [vector] = await ai.embed([query]);
  const matches = await vectors.query(vector, TOP_K);
  const books: RankedBook[] = [];
  const seen = new Set<number>();
  for (const match of matches) {
    if (!(match.score >= minScore)) continue;             // below threshold (or NaN)
    if (!/^[1-9]\d*$/.test(match.id)) continue;            // not a book ID
    const id = Number(match.id);
    if (!Number.isSafeInteger(id) || seen.has(id)) continue;
    const book = await getBookById(db, id);
    if (!book) continue;                                   // stale vector: book no longer in D1
    seen.add(id);
    books.push({...book, score: match.score});             // Vectorize order is preserved
  }
  return books;
}
