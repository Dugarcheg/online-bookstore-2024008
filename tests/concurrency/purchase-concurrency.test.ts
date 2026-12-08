// specs/002-purchase: AC-ORDER-03, SC-001 (TC-18). Task T011.
// 20 independent trials: each trial has its own new book (stock 1) and two new customers.
import {expect, it} from 'vitest';
import {createFreshLocalFixtures, errorBody, newPurchase, postOrder, readDatabaseState} from '../fixtures/purchase-fixtures';

const TRIALS = 20;

it(`prevents overselling in ${TRIALS} independent trials (stock 1, two buyers)`, async () => {
  const fixtures = await createFreshLocalFixtures(TRIALS, {stock: 1});
  const trials: {bookId: number; keys: string[]}[] = [];
  for (const [i, f] of fixtures.entries()) {
    const a = newPurchase(f, 1, 'A'), b = newPurchase(f, 1, 'B');
    const results = await Promise.all([postOrder(a), postOrder(b)]); // both started before either is awaited
    const statuses = results.map(r => r.status).sort((x, y) => x - y);
    expect(statuses, `trial ${i + 1}`).toEqual([201, 409]);
    const failed = results.find(r => r.status === 409)!;
    expect((await errorBody(failed)).error.code).toBe('INSUFFICIENT_STOCK');
    trials.push({bookId: f.bookId, keys: [a.requestKey, b.requestKey]});
  }
  const states = await readDatabaseState(trials);
  states.forEach((s, i) => {
    expect(s, `trial ${i + 1}`).toEqual({stock: 0, orders: 1, items: 1, events: 1});
    console.log(`Trial ${i + 1}: PASS (statuses 201/409, stock 0, orders 1, items 1, events 1)`);
  });
}, 120_000);
