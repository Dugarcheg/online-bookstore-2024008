// specs/002-purchase: AC-ORDER-04 (TC-09..TC-11). Task T010.
import {describe, expect, it} from 'vitest';
import {assertDatabaseState, createFreshLocalFixture, errorBody, newPurchase, postOrder} from '../fixtures/purchase-fixtures';

describe('Idempotent purchase (UNIQUE request_key)', () => {
  it('TC-09: same key and payload -> 201 then 200 with the same receipt, stock decreases once', async () => {
    const f = await createFreshLocalFixture({stock: 5});
    const input = newPurchase(f, 1);
    const first = await postOrder(input);
    const second = await postOrder(input);
    expect(first.status).toBe(201);
    expect(second.status).toBe(200);
    expect(await second.json()).toEqual(await first.json());
    await assertDatabaseState(f.bookId, [input.requestKey], {stock: 4, orders: 1, items: 1, events: 1});
  });

  it.each([
    ['TC-10 different quantity', {qty: 2}],
    ['TC-11 different customer', {customer: 'B'}],
    ['TC-11 different book', {book: true}],
  ])('%s -> 409 IDEMPOTENCY_CONFLICT, no second order', async (_name, change) => {
    const f = await createFreshLocalFixture({stock: 5});
    const other = await createFreshLocalFixture({stock: 5});
    const input = newPurchase(f, 1);
    expect((await postOrder(input)).status).toBe(201);
    const changed = {...input,
      ...('qty' in change ? {qty: change.qty} : {}),
      ...('customer' in change ? {customerId: f.customerB} : {}),
      ...('book' in change ? {bookId: other.bookId} : {})};
    const r = await postOrder(changed);
    expect(r.status).toBe(409);
    expect((await errorBody(r)).error.code).toBe('IDEMPOTENCY_CONFLICT');
    await assertDatabaseState(f.bookId, [input.requestKey], {stock: 4, orders: 1, items: 1, events: 1});
    await assertDatabaseState(other.bookId, [], {stock: 5, orders: 0, items: 0, events: 0});
  });

  it('simultaneous retries with the same key create exactly one order', async () => {
    const f = await createFreshLocalFixture({stock: 5});
    const input = newPurchase(f, 1);
    const results = await Promise.all(Array.from({length: 5}, () => postOrder(input)));
    const statuses = results.map(r => r.status).sort();
    expect(statuses.filter(s => s === 201)).toHaveLength(1);
    expect(statuses.filter(s => s === 200)).toHaveLength(4);
    const bodies = await Promise.all(results.map(r => r.json()));
    for (const b of bodies) expect(b).toEqual(bodies[0]);
    await assertDatabaseState(f.bookId, [input.requestKey], {stock: 4, orders: 1, items: 1, events: 1});
  });
});
