// Session 4 (Lab 4, Step 2-7 and lecture 3.3): API regression table over HTTP against the isolated local
// read-only Worker started by scripts/test-integration.mjs (fresh local D1, migrations + seed, never remote).
// The test Worker has no AI or Vectorize binding, so /api/books/semantic must answer 503 DEPENDENCY_UNAVAILABLE:
// that proves the route is not parsed as GET /api/books/:id (which would give 400 or 404).
import {describe, expect, it} from 'vitest';

const base = process.env.TEST_BASE_URL;
if (!base) throw new Error('Run npm run test:integration (isolated local Worker).');

type ApiErrorBody = {error: {code: string; message: string}};
const get = (path: string, init?: RequestInit) => fetch(`${base}${path}`, init);
const ids = async (r: Response) => ((await r.json()) as {id: number}[]).map(b => b.id);
const errorCode = async (r: Response) => ((await r.json()) as ApiErrorBody).error.code;

describe('Session 4 API regression (read-only local Worker)', () => {
  it('GET /api/health is 200', async () => expect((await get('/api/health')).status).toBe(200));

  it('GET /api/books returns the D1 catalog (17 seed books)', async () => {
    const r = await get('/api/books');
    expect(r.status).toBe(200);
    expect((await ids(r)).length).toBe(17);
  });

  it('GET /api/books/1 is 200 with D1 price and stock; /api/books/999999 is 404 BOOK_NOT_FOUND', async () => {
    const r = await get('/api/books/1');
    expect(r.status).toBe(200);
    expect(await r.json()).toMatchObject({id: 1, title: 'Database Basics', price_cents: 3500});
    const missing = await get('/api/books/999999');
    expect(missing.status).toBe(404);
    expect(await errorCode(missing)).toBe('BOOK_NOT_FOUND');
  });

  it('GET /api/books/abc is 400 INVALID_INPUT', async () => {
    const r = await get('/api/books/abc');
    expect(r.status).toBe(400);
    expect(await errorCode(r)).toBe('INVALID_INPUT');
  });

  it('route order: /api/books/search and /api/books/semantic are not treated as a book ID', async () => {
    expect((await get('/api/books/search?q=database')).status).toBe(200);
    const semantic = await get('/api/books/semantic?q=database');
    expect(semantic.status).toBe(503);
    expect(await errorCode(semantic)).toBe('DEPENDENCY_UNAVAILABLE');
  });

  it('search: empty q is 400, no match is an empty list, padded query equals the trimmed query', async () => {
    const empty = await get('/api/books/search?q=');
    expect(empty.status).toBe(400);
    expect(await errorCode(empty)).toBe('INVALID_INPUT');
    const none = await get('/api/books/search?q=zzznomatch');
    expect(none.status).toBe(200);
    expect(await ids(none)).toEqual([]);
    const plain = await ids(await get('/api/books/search?q=database'));
    const padded = await ids(await get('/api/books/search?q=%20database%20'));
    expect(plain.length).toBeGreaterThan(0);
    expect(padded).toEqual(plain);
  });

  it('search is case-insensitive in both modes (spec convergence example 12.1)', async () => {
    for (const mode of ['like', 'fts']) {
      const lower = await ids(await get(`/api/books/search?q=database&mode=${mode}`));
      const upper = await ids(await get(`/api/books/search?q=DATABASE&mode=${mode}`));
      expect(lower.length).toBeGreaterThan(0);
      expect(upper).toEqual(lower);
    }
  });

  it('unknown API route is 404 with the error envelope', async () => {
    const r = await get('/api/unknown');
    expect(r.status).toBe(404);
    expect(await errorCode(r)).toBe('NOT_FOUND');
  });

  it('unknown course is 404 COURSE_NOT_FOUND', async () => {
    const r = await get('/api/courses/99999/books');
    expect(r.status).toBe(404);
    expect(await errorCode(r)).toBe('COURSE_NOT_FOUND');
  });

  it('order status: a wrong key and a missing order give the same 404 body', async () => {
    const wrong = await get('/api/orders/1/status', {headers: {'X-Request-Key': 'incorrect-key'}});
    const missing = await get('/api/orders/999999/status', {headers: {'X-Request-Key': 'incorrect-key'}});
    expect(wrong.status).toBe(404);
    expect(missing.status).toBe(404);
    expect(await wrong.text()).toBe(await missing.text());
  });

  it('read-only Worker: POST /api/orders is 403 WRITES_DISABLED', async () => {
    const r = await get('/api/orders', {method: 'POST', headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({customerId: 1, bookId: 1, qty: 1, requestKey: 'lab4-regression-guard'})});
    expect(r.status).toBe(403);
    expect(await errorCode(r)).toBe('WRITES_DISABLED');
  });
});
