import {useEffect, useRef, useState, type FormEvent} from 'react';
import {semanticSearch} from '../api';
import {formatPrice} from '../format';
import type {RankedBook} from '../types';

// specs/003-events-recommendation FR-UI-08, AC-SEM-01, AC-UI-06 (task T309).
// An AbortController per request: an older, slower response never overwrites a newer one.
type Props = {onSelectBook: (id: number) => void};

export function SemanticSearch({onSelectBook}: Props) {
  const [query, setQuery] = useState('');
  const [books, setBooks] = useState<RankedBook[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [searched, setSearched] = useState(false);
  const activeRequest = useRef<AbortController | null>(null);

  useEffect(() => () => activeRequest.current?.abort(), []);

  async function handleSearch(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const q = query.trim();
    if (!q) return;
    activeRequest.current?.abort();
    const controller = new AbortController();
    activeRequest.current = controller;
    setLoading(true); setError(''); setBooks([]); setSearched(true);
    try {
      const result = await semanticSearch(q, controller.signal);
      if (!controller.signal.aborted) setBooks(result.books);
    } catch (err) {
      if (!controller.signal.aborted) setError(err instanceof Error && err.message ? err.message : 'Semantic search failed.');
    } finally {
      if (activeRequest.current === controller && !controller.signal.aborted) setLoading(false);
    }
  }

  return <section aria-labelledby="semantic-title">
    <h2 id="semantic-title">Semantic Search</h2>
    <form onSubmit={handleSearch}>
      <label htmlFor="semantic-query">Describe the books you want</label>
      <input id="semantic-query" value={query} onChange={e => setQuery(e.target.value)} maxLength={500}
        placeholder="Books for learning databases" />
      <button type="submit" disabled={!query.trim()}>Search</button>
    </form>
    <div role="status">
      {loading && <p>Searching by meaning...</p>}
      {error && <p className="error">{error}</p>}
      {searched && !loading && !error && books.length === 0 && <p>No relevant books found.</p>}
    </div>
    {books.map(book => <article key={book.id} className="card">
      <h3>{book.title}</h3>
      <p>{book.author}</p>
      <p>Price: {formatPrice(book.priceCents)}</p>
      <p>Stock: {book.stock}</p>
      <p>Similarity: {book.score.toFixed(3)}</p>
      <button type="button" onClick={() => onSelectBook(book.id)}>View Details</button>
    </article>)}
  </section>;
}
