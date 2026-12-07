/**
 * Online Bookstore Worker.
 * Catalog and search API: specs/001-catalog-search (tasks T017, T021, T031).
 */
import { getBook, listBooks, search } from './routes/books';
import { listCategories } from './routes/categories';
import { notFound, serverError } from './utils/responses';

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const path = url.pathname;

    if (request.method !== 'GET') {
      return notFound('Not Found');
    }

    try {
      if (path === '/api/health') {
        return Response.json({ status: 'ok', service: 'online-bookstore', phase: 'starter' });
      }
      if (path === '/') {
        return new Response('Online Bookstore is running. Check GET /api/health.\n', {
          headers: { 'content-type': 'text/plain; charset=utf-8' },
        });
      }
      if (path === '/api/books') {
        return await listBooks(env);
      }
      // Must be matched before /api/books/:id.
      if (path === '/api/books/search') {
        return await search(env, url);
      }
      const match = path.match(/^\/api\/books\/([^/]+)$/);
      if (match) {
        return await getBook(env, match[1]);
      }
      if (path === '/api/categories') {
        return await listCategories(env);
      }
      return notFound('Not Found');
    } catch (err) {
      console.error('Unhandled error', err instanceof Error ? err.name : 'unknown');
      return serverError();
    }
  },
};
