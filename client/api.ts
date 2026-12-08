import type {Book, Category, Health, Purchase, Receipt, RankedBook} from './types';
export type ErrorCode = 'INVALID_INPUT' | 'WRITES_DISABLED' | 'CUSTOMER_NOT_FOUND' | 'BOOK_NOT_FOUND' |
  'INSUFFICIENT_STOCK' | 'IDEMPOTENCY_CONFLICT' | 'RATE_LIMITED' | 'DEPENDENCY_UNAVAILABLE' |
  'INTERNAL_ERROR' | 'NOT_IMPLEMENTED' | 'NOT_FOUND' | 'METHOD_NOT_ALLOWED' | 'UNKNOWN';
export class ApiError extends Error {
  constructor(public status: number, public code: ErrorCode, message: string) { super(message); this.name = 'ApiError'; }
}
async function json<T>(path: string, init?: RequestInit): Promise<T> {
  const r = await fetch(path, init);
  if (!r.ok) {
    const body = await r.json().catch(() => null) as {error?: {code?: ErrorCode; message?: string}} | null;
    throw new ApiError(r.status, body?.error?.code ?? 'UNKNOWN', body?.error?.message ?? `HTTP ${r.status}`);
  }
  return await r.json() as T;
}

// API rows (snake_case) as returned by src/db/queries.ts.
type BookRow = {id: number; title: string; author: string; price_cents: number; stock: number; category_id: number;
  description?: string | null; isbn?: string | null; published_date?: string | null};
type CategoryRow = {id: number; name: string; description?: string | null};

function isBookRow(v: unknown): v is BookRow {
  const b = v as BookRow;
  return !!b && typeof b.id === 'number' && typeof b.title === 'string' && typeof b.author === 'string' &&
    Number.isInteger(b.price_cents) && Number.isInteger(b.stock);
}
function toBook(row: unknown): Book {
  if (!isBookRow(row)) throw new ApiError(0, 'UNKNOWN', 'Unexpected book data from the API.');
  return {id: row.id, title: row.title, author: row.author, priceCents: row.price_cents, stock: row.stock,
    categoryId: row.category_id, description: row.description, isbn: row.isbn, publishedDate: row.published_date};
}
function toBooks(rows: unknown): Book[] {
  if (!Array.isArray(rows)) throw new ApiError(0, 'UNKNOWN', 'Unexpected book list from the API.');
  return rows.map(toBook);
}

export async function getHealth(signal?: AbortSignal): Promise<Health> {
  const h = await json<Health>('/api/health', {signal});
  if (h?.status !== 'ok' || h.d1 !== 1) throw new Error('Invalid health response');
  return h;
}
export const getCategories = async (signal?: AbortSignal): Promise<Category[]> =>
  (await json<CategoryRow[]>('/api/categories', {signal})).map(c => ({id: c.id, name: c.name, description: c.description}));
export const getBooks = async (signal?: AbortSignal): Promise<Book[]> => toBooks(await json<unknown>('/api/books', {signal}));
export const getBook = async (id: number, signal?: AbortSignal): Promise<Book> => toBook(await json<unknown>(`/api/books/${id}`, {signal}));
// specs/002-purchase FR-UI-07 / CHG-004: mode=fts is sent only for full-text search; SQL search keeps the Session 1 URL.
export type SearchMode = 'like' | 'fts';
export const searchBooks = async (q: string, signal?: AbortSignal, mode: SearchMode = 'like'): Promise<Book[]> =>
  toBooks(await json<unknown>(`/api/books/search?q=${encodeURIComponent(q)}${mode === 'fts' ? '&mode=fts' : ''}`, {signal}));
// specs/002-purchase: POST /api/orders. Non-2xx responses throw ApiError with the error code.
export const purchase = (body: Purchase) => json<Receipt>('/api/orders', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(body)});
// Later labs (not implemented by the Worker yet).
export const getOrderStatus = (id: number, key: string) => json<{status: 'pending' | 'processed'}>(`/api/orders/${id}/status`, {headers: {'X-Request-Key': key}});
export const semanticSearch = (q: string, signal?: AbortSignal) => json<{books: RankedBook[]}>(`/api/books/semantic?q=${encodeURIComponent(q)}`, {signal});
export const recommend = (question: string, signal?: AbortSignal) => json<{answer: string; books: Book[]}>('/api/recommendations', {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify({question}), signal});
