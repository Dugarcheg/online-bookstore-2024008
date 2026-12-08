// specs/001-catalog-search: tasks T012, T018-T019, T022-T029.
import { describe, expect, it } from 'vitest';

// Runs over HTTP against the isolated local Worker started by scripts/test-integration.mjs (CHG-002).
const base = process.env.TEST_BASE_URL;
if (!base) throw new Error('Run npm run test:integration (isolated local Worker).');

type BookSummary = {
  id: number;
  title: string;
  author: string;
  price_cents: number;
  stock: number;
  category_id: number;
};

async function get(path: string): Promise<Response> {
  return fetch(`${base}${path}`);
}

async function search(q: string): Promise<{ status: number; books: BookSummary[] }> {
  const response = await get(`/api/books/search?q=${encodeURIComponent(q)}`);
  const books = response.status === 200 ? ((await response.json()) as BookSummary[]) : [];
  return { status: response.status, books };
}

function sortedLikeSpec(books: BookSummary[]): BookSummary[] {
  return [...books].sort((a, b) => {
    const byTitle = a.title.toLowerCase().localeCompare(b.title.toLowerCase());
    return byTitle !== 0 ? byTitle : a.id - b.id;
  });
}

describe('US1: list books (T012)', () => {
  it('GET /api/books returns 200 with all seeded books ordered by title, then id', async () => {
    const response = await get('/api/books');
    expect(response.status).toBe(200);
    const books = (await response.json()) as BookSummary[];
    expect(books.length).toBe(17);
    expect(books.map((b) => b.id)).toEqual(sortedLikeSpec(books).map((b) => b.id));
    expect(Object.keys(books[0]).sort()).toEqual(
      ['author', 'category_id', 'id', 'price_cents', 'stock', 'title'],
    );
    expect(Number.isInteger(books[0].price_cents)).toBe(true);
  });
});

describe('US2: book detail (T018, T019)', () => {
  it('GET /api/books/:id returns 200 with full detail', async () => {
    const response = await get('/api/books/1');
    expect(response.status).toBe(200);
    const book = (await response.json()) as Record<string, unknown>;
    expect(book).toMatchObject({ id: 1, title: 'Database Basics', author: 'Anna Lee', price_cents: 3500 });
    for (const key of ['description', 'isbn', 'published_date', 'created_at', 'updated_at']) {
      expect(book).toHaveProperty(key);
    }
  });

  it('GET /api/books/999999 returns 404', async () => {
    const response = await get('/api/books/999999');
    expect(response.status).toBe(404);
    expect(await response.json()).toMatchObject({ error: { code: 'BOOK_NOT_FOUND' } });
  });

  it('GET /api/books/abc returns 400 (id must be a positive integer)', async () => {
    const response = await get('/api/books/abc');
    expect(response.status).toBe(400);
  });
});

describe('US3: search', () => {
  it('AC-SEARCH-01: "database" returns books whose title or author matches', async () => {
    const { status, books } = await search('database');
    expect(status).toBe(200);
    expect(books.length).toBeGreaterThan(0);
    for (const book of books) {
      const text = `${book.title} ${book.author}`.toLowerCase();
      expect(text).toContain('database');
    }
  });

  it('AC-SEARCH-02: "DATABASE" returns the same results as "database"', async () => {
    const lower = await search('database');
    const upper = await search('DATABASE');
    expect(upper.status).toBe(200);
    expect(upper.books).toEqual(lower.books);
  });

  it('AC-SEARCH-03: "unknown-book-xyz" returns []', async () => {
    const { status, books } = await search('unknown-book-xyz');
    expect(status).toBe(200);
    expect(books).toEqual([]);
  });

  it('AC-SEARCH-04: never more than 10 books (seed has 13 matches for "database")', async () => {
    const { books } = await search('database');
    expect(books.length).toBe(10);
  });

  it('AC-SEARCH-05: empty query and missing q return HTTP 400', async () => {
    expect((await get('/api/books/search?q=')).status).toBe(400);
    expect((await get('/api/books/search')).status).toBe(400);
  });

  it('FR-011: results are ordered by title (case-insensitive), then id', async () => {
    const { books } = await search('database');
    expect(books.map((b) => b.id)).toEqual(sortedLikeSpec(books).map((b) => b.id));
  });

  it('FR-012: a book matching both title and author appears once', async () => {
    // Book 12 "Database Recipes" by "The Database Team" matches on both fields.
    const { books } = await search('database');
    expect(books.filter((b) => b.id === 12)).toHaveLength(1);
    expect(new Set(books.map((b) => b.id)).size).toBe(books.length);
  });

  it('AC-SEARCH-06 (CHG-001): "  database  " returns the same results as "database"', async () => {
    const plain = await search('database');
    const padded = await search('  database  ');
    expect(padded.status).toBe(200);
    expect(padded.books.length).toBeGreaterThan(0);
    expect(padded.books).toEqual(plain.books);
  });

  it('CHG-001: whitespace-only query is empty after trimming and returns HTTP 400', async () => {
    expect((await get('/api/books/search?q=%20%20%20')).status).toBe(400);
  });
});
