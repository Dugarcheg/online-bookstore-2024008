import type {Book} from '../types';
import {BookCard} from './BookCard';
// Presentation only: renders exactly the books returned by the API (FR-UI-01).
export function BookCatalog({books, onSelect, disabled = false}: {books: Book[]; onSelect: (id: number) => void; disabled?: boolean}) {
  if (books.length === 0) return <p role="status">No books found.</p>;
  return <div className="book-grid">{books.map(book => <BookCard key={book.id} book={book} onSelect={onSelect} disabled={disabled} />)}</div>;
}
