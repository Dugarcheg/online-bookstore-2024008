import {useRef, useState, type FormEvent} from 'react';
import {ApiError, purchase} from '../api';
import {formatPrice} from '../format';
import type {Book, Purchase, Receipt} from '../types';
import {OrderEventStatus} from './OrderEventStatus';
import {OrderReceipt} from './OrderReceipt';

type Props = {book: Book; customerId: number; onPurchased: () => Promise<void>; onPendingChange: (pending: boolean) => void};

const SHOW_SERVER_MESSAGE = ['INVALID_INPUT', 'WRITES_DISABLED', 'BOOK_NOT_FOUND', 'CUSTOMER_NOT_FOUND'];

// specs/002-purchase FR-UI-04, AC-UI-04, AC-UI-05 (task T008).
// One request key per purchase intent; a retry after a network error or 5xx reuses the same key and payload.
export function PurchaseForm({book, customerId, onPurchased, onPendingChange}: Props) {
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  // specs/003-events-recommendation FR-UI-08: the original key of the successful purchase (not a new key).
  const [receiptKey, setReceiptKey] = useState('');
  const [unresolved, setUnresolved] = useState(false);
  const pendingPurchase = useRef<Purchase | null>(null);
  const inFlight = useRef(false);
  const validQty = Number.isSafeInteger(qty) && qty > 0;

  function clearIntent() {
    pendingPurchase.current = null;
    setUnresolved(false);
    onPendingChange(false);
  }

  // FR-UI-06: stock shown after a purchase is re-read from D1 through the Worker.
  async function refreshInventory() {
    try {
      await onPurchased();
    } catch {
      setError(previous => `${previous} Inventory refresh failed. Please refresh.`.trim());
    }
  }

  async function handlePurchase(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (inFlight.current) return;
    if (!pendingPurchase.current && !validQty) {
      setError('Enter a positive integer.');
      return;
    }
    if (!pendingPurchase.current) {
      pendingPurchase.current = {customerId, bookId: book.id, qty, requestKey: crypto.randomUUID()};
      setReceipt(null);
      setUnresolved(true);
      onPendingChange(true);
    }
    const input = pendingPurchase.current;
    inFlight.current = true;
    setBusy(true);
    setError('');
    try {
      const result = await purchase(input);
      setReceipt(result);
      setReceiptKey(input.requestKey);
      clearIntent();
      await refreshInventory();
    } catch (err) {
      if (err instanceof ApiError && err.code === 'INSUFFICIENT_STOCK') {
        setError('Not enough books in stock.');
        clearIntent();
        await refreshInventory();
      } else if (err instanceof ApiError && err.code === 'IDEMPOTENCY_CONFLICT') {
        setError('The request key belongs to a different purchase. Start a new purchase.');
        clearIntent();
      } else if (err instanceof ApiError && SHOW_SERVER_MESSAGE.includes(err.code)) {
        setError(err.message);
        clearIntent();
      } else {
        // Network error or 5xx: the order may already be committed. Keep the exact key and payload.
        setError('Purchase result is uncertain. Retry the same request.');
      }
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  const disabled = busy || (!unresolved && (book.stock === 0 || !validQty || qty > book.stock));
  return <section className="purchase" aria-label="Purchase book">
    <h3>Purchase Book</h3>
    <form onSubmit={handlePurchase}>
      <label htmlFor="quantity">Quantity</label>
      <input id="quantity" type="number" min={1} step={1} value={Number.isNaN(qty) ? '' : qty}
        disabled={busy || unresolved} onChange={e => setQty(Number(e.target.value))} />
      <p>Estimated Total: {validQty ? formatPrice(book.priceCents * qty) : '—'}</p>
      <button type="submit" disabled={disabled}>
        {busy ? 'Processing...' : unresolved ? 'Retry Same Purchase' : 'Buy Now'}
      </button>
      <p role="status">{busy ? 'Processing purchase...' : ''}</p>
      {error && <p role="alert">{error}</p>}
    </form>
    {receipt && <OrderReceipt receipt={receipt} />}
    {receipt && receiptKey && <OrderEventStatus key={receipt.orderId} orderId={receipt.orderId} requestKey={receiptKey} />}
  </section>;
}
