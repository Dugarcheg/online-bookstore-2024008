import {useEffect, useRef, useState, type FormEvent} from 'react';
import {ApiError, getRecommendations} from '../api';
import {formatPrice} from '../format';
import type {RecommendationResult} from '../types';

// specs/003-events-recommendation FR-UI-08, AC-RAG-02, AC-UI-07 (task T311).
// Cards show D1 values returned by the Worker; free-form AI text is not displayed in this version (FR-RAG-02).
type Props = {onSelectBook: (id: number) => void};

function errorText(err: unknown): string {
  if (err instanceof ApiError && err.code === 'RATE_LIMITED') return 'Too many AI requests. Please try again later.';
  if (err instanceof ApiError && err.code === 'DEPENDENCY_UNAVAILABLE') return 'AI recommendation service is unavailable.';
  return err instanceof Error && err.message ? err.message : 'AI service unavailable.';
}

export function RecommendationPanel({onSelectBook}: Props) {
  const [question, setQuestion] = useState('');
  const [result, setResult] = useState<RecommendationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const activeRequest = useRef<AbortController | null>(null);

  useEffect(() => () => activeRequest.current?.abort(), []);

  async function askAI(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const q = question.trim();
    if (!q) return;
    activeRequest.current?.abort();
    const controller = new AbortController();
    activeRequest.current = controller;
    setLoading(true); setError(''); setResult(null);
    try {
      const response = await getRecommendations(q, controller.signal);
      if (!controller.signal.aborted) setResult(response);
    } catch (err) {
      if (!controller.signal.aborted) setError(errorText(err));
    } finally {
      if (activeRequest.current === controller && !controller.signal.aborted) setLoading(false);
    }
  }

  return <section aria-labelledby="ai-title">
    <h2 id="ai-title">AI Book Recommendation</h2>
    <form onSubmit={askAI}>
      <label htmlFor="ai-question">Ask a question about books</label>
      <textarea id="ai-question" value={question} maxLength={500} onChange={e => setQuestion(e.target.value)}
        placeholder="What should I read to learn SQL?" />
      <button type="submit" disabled={!question.trim()}>Ask AI</button>
    </form>
    <div role="status">
      {loading && <p>Searching verified books...</p>}
      {error && <p className="error">{error}</p>}
      {result && <p>{result.answer}</p>}
    </div>
    {result?.books.map(book => <article key={book.id} className="card">
      <h3>{book.title}</h3>
      <p>{book.author}</p>
      <p>Price: {formatPrice(book.priceCents)}</p>
      <p>Stock: {book.stock}</p>
      {book.stock === 0 && <p>Out of stock</p>}
      <p className="note">Book details, price and stock verified from D1.</p>
      <button type="button" onClick={() => onSelectBook(book.id)}>View Book</button>
    </article>)}
  </section>;
}
