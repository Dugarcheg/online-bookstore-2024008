// Book catalog and search handlers (tasks T015, T020, T030).
// Errors use the Starter envelope {error: {code, message}} (CHG-002).
import { searchBooks, selectAllBooks, selectBookById } from '../db/queries';
import { apiError } from '../http';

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
export async function search(env: Env, url: URL): Promise<Response> {
  const q = (url.searchParams.get('q') ?? '').trim();
  if (q === '') {
    return apiError(400, 'INVALID_INPUT', 'Query parameter q is required.');
  }
  return Response.json(await searchBooks(env.DB, q));
}
