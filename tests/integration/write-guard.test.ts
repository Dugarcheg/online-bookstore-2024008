// specs/002-purchase: AC-ORDER-08 (TC-14). Task T010.
// Uses the read-only Worker started with the committed default WRITES_ENABLED="false".
import {describe, expect, it} from 'vitest';
import {d1, errorBody, postOrder, readBase} from '../fixtures/purchase-fixtures';

describe('Write guard', () => {
  it('TC-14: WRITES_ENABLED=false -> 403 WRITES_DISABLED and no mutation', async () => {
    const snapshot = `SELECT (SELECT stock FROM books WHERE id = 1) AS stock, (SELECT COUNT(*) FROM orders) AS orders,
      (SELECT COUNT(*) FROM order_items) AS items, (SELECT COUNT(*) FROM order_events) AS events`;
    const [before] = await d1(snapshot, 'read');
    const key = crypto.randomUUID();
    const r = await postOrder({customerId: 1, bookId: 1, qty: 1, requestKey: key}, readBase);
    expect(r.status).toBe(403);
    expect(await errorBody(r)).toEqual({error: {code: 'WRITES_DISABLED', message: 'Purchases and other writes are disabled.'}});
    const [after] = await d1(snapshot, 'read');
    expect(after).toEqual(before);
    const [rows] = await d1(`SELECT COUNT(*) AS n FROM orders WHERE request_key = '${key}'`, 'read');
    expect(rows).toEqual([{n: 0}]);
  });
});
