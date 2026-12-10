// specs/003-events-recommendation: AC-SEC-01 (RAG-T09), SEM-T02, SEM-T06, RAG-T07, FR-SEM-02. Task T314.
import {describe, expect, it} from 'vitest';
import {reindexRoute} from '../../src/routes/dev';
import {recommendationRoute} from '../../src/routes/recommend';
import {semanticSearch} from '../../src/routes/semantic';
import {fakeAi, fakeBooksDb, fakeVectors} from '../fixtures/fake-ai';

function env(limitOk = true, extra: Record<string, unknown> = {}) {
  const limiter = {calls: 0, async limit() { limiter.calls++; return {success: limitOk}; }};
  const {db} = fakeBooksDb([{id: 1, title: 'SQL', author: 'A', description: null, priceCents: 2900, stock: 3}]);
  return {limiter, env: {DB: db, AI_LIMITER: limiter, SEMANTIC_MIN_SCORE: '0.5', WRITES_ENABLED: 'false', DEV_ROUTES: 'false', ...extra} as unknown as Env};
}
const get = (q: string) => new Request(`http://local/api/books/semantic?q=${encodeURIComponent(q)}`);
const post = (body: unknown) => new Request('http://local/api/recommendations', {method: 'POST', body: JSON.stringify(body), headers: {'CF-Connecting-IP': '203.0.113.7'}});

describe('AI routes', () => {
  it('SEM-T02: empty or too long query -> 400 without AI or limiter', async () => {
    const {env: e, limiter} = env();
    const {ai, calls} = fakeAi();
    for (const q of ['', '   ', 'x'.repeat(501)]) {
      const r = await semanticSearch(get(q), e, {ai, vectors: fakeVectors([]).vectors});
      expect(r.status).toBe(400);
      expect((await r.json() as {error: {code: string}}).error.code).toBe('INVALID_INPUT');
    }
    expect(calls.embed + limiter.calls).toBe(0);
  });

  it('AC-SEC-01: rate limited -> 429 and Workers AI is not called (semantic and RAG)', async () => {
    const {env: e} = env(false);
    const {ai, calls} = fakeAi('[]');
    const s = await semanticSearch(get('learn sql'), e, {ai, vectors: fakeVectors([]).vectors});
    const r = await recommendationRoute(post({question: 'learn sql'}), e, {ai, vectors: fakeVectors([]).vectors});
    for (const res of [s, r]) {
      expect(res.status).toBe(429);
      expect(await res.json()).toEqual({error: {code: 'RATE_LIMITED', message: 'Too many AI requests. Please try again later.'}});
    }
    expect(calls.embed + calls.generate).toBe(0);
  });

  it('SEM-T06 / RAG-T07: AI or Vectorize failure -> 503 DEPENDENCY_UNAVAILABLE', async () => {
    const {env: e} = env();
    const s = await semanticSearch(get('learn sql'), e, {ai: fakeAi('[]', {failEmbed: true}).ai, vectors: fakeVectors([]).vectors});
    const v = await semanticSearch(get('learn sql'), e, {ai: fakeAi().ai, vectors: fakeVectors([], {fail: true}).vectors});
    const r = await recommendationRoute(post({question: 'learn sql'}), e, {ai: fakeAi('[]', {failEmbed: true}).ai, vectors: fakeVectors([]).vectors});
    for (const res of [s, v, r]) {
      expect(res.status).toBe(503);
      expect((await res.json() as {error: {code: string}}).error.code).toBe('DEPENDENCY_UNAVAILABLE');
    }
  });

  it('semantic success returns {books} with D1 values and score', async () => {
    const {env: e} = env();
    const r = await semanticSearch(get('learn sql'), e, {ai: fakeAi().ai, vectors: fakeVectors([{id: '1', score: 0.8}]).vectors});
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({books: [{id: 1, title: 'SQL', author: 'A', description: null, priceCents: 2900, stock: 3, score: 0.8}]});
  });

  it('recommendation: invalid body -> 400', async () => {
    const {env: e} = env();
    for (const body of [null, {}, {question: 1}, {question: ''}, {question: 'x'.repeat(501)}]) {
      expect((await recommendationRoute(post(body), e, {ai: fakeAi().ai, vectors: fakeVectors([]).vectors})).status).toBe(400);
    }
  });

  it('missing limiter binding fails closed with 503', async () => {
    const {env: e} = env(true, {AI_LIMITER: undefined});
    const {ai, calls} = fakeAi();
    expect((await semanticSearch(get('q'), e, {ai, vectors: fakeVectors([]).vectors})).status).toBe(503);
    expect(calls.embed).toBe(0);
  });

  it('FR-SEM-02: reindex is hidden unless DEV_ROUTES and WRITES_ENABLED are "true"', async () => {
    const {ai, calls} = fakeAi();
    for (const extra of [{}, {DEV_ROUTES: 'true'}, {WRITES_ENABLED: 'true'}]) {
      expect((await reindexRoute(env(true, extra).env, {ai, vectors: fakeVectors([]).vectors})).status).toBe(404);
    }
    expect(calls.embed).toBe(0);
  });
});
