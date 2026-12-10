// specs/003-events-recommendation: AC-SEM-01, AC-SEM-02 (SEM-T01, T03, T04, T05). Task T314.
import {describe, expect, it} from 'vitest';
import {minScoreFrom, retrieveBooks} from '../../src/services/retrieval';
import {fakeAi, fakeBooksDb, fakeVectors} from '../fixtures/fake-ai';

const book = (id: number, priceCents = 3000, stock = 5) =>
  ({id, title: `Book ${id}`, author: 'Fixture', description: null, priceCents, stock});

describe('retrieveBooks (D1 hydration)', () => {
  it('SEM-T01/T03: keeps Vectorize ranking, drops missing (999) and invalid IDs', async () => {
    const {db} = fakeBooksDb([book(1), book(2)]);
    const {ai} = fakeAi();
    const {vectors} = fakeVectors([{id: '2', score: 0.91}, {id: '999', score: 0.88}, {id: '1', score: 0.85}, {id: 'invalid', score: 0.8},
      {id: '01', score: 0.79}, {id: '-1', score: 0.78}]);
    const result = await retrieveBooks(db, ai, vectors, 'learn databases', 0.5);
    expect(result.map(b => b.id)).toEqual([2, 1]);
    expect(result.map(b => b.score)).toEqual([0.91, 0.85]);
  });

  it('SEM-T05: excludes results below the threshold', async () => {
    const {db} = fakeBooksDb([book(1), book(2)]);
    const {vectors} = fakeVectors([{id: '1', score: 0.7}, {id: '2', score: 0.49}]);
    expect((await retrieveBooks(db, fakeAi().ai, vectors, 'q', 0.5)).map(b => b.id)).toEqual([1]);
  });

  it('SEM-T04: price and stock come from D1, not from the vector index', async () => {
    const {db, books} = fakeBooksDb([book(1, 3500, 4)]);
    books.get(1)!.priceCents = 2500;
    books.get(1)!.stock = 0;
    const {vectors} = fakeVectors([{id: '1', score: 0.9}]);
    const [b] = await retrieveBooks(db, fakeAi().ai, vectors, 'q', 0.5);
    expect(b).toMatchObject({id: 1, priceCents: 2500, stock: 0});
  });

  it('duplicate vector IDs produce one result', async () => {
    const {db} = fakeBooksDb([book(1)]);
    const {vectors} = fakeVectors([{id: '1', score: 0.9}, {id: '1', score: 0.8}]);
    expect((await retrieveBooks(db, fakeAi().ai, vectors, 'q', 0.5)).length).toBe(1);
  });

  it('threshold configuration: valid numbers are used, anything else falls back to 0.5', () => {
    expect(minScoreFrom('0.62')).toBe(0.62);
    for (const v of [undefined, '', 'abc', '2', '-3']) expect(minScoreFrom(v)).toBe(0.5);
  });
});
