// specs/002-purchase AC-UI-04, AC-UI-05, FR-UI-04 (tasks T008, T010). fetch is mocked here;
// the real Worker + D1 path is covered by tests/integration and the browser check.
import {act, fireEvent, render, screen} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {PurchaseForm} from '../../client/components/PurchaseForm';
import type {Book} from '../../client/types';

const book: Book = {id: 1, title: 'Database Basics', author: 'Anna Lee', priceCents: 3000, stock: 5, categoryId: 1};
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), {status});
const receipt = {orderId: 101, bookId: 1, qty: 2, unitPriceCents: 3000, totalCents: 6000};
const sentBodies = (m: ReturnType<typeof vi.fn>) => m.mock.calls.map(c => JSON.parse(String((c[1] as RequestInit).body)));

function setup(fetchImpl: (...args: unknown[]) => Promise<Response>, b: Book = book) {
  const fetchMock = vi.fn(fetchImpl);
  vi.stubGlobal('fetch', fetchMock);
  const onPurchased = vi.fn(() => Promise.resolve());
  const onPendingChange = vi.fn();
  render(<PurchaseForm book={b} customerId={1} onPurchased={onPurchased} onPendingChange={onPendingChange} />);
  return {fetchMock, onPurchased, onPendingChange};
}
const qtyInput = () => screen.getByLabelText('Quantity');
afterEach(() => vi.unstubAllGlobals());

describe('PurchaseForm', () => {
  it('quantity input updates the estimated total', () => {
    setup(() => Promise.resolve(json(201, receipt)));
    expect(screen.getByText('Estimated Total: $30.00')).toBeInTheDocument();
    fireEvent.change(qtyInput(), {target: {value: '3'}});
    expect(screen.getByText('Estimated Total: $90.00')).toBeInTheDocument();
    fireEvent.change(qtyInput(), {target: {value: '6'}});
    expect(screen.getByRole('button', {name: 'Buy Now'})).toBeDisabled(); // more than stock 5
  });

  it('AC-UI-04: disables the button while processing, then shows the receipt and refreshes inventory', async () => {
    let resolve!: (r: Response) => void;
    const {fetchMock, onPurchased} = setup(() => new Promise<Response>(r => { resolve = r; }));
    fireEvent.change(qtyInput(), {target: {value: '2'}});
    fireEvent.click(screen.getByRole('button', {name: 'Buy Now'}));
    expect(screen.getByRole('button', {name: 'Processing...'})).toBeDisabled();
    expect(qtyInput()).toBeDisabled();
    await act(async () => resolve(json(201, receipt)));
    expect(await screen.findByRole('region', {name: 'Order receipt'})).toHaveTextContent('Total: $60.00');
    expect(onPurchased).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledWith('/api/orders', expect.objectContaining({method: 'POST'}));
    const [body] = sentBodies(fetchMock);
    expect(body).toEqual({customerId: 1, bookId: 1, qty: 2, requestKey: expect.any(String)});
    expect(body).not.toHaveProperty('priceCents');
  });

  it('AC-UI-05: sold out shows a stock error and refreshes inventory', async () => {
    const {onPurchased, onPendingChange} = setup(() => Promise.resolve(json(409, {error: {code: 'INSUFFICIENT_STOCK', message: 'Only 0 copies available.'}})));
    fireEvent.click(screen.getByRole('button', {name: 'Buy Now'}));
    expect(await screen.findByRole('alert')).toHaveTextContent('Not enough books in stock.');
    expect(onPurchased).toHaveBeenCalledTimes(1);
    expect(onPendingChange).toHaveBeenLastCalledWith(false);
    expect(screen.getByRole('button', {name: 'Buy Now'})).toBeEnabled();
  });

  it('AC-UI-05: network failure keeps the request and retry reuses the same key and payload', async () => {
    const replies = [() => Promise.reject(new TypeError('Failed to fetch')),
      () => Promise.resolve(json(500, {error: {code: 'INTERNAL_ERROR', message: 'Purchase could not be completed.'}})),
      () => Promise.resolve(json(200, receipt))];
    const {fetchMock, onPendingChange} = setup(() => replies[fetchMock.mock.calls.length - 1]());
    fireEvent.change(qtyInput(), {target: {value: '2'}});
    fireEvent.click(screen.getByRole('button', {name: 'Buy Now'}));
    expect(await screen.findByRole('alert')).toHaveTextContent('Purchase result is uncertain. Retry the same request.');
    expect(onPendingChange).toHaveBeenLastCalledWith(true);
    expect(qtyInput()).toBeDisabled();
    fireEvent.click(screen.getByRole('button', {name: 'Retry Same Purchase'}));
    expect(await screen.findByRole('alert')).toHaveTextContent('uncertain');
    fireEvent.click(await screen.findByRole('button', {name: 'Retry Same Purchase'}));
    expect(await screen.findByRole('region', {name: 'Order receipt'})).toHaveTextContent('Order ID: 101');
    const bodies = sentBodies(fetchMock);
    expect(bodies).toHaveLength(3);
    expect(bodies[1]).toEqual(bodies[0]);
    expect(bodies[2]).toEqual(bodies[0]);
    expect(onPendingChange).toHaveBeenLastCalledWith(false);
  });

  it('AC-UI-05: a key conflict shows a distinct message and the next purchase uses a new key', async () => {
    const replies = [() => Promise.reject(new TypeError('Failed to fetch')),
      () => Promise.resolve(json(409, {error: {code: 'IDEMPOTENCY_CONFLICT', message: 'Request key belongs to another purchase.'}})),
      () => Promise.resolve(json(201, receipt))];
    const {fetchMock} = setup(() => replies[fetchMock.mock.calls.length - 1]());
    fireEvent.click(screen.getByRole('button', {name: 'Buy Now'}));
    fireEvent.click(await screen.findByRole('button', {name: 'Retry Same Purchase'}));
    expect(await screen.findByRole('alert')).toHaveTextContent('The request key belongs to a different purchase. Start a new purchase.');
    fireEvent.click(screen.getByRole('button', {name: 'Buy Now'}));
    await screen.findByRole('region', {name: 'Order receipt'});
    const bodies = sentBodies(fetchMock);
    expect(bodies[1].requestKey).toBe(bodies[0].requestKey);
    expect(bodies[2].requestKey).not.toBe(bodies[0].requestKey);
  });

  it('AC-UI-05: write guard error explains that purchases are disabled', async () => {
    setup(() => Promise.resolve(json(403, {error: {code: 'WRITES_DISABLED', message: 'Purchases and other writes are disabled.'}})));
    fireEvent.click(screen.getByRole('button', {name: 'Buy Now'}));
    expect(await screen.findByRole('alert')).toHaveTextContent('Purchases and other writes are disabled.');
    expect(screen.getByRole('button', {name: 'Buy Now'})).toBeEnabled();
  });

  it('a sold-out book cannot be bought', () => {
    setup(() => Promise.resolve(json(201, receipt)), {...book, stock: 0});
    expect(screen.getByRole('button', {name: 'Buy Now'})).toBeDisabled();
  });
});
