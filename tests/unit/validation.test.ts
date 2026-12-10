// Session 4 (Lab 4, Step 2-2): purchase input validation, specs/002-purchase FR-ORDER-01, AC-ORDER-07.
// The project already validates in parsePurchase (src/routes/orders.ts), so the PDF's isValidQuantity
// cases are run against that existing function instead of a new helper.
import {describe, expect, it} from 'vitest';
import {parsePurchase} from '../../src/routes/orders';

const valid = {customerId: 1, bookId: 1, qty: 1, requestKey: 'lab4-unit-key'};
const withQty = (qty: unknown) => parsePurchase({...valid, qty});

describe('Purchase quantity validation (parsePurchase)', () => {
  it('accepts a positive integer', () => expect(withQty(1)).toEqual(valid));
  it('rejects zero', () => expect(withQty(0)).toBeNull());
  it('rejects a negative quantity', () => expect(withQty(-1)).toBeNull());
  it('rejects a decimal quantity', () => expect(withQty(1.5)).toBeNull());
  it('rejects a string', () => expect(withQty('2')).toBeNull());
  it('rejects an unsafe integer', () => expect(withQty(2 ** 53)).toBeNull());
  it('rejects a missing, padded or too long request key', () => {
    expect(parsePurchase({...valid, requestKey: undefined})).toBeNull();
    expect(parsePurchase({...valid, requestKey: ' k '})).toBeNull();
    expect(parsePurchase({...valid, requestKey: 'x'.repeat(129)})).toBeNull();
  });
  it('rejects a non-object body', () => {
    expect(parsePurchase(null)).toBeNull();
    expect(parsePurchase([valid])).toBeNull();
  });
});
