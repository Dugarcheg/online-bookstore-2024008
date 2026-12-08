import {useCallback, useEffect, useState} from 'react';
import {getBook} from '../api';
import {formatPrice} from '../format';
import type {Book} from '../types';
import {PurchaseForm} from './PurchaseForm';
import {StatusMessage} from './StatusMessage';

type Props = {id: number; onClose: () => void; locked?: boolean;
  onInventoryChanged?: () => void; onPendingChange?: (pending: boolean) => void};

// Synthetic demo customer from sql/seed.sql (specs/002-purchase FR-ORDER-10).
export const DEMO_CUSTOMER_ID = 1;

export function BookDetail({id, onClose, locked = false, onInventoryChanged, onPendingChange}: Props) {
  const [book, setBook] = useState<Book | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError(''); setBook(null);
    getBook(id, controller.signal)
      .then(data => { if (!controller.signal.aborted) setBook(data); })
      .catch((e: unknown) => { if (!controller.signal.aborted) setError(e instanceof Error && e.message ? e.message : 'Detail request failed.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [id]);

  // specs/002-purchase FR-UI-06: re-read this book from D1 after a purchase; the form (and its receipt) stays mounted.
  const refresh = useCallback(async () => {
    onInventoryChanged?.();
    setBook(await getBook(id));
  }, [id, onInventoryChanged]);

  return <section className="book-detail" aria-label="Book details">
    <button onClick={onClose} disabled={locked}>Close details</button>
    {loading && <StatusMessage>Loading details...</StatusMessage>}
    {error && <StatusMessage error>{error}</StatusMessage>}
    {!loading && book && <>
      <h2>{book.title}</h2>
      <p>Author: {book.author}</p>
      {book.description && <p>{book.description}</p>}
      <p>Price: {formatPrice(book.priceCents)}</p>
      <p>Stock: {book.stock}</p>
      {book.isbn && <p>ISBN: {book.isbn}</p>}
      <PurchaseForm key={book.id} book={book} customerId={DEMO_CUSTOMER_ID} onPurchased={refresh}
        onPendingChange={pending => onPendingChange?.(pending)} />
    </>}
  </section>;
}
