// specs/003-events-recommendation: AC-EVT-05 (request-key-scoped order status). Task T314.
// Real local Worker (WRITES_ENABLED=true) and real local D1. The test Worker has no Queue binding,
// so the event stays pending until the test marks it processed with SQL (standing in for the consumer).
import {describe, expect, it} from 'vitest';
import {createFreshLocalFixture, d1, newPurchase, postOrder, writeBase} from '../fixtures/purchase-fixtures';

const status = (orderId: number | string, key?: string) =>
  fetch(`${writeBase}/api/orders/${orderId}/status`, {headers: key === undefined ? {} : {'X-Request-Key': key}});

describe('Order status', () => {
  it('AC-EVT-05: matching key -> pending, then processed; no-store', async () => {
    const f = await createFreshLocalFixture({stock: 3});
    const input = newPurchase(f, 1);
    const r = await postOrder(input);
    expect(r.status).toBe(201);
    const {orderId} = await r.json() as {orderId: number};
    const pending = await status(orderId, input.requestKey);
    expect(pending.status).toBe(200);
    expect(pending.headers.get('Cache-Control')).toBe('no-store');
    expect(await pending.json()).toEqual({status: 'pending'});
    await d1(`UPDATE order_events SET processed_at = CURRENT_TIMESTAMP WHERE order_id = ${orderId} AND event_type = 'order.created'`);
    expect(await (await status(orderId, input.requestKey)).json()).toEqual({status: 'processed'});
  });

  it('AC-EVT-05: missing key, wrong key and unknown order give the same 404 body', async () => {
    const f = await createFreshLocalFixture({stock: 3});
    const input = newPurchase(f, 1);
    const {orderId} = await (await postOrder(input)).json() as {orderId: number};
    const expected = {error: {code: 'ORDER_NOT_FOUND', message: 'Order not found.'}};
    for (const r of [await status(orderId), await status(orderId, 'wrong-key'), await status(orderId, ''),
      await status(99_999_999, input.requestKey), await status('abc', input.requestKey)]) {
      expect(r.status).toBe(404);
      const body = await r.json();
      expect(body).toEqual(expected);
      expect(JSON.stringify(body)).not.toContain(input.requestKey);
    }
  });
});
