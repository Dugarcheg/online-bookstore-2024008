import {useEffect, useState} from 'react';
import {getBook} from '../api';
import {formatPrice} from '../format';
import type {Book} from '../types';
import {StatusMessage} from './StatusMessage';
export function BookDetail({id, onClose}: {id: number; onClose: () => void}) {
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
  return <section className="book-detail" aria-label="Book details">
    <button onClick={onClose}>Close details</button>
    {loading && <StatusMessage>Loading details...</StatusMessage>}
    {error && <StatusMessage error>{error}</StatusMessage>}
    {!loading && book && <>
      <h2>{book.title}</h2>
      <p>Author: {book.author}</p>
      {book.description && <p>{book.description}</p>}
      <p>Price: {formatPrice(book.priceCents)}</p>
      <p>Stock: {book.stock}</p>
      {book.isbn && <p>ISBN: {book.isbn}</p>}
    </>}
  </section>;
}
