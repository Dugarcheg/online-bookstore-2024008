import type {Book} from '../types';
import {formatPrice} from '../format';
export function BookCard({book, onSelect}: {book: Book; onSelect: (id: number) => void}) {
  return <article className="book-card" data-book-id={book.id}>
    <h3>{book.title}</h3>
    <p>Author: {book.author}</p>
    <p className="price">{formatPrice(book.priceCents)}</p>
    {book.stock > 0 ? <p>In stock: {book.stock}</p> : <p className="sold-out">Sold out</p>}
    <button onClick={() => onSelect(book.id)} aria-label={`View details: ${book.title}`}>View details</button>
  </article>;
}
