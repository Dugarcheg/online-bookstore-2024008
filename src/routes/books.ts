// Book catalog and search handlers (tasks T015, T020, T030).
// Errors use the Starter envelope {error: {code, message}} (CHG-002).
import { searchBooks, selectAllBooks, selectBookById } from '../db/queries';
import { apiError } from '../http';
import { searchFts } from '../services/search';

export const MAX_QUERY_LENGTH = 100; // FR-FTS-03, CHG-004: characters, both modes
// D1 rejects LIKE patterns over 50 bytes ("LIKE or GLOB pattern too complex"); the pattern is %q%.
export const MAX_LIKE_QUERY_BYTES = 48; // CHG-004, UTF-8 bytes, mode=like only

export async function listBooks(env: Env): Promise<Response> {
  return Response.json(await selectAllBooks(env.DB));
}

export async function getBook(env: Env, rawId: string): Promise<Response> {
  if (!/^[1-9][0-9]*$/.test(rawId) || !Number.isSafeInteger(Number(rawId))) {
    return apiError(400, 'INVALID_INPUT', 'Book id must be a positive integer.');
  }
  const book = await selectBookById(env.DB, Number(rawId));
  return book ? Response.json(book) : apiError(404, 'BOOK_NOT_FOUND', 'Book not found.');
}

// FR-SEARCH-06 / CHG-001: trim leading and trailing whitespace first.
// AC-SEARCH-05 / FR-007: a missing q, or a q that is empty after trimming, is rejected.
// CHG-004 (specs/002-purchase FR-FTS-02, FR-FTS-03): mode=like (default) | fts; q at most 100 characters.
export async function search(env: Env, url: URL): Promise<Response> {
  const q = (url.searchParams.get('q') ?? '').trim();
  const mode = url.searchParams.get('mode') ?? 'like';
  if (q === '') {
    return apiError(400, 'INVALID_INPUT', 'Query parameter q is required.');
  }
  if (q.length > MAX_QUERY_LENGTH) {
    return apiError(400, 'INVALID_INPUT', `Query parameter q must be at most ${MAX_QUERY_LENGTH} characters.`);
  }
  if (mode === 'fts') return Response.json(await searchFts(env.DB, q));
  if (mode !== 'like') return apiError(400, 'INVALID_INPUT', 'Query parameter mode must be like or fts.');
  if (new TextEncoder().encode(q).length > MAX_LIKE_QUERY_BYTES) {
    return apiError(400, 'INVALID_INPUT', `SQL search supports at most ${MAX_LIKE_QUERY_BYTES} bytes; use full-text search for longer text.`);
  }
  return Response.json(await searchBooks(env.DB, q));
}
