// Session 4 (Lab 4, Step 2-5): React race conditions and AI error states, specs/003 AC-UI-06, AC-UI-07.
// fetch is mocked (React behaviour only); the Worker + D1 path is covered by tests/integration and the browser report.
import {fireEvent, render, screen} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import {RecommendationPanel} from '../../client/components/RecommendationPanel';
import {SemanticSearch} from '../../client/components/SemanticSearch';

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), {status});
type Pending = {signal?: AbortSignal | null; resolve: (r: Response) => void};
const deferredFetch = () => {
  const pending: Pending[] = [];
  vi.stubGlobal('fetch', vi.fn((_url: string, init?: RequestInit) =>
    new Promise<Response>(resolve => pending.push({signal: init?.signal, resolve}))));
  return pending;
};
const book = (id: number, title: string) => ({id, title, author: 'A', priceCents: 3000, stock: 2, score: 0.8});

describe('SemanticSearch (Session 4)', () => {
  it('cancels the active request when the component unmounts', () => {
    const pending = deferredFetch();
    const {unmount} = render(<SemanticSearch onSelectBook={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Describe the books you want'), {target: {value: 'database'}});
    fireEvent.click(screen.getByRole('button', {name: 'Search'}));
    expect(pending[0].signal?.aborted).toBe(false);
    unmount();
    expect(pending[0].signal?.aborted).toBe(true);
  });

  it('shows the rate limit message on HTTP 429', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => json(429, {error: {code: 'RATE_LIMITED', message: 'Too many AI requests. Please try again later.'}})));
    render(<SemanticSearch onSelectBook={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Describe the books you want'), {target: {value: 'database'}});
    fireEvent.click(screen.getByRole('button', {name: 'Search'}));
    await screen.findByText('Too many AI requests. Please try again later.');
  });
});

describe('RecommendationPanel (Session 4)', () => {
  const ask = (q: string) => {
    fireEvent.change(screen.getByLabelText('Ask a question about books'), {target: {value: q}});
    fireEvent.click(screen.getByRole('button', {name: 'Ask AI'}));
  };

  it('cancels request A when B is sent and keeps B when A arrives late', async () => {
    const pending = deferredFetch();
    render(<RecommendationPanel onSelectBook={vi.fn()} />);
    ask('database');
    expect(screen.getByText('Searching verified books...')).toBeInTheDocument();
    ask('artificial intelligence');
    expect(pending[0].signal?.aborted).toBe(true);
    pending[1].resolve(json(200, {answer: 'Answer B', books: [book(2, 'Result B')]}));
    await screen.findByText('Result B');
    pending[0].resolve(json(200, {answer: 'Answer A', books: [book(1, 'Result A')]}));
    await new Promise(r => setTimeout(r, 20));
    expect(screen.queryByText('Result A')).not.toBeInTheDocument();
    expect(screen.getByText('Answer B')).toBeInTheDocument();
  });

  it('cancels the active request when the component unmounts', () => {
    const pending = deferredFetch();
    const {unmount} = render(<RecommendationPanel onSelectBook={vi.fn()} />);
    ask('database');
    unmount();
    expect(pending[0].signal?.aborted).toBe(true);
  });
});
