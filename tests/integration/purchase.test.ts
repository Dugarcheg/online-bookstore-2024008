// specs/002-purchase: AC-ORDER-01, 02, 05, 06, 07, 09 (TC-01..08, TC-12, TC-13, TC-15, TC-16). Task T010.
// Real local Worker (WRITES_ENABLED=true) and real local D1; every check reads D1 with SQL.
import {describe, expect, it} from 'vitest';
import {assertDatabaseState, createFreshLocalFixture, d1, errorBody, newPurchase, postOrder} from '../fixtures/purchase-fixtures';

describe('Atomic purchase', () => {
  it('TC-01 / AC-ORDER-01: stock 5, buy 1 -> 201, stock 4, one order and one item', async () => {
    const f = await createFreshLocalFixture({stock: 5, priceCents: 3000});
    const input = newPurchase(f, 1);
    const r = await postOrder(input);
    expect(r.status).toBe(201);
    const receipt = await r.json() as Record<string, number>;
    expect(receipt).toEqual({orderId: expect.any(Number), bookId: f.bookId, qty: 1, unitPriceCents: 3000, totalCents: 3000});
    await assertDatabaseState(f.bookId, [input.requestKey], {stock: 4, orders: 1, items: 1, events: 1});
    const [rows] = await d1(`SELECT o.total_cents, o.status, i.unit_price_cents FROM orders o JOIN order_items i ON i.order_id = o.id WHERE o.id = ${receipt.orderId}`);
    expect(rows).toEqual([{total_cents: 3000, status: 'paid', unit_price_cents: 3000}]);
  });

  it('TC-02 / AC-ORDER-02: stock 0 -> 409 INSUFFICIENT_STOCK, no order', async () => {
    const f = await createFreshLocalFixture({stock: 0});
    const input = newPurchase(f, 1);
    const r = await postOrder(input);
    expect(r.status).toBe(409);
    expect((await errorBody(r)).error.code).toBe('INSUFFICIENT_STOCK');
    await assertDatabaseState(f.bookId, [input.requestKey], {stock: 0, orders: 0, items: 0, events: 0});
  });

  it('TC-03 / AC-ORDER-06: stock 1, buy 2 -> 409, stock stays 1, no partial rows', async () => {
    const f = await createFreshLocalFixture({stock: 1});
    const input = newPurchase(f, 2);
    const r = await postOrder(input);
    expect(r.status).toBe(409);
    expect(await errorBody(r)).toEqual({error: {code: 'INSUFFICIENT_STOCK', message: 'Only 1 copies available.'}});
    await assertDatabaseState(f.bookId, [input.requestKey], {stock: 1, orders: 0, items: 0, events: 0});
  });

  it.each([
    ['TC-04 qty 0', {qty: 0}], ['TC-05 qty -1', {qty: -1}], ['TC-06 qty 1.5', {qty: 1.5}],
    ['qty as string', {qty: '1'}], ['missing qty', {qty: undefined}], ['customerId 0', {customerId: 0}],
    ['bookId string', {bookId: '1'}], ['empty request key', {requestKey: ''}], ['key with spaces', {requestKey: ' k '}],
    ['key of 129 characters', {requestKey: 'k'.repeat(129)}],
  ])('%s / AC-ORDER-07: 400 INVALID_INPUT without mutation', async (_name, patch) => {
    const f = await createFreshLocalFixture({stock: 5});
    const input = {...newPurchase(f, 1), ...patch};
    const r = await postOrder(input);
    expect(r.status).toBe(400);
    expect((await errorBody(r)).error.code).toBe('INVALID_INPUT');
    const key = typeof input.requestKey === 'string' ? input.requestKey : '';
    await assertDatabaseState(f.bookId, [key], {stock: 5, orders: 0, items: 0, events: 0});
  });

  it('AC-ORDER-07: invalid JSON and a JSON array -> 400', async () => {
    const send = (body: string) => fetch(`${process.env.TEST_WRITE_BASE_URL}/api/orders`, {method: 'POST', headers: {'Content-Type': 'application/json'}, body});
    for (const body of ['not json', '[1,2]', 'null']) {
      const r = await send(body);
      expect(r.status).toBe(400);
      expect((await errorBody(r)).error.code).toBe('INVALID_INPUT');
    }
  });

  it('TC-07 / AC-ORDER-07: unknown customer -> 404 CUSTOMER_NOT_FOUND, no mutation', async () => {
    const f = await createFreshLocalFixture({stock: 5});
    const input = {...newPurchase(f, 1), customerId: 999999999};
    const r = await postOrder(input);
    expect(r.status).toBe(404);
    expect((await errorBody(r)).error.code).toBe('CUSTOMER_NOT_FOUND');
    await assertDatabaseState(f.bookId, [input.requestKey], {stock: 5, orders: 0, items: 0, events: 0});
  });

  it('TC-08 / AC-ORDER-07: unknown book -> 404 BOOK_NOT_FOUND, no order', async () => {
    const f = await createFreshLocalFixture({stock: 5});
    const input = {...newPurchase(f, 1), bookId: 999999999};
    const r = await postOrder(input);
    expect(r.status).toBe(404);
    expect((await errorBody(r)).error.code).toBe('BOOK_NOT_FOUND');
    await assertDatabaseState(f.bookId, [input.requestKey], {stock: 5, orders: 0, items: 0, events: 0});
  });

  it('TC-12 / AC-ORDER-05: each successful order has exactly one order.created outbox event', async () => {
    const f = await createFreshLocalFixture({stock: 5});
    const a = newPurchase(f, 2, 'A'), b = newPurchase(f, 1, 'B');
    expect((await postOrder(a)).status).toBe(201);
    expect((await postOrder(b)).status).toBe(201);
    const [rows] = await d1(`SELECT o.request_key AS k, e.event_type, e.published_at IS NULL AS unpublished, e.processed_at IS NULL AS unprocessed, COUNT(e.id) AS n
      FROM orders o LEFT JOIN order_events e ON e.order_id = o.id
      WHERE o.request_key IN ('${a.requestKey}', '${b.requestKey}') GROUP BY o.id ORDER BY o.id`);
    expect(rows).toEqual([
      {k: a.requestKey, event_type: 'order.created', unpublished: 1, unprocessed: 1, n: 1},
      {k: b.requestKey, event_type: 'order.created', unpublished: 1, unprocessed: 1, n: 1},
    ]);
    await assertDatabaseState(f.bookId, [a.requestKey, b.requestKey], {stock: 2, orders: 2, items: 2, events: 2});
  });

  it('TC-13 / AC-ORDER-06: rejected purchases leave no order, item or event rows', async () => {
    const f = await createFreshLocalFixture({stock: 2});
    const keys: string[] = [];
    for (const qty of [3, 5, 100]) {
      const input = newPurchase(f, qty);
      keys.push(input.requestKey);
      expect((await postOrder(input)).status).toBe(409);
    }
    await assertDatabaseState(f.bookId, keys, {stock: 2, orders: 0, items: 0, events: 0});
  });

  it('TC-15 / AC-ORDER-09: every non-2xx response uses the error envelope without internals', async () => {
    const f = await createFreshLocalFixture({stock: 0});
    const input = newPurchase(f, 1);
    const responses = [
      await postOrder(input),
      await postOrder({...input, qty: 0}),
      await postOrder({...input, bookId: 999999999}),
      await fetch(`${process.env.TEST_WRITE_BASE_URL}/api/unknown`),
      await fetch(`${process.env.TEST_WRITE_BASE_URL}/api/orders`, {method: 'PUT'}),
    ];
    for (const r of responses) {
      expect(r.status).toBeGreaterThanOrEqual(400);
      const text = await r.clone().text();
      expect(text).not.toContain(input.requestKey);
      expect(text).not.toMatch(/SQLITE|SELECT|INSERT|stack/i);
      await errorBody(r);
    }
  });

  it('TC-16: receipt keeps the purchase-time price after the catalog price changes', async () => {
    const f = await createFreshLocalFixture({stock: 5, priceCents: 2999});
    const input = newPurchase(f, 3);
    const first = await postOrder(input);
    expect(first.status).toBe(201);
    const receipt = await first.json();
    expect(receipt).toMatchObject({unitPriceCents: 2999, totalCents: 8997});
    await d1(`UPDATE books SET price_cents = 3500 WHERE id = ${f.bookId}`);
    const replay = await postOrder(input);
    expect(replay.status).toBe(200);
    expect(await replay.json()).toEqual(receipt);
    const [rows] = await d1(`SELECT i.unit_price_cents, o.total_cents, b.price_cents FROM orders o
      JOIN order_items i ON i.order_id = o.id JOIN books b ON b.id = i.book_id WHERE o.request_key = '${input.requestKey}'`);
    expect(rows).toEqual([{unit_price_cents: 2999, total_cents: 8997, price_cents: 3500}]);
  });
});
