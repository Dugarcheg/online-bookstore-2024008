// specs/003-events-recommendation: route-level checks against the real local Worker without AI bindings
// (FR-TEST-01: tests never reach remote Workers AI or Vectorize). SEM-T02, SEM-T06, RAG-T07, FR-SEM-04, AC-SEC-01. Task T314.
import {describe, expect, it} from 'vitest';
import {readBase} from '../fixtures/purchase-fixtures';

const semantic = (q: string, ip: string) => fetch(`${readBase}/api/books/semantic?q=${encodeURIComponent(q)}`, {headers: {'CF-Connecting-IP': ip}});
const code = async (r: Response) => (await r.json() as {error: {code: string}}).error.code;

describe('AI routes over HTTP (no AI bindings in the test Worker)', () => {
  it('FR-SEM-04: /api/books/semantic is not treated as a book ID; empty q -> 400', async () => {
    const r = await semantic('', '198.51.100.1');
    expect(r.status).toBe(400);
    expect(await code(r)).toBe('INVALID_INPUT');
  });

  it('SEM-T06 / RAG-T07: AI unavailable -> 503 DEPENDENCY_UNAVAILABLE, also in read-only mode for recommendations', async () => {
    const s = await semantic('books for learning databases', '198.51.100.2');
    expect(s.status).toBe(503);
    expect(await code(s)).toBe('DEPENDENCY_UNAVAILABLE');
    const r = await fetch(`${readBase}/api/recommendations`, {method: 'POST', headers: {'Content-Type': 'application/json', 'CF-Connecting-IP': '198.51.100.2'},
      body: JSON.stringify({question: 'Which book should I read first to learn SQL?'})});
    expect(r.status).toBe(503);
    expect(await code(r)).toBe('DEPENDENCY_UNAVAILABLE');
  });

  it('dev reindex route is hidden in the test Worker (DEV_ROUTES=false)', async () => {
    const r = await fetch(`${readBase}/api/dev/reindex`, {method: 'POST'});
    expect([403, 404]).toContain(r.status);
  });
});
