// Book catalog and search handlers (tasks T015, T020, T030).
import { searchBooks, selectAllBooks, selectBookById } from '../db/queries';
import { badRequest, notFound, ok } from '../utils/responses';

export async function listBooks(env: Env): Promise<Response> {
  return ok(await selectAllBooks(env.DB));
}

export async function getBook(env: Env, rawId: string): Promise<Response> {
  if (!/^[1-9][0-9]*$/.test(rawId) || !Number.isSafeInteger(Number(rawId))) {
    return badRequest('Book id must be a positive integer', 'invalid_id');
  }
  const book = await selectBookById(env.DB, Number(rawId));
  return book ? ok(book) : notFound('Book not found');
}

// FR-SEARCH-06 / CHG-001: trim leading and trailing whitespace first.
// AC-SEARCH-05 / FR-007: a missing q, or a q that is empty after trimming, is rejected.
export async function search(env: Env, url: URL): Promise<Response> {
  const q = (url.searchParams.get('q') ?? '').trim();
  if (q === '') {
    return badRequest('Query parameter q is required', 'empty_query');
  }
  return ok(await searchBooks(env.DB, q));
}
