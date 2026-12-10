// specs/003-events-recommendation AC-UI-06, AC-UI-07 and specs/004-university-textbook-store AC-EXT-04 (tasks T309, T311, T313, T314).
// fetch is mocked here (fake data is allowed for React behaviour); the real Worker + D1 path is covered by
// tests/integration and the browser check.
import {fireEvent, render, screen, waitFor} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import {ExtensionPanel} from '../../client/components/ExtensionPanel';
import {OrderEventStatus} from '../../client/components/OrderEventStatus';
import {PurchaseForm} from '../../client/components/PurchaseForm';
import {RecommendationPanel} from '../../client/components/RecommendationPanel';
import {SemanticSearch} from '../../client/components/SemanticSearch';

const json = (status: number, body: unknown) => new Response(JSON.stringify(body), {status});
const stubFetch = (impl: (url: string, init?: RequestInit) => Promise<Response>) => {
  const m = vi.fn(impl);
  vi.stubGlobal('fetch', m);
  return m;
};
const headerOf = (init: RequestInit | undefined, name: string) => new Headers(init?.headers).get(name);

describe('OrderEventStatus', () => {
  it('sends the order ID and the request key header, then shows pending and processed', async () => {
    const replies = [{status: 'pending'}, {status: 'processed'}];
    const m = stubFetch(async () => json(200, replies.shift()));
    render(<OrderEventStatus orderId={101} requestKey="key-abc" />);
    expect(screen.getByRole('status')).toHaveTextContent('Processing status: unknown');
    fireEvent.click(screen.getByRole('button', {name: 'Refresh Order Status'}));
    await screen.findByText('Processing status: pending');
    fireEvent.click(screen.getByRole('button', {name: 'Refresh Order Status'}));
    await screen.findByText('Processing status: processed');
    expect(m.mock.calls[0][0]).toBe('/api/orders/101/status');
    expect(m.mock.calls[0][0]).not.toContain('key-abc');
    expect(headerOf(m.mock.calls[0][1], 'X-Request-Key')).toBe('key-abc');
  });

  it('shows unavailable on 404 or network error', async () => {
    stubFetch(async () => json(404, {error: {code: 'ORDER_NOT_FOUND', message: 'Order not found.'}}));
    render(<OrderEventStatus orderId={5} requestKey="k" />);
    fireEvent.click(screen.getByRole('button', {name: 'Refresh Order Status'}));
    await screen.findByText('Processing status: unavailable');
  });

  it('PurchaseForm passes the original purchase key to the status check', async () => {
    const m = stubFetch(async (url) => url === '/api/orders'
      ? json(201, {orderId: 7, bookId: 1, qty: 1, unitPriceCents: 3000, totalCents: 3000})
      : json(200, {status: 'pending'}));
    render(<PurchaseForm book={{id: 1, title: 'T', author: 'A', priceCents: 3000, stock: 5, categoryId: 1}} customerId={1}
      onPurchased={() => Promise.resolve()} onPendingChange={() => {}} />);
    fireEvent.click(screen.getByRole('button', {name: 'Buy Now'}));
    fireEvent.click(await screen.findByRole('button', {name: 'Refresh Order Status'}));
    await screen.findByText('Processing status: pending');
    const purchaseKey = JSON.parse(String(m.mock.calls[0][1]?.body)).requestKey;
    expect(headerOf(m.mock.calls[1][1], 'X-Request-Key')).toBe(purchaseKey);
  });
});

describe('SemanticSearch', () => {
  const books = [{id: 1, title: 'Learning SQL', author: 'Demo Author', priceCents: 2900, stock: 4, score: 0.85}];

  it('submits the trimmed query with an AbortSignal and renders results with D1 values', async () => {
    const m = stubFetch(async () => json(200, {books}));
    const onSelect = vi.fn();
    render(<SemanticSearch onSelectBook={onSelect} />);
    expect(screen.getByRole('button', {name: 'Search'})).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Describe the books you want'), {target: {value: '  Learn SQL '}});
    fireEvent.click(screen.getByRole('button', {name: 'Search'}));
    expect(await screen.findByText('Learning SQL')).toBeInTheDocument();
    expect(screen.getByText('Price: $29.00')).toBeInTheDocument();
    expect(screen.getByText('Similarity: 0.850')).toBeInTheDocument();
    expect(m.mock.calls[0][0]).toBe('/api/books/semantic?q=Learn%20SQL');
    expect(m.mock.calls[0][1]?.signal).toBeInstanceOf(AbortSignal);
    fireEvent.click(screen.getByRole('button', {name: 'View Details'}));
    expect(onSelect).toHaveBeenCalledWith(1);
  });

  it('shows loading, empty and error states', async () => {
    let resolve!: (r: Response) => void;
    stubFetch(() => new Promise<Response>(r => { resolve = r; }));
    render(<SemanticSearch onSelectBook={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Describe the books you want'), {target: {value: 'nothing'}});
    fireEvent.click(screen.getByRole('button', {name: 'Search'}));
    expect(screen.getByText('Searching by meaning...')).toBeInTheDocument();
    resolve(json(200, {books: []}));
    await screen.findByText('No relevant books found.');
    stubFetch(async () => json(503, {error: {code: 'DEPENDENCY_UNAVAILABLE', message: 'Semantic search is currently unavailable.'}}));
    fireEvent.click(screen.getByRole('button', {name: 'Search'}));
    await screen.findByText('Semantic search is currently unavailable.');
  });

  it('SEM-T07: an obsolete slower response does not overwrite the newest result', async () => {
    const pending: {url: string; signal?: AbortSignal | null; resolve: (r: Response) => void}[] = [];
    stubFetch((url, init) => new Promise<Response>(resolve => pending.push({url, signal: init?.signal, resolve})));
    render(<SemanticSearch onSelectBook={vi.fn()} />);
    const input = screen.getByLabelText('Describe the books you want');
    fireEvent.change(input, {target: {value: 'database'}});
    fireEvent.click(screen.getByRole('button', {name: 'Search'}));
    fireEvent.change(input, {target: {value: 'accounting'}});
    fireEvent.click(screen.getByRole('button', {name: 'Search'}));
    expect(pending[0].signal?.aborted).toBe(true);
    pending[1].resolve(json(200, {books: [{...books[0], id: 2, title: 'Accounting Basics'}]}));
    await screen.findByText('Accounting Basics');
    pending[0].resolve(json(200, {books: [{...books[0], id: 3, title: 'Old Database Result'}]}));
    await new Promise(r => setTimeout(r, 20));
    expect(screen.queryByText('Old Database Result')).not.toBeInTheDocument();
  });
});

describe('RecommendationPanel', () => {
  it('posts the question and shows D1-backed cards, out of stock and View Book', async () => {
    const m = stubFetch(async () => json(200, {answer: 'Verified books related to your question.',
      books: [{id: 7, title: 'SQL for Database Beginners', author: 'Grace Ho', priceCents: 2900, stock: 0}]}));
    const onSelect = vi.fn();
    render(<RecommendationPanel onSelectBook={onSelect} />);
    fireEvent.change(screen.getByLabelText('Ask a question about books'), {target: {value: 'Which book should I read first to learn SQL?'}});
    fireEvent.click(screen.getByRole('button', {name: 'Ask AI'}));
    expect(await screen.findByText('SQL for Database Beginners')).toBeInTheDocument();
    expect(screen.getByText('Price: $29.00')).toBeInTheDocument();
    expect(screen.getByText('Out of stock')).toBeInTheDocument();
    expect(m.mock.calls[0][0]).toBe('/api/recommendations');
    expect(JSON.parse(String(m.mock.calls[0][1]?.body))).toEqual({question: 'Which book should I read first to learn SQL?'});
    fireEvent.click(screen.getByRole('button', {name: 'View Book'}));
    expect(onSelect).toHaveBeenCalledWith(7);
  });

  it('identifies unavailable and rate-limited AI services', async () => {
    stubFetch(async () => json(503, {error: {code: 'DEPENDENCY_UNAVAILABLE', message: 'AI recommendation is unavailable.'}}));
    render(<RecommendationPanel onSelectBook={vi.fn()} />);
    fireEvent.change(screen.getByLabelText('Ask a question about books'), {target: {value: 'q'}});
    fireEvent.click(screen.getByRole('button', {name: 'Ask AI'}));
    await screen.findByText('AI recommendation service is unavailable.');
    stubFetch(async () => json(429, {error: {code: 'RATE_LIMITED', message: 'x'}}));
    fireEvent.click(screen.getByRole('button', {name: 'Ask AI'}));
    await screen.findByText('Too many AI requests. Please try again later.');
  });
});

describe('ExtensionPanel', () => {
  it('loads courses, calls the API for the selected course and shows only its textbooks', async () => {
    const m = stubFetch(async (url) => url === '/api/courses'
      ? json(200, {courses: [{id: 1, courseCode: 'DB301', courseName: 'Database Theory and Application'}, {id: 2, courseCode: 'SE301', courseName: 'Software Engineering'}]})
      : url === '/api/courses/1/books?all=true'
        ? json(200, {books: [{id: 1, title: 'Database Basics', author: 'Anna Lee', priceCents: 3500, stock: 12, required: 1},
          {id: 3, title: 'Relational Database Design', author: 'Carla Diaz', priceCents: 4200, stock: 8, required: 0}]})
        : url === '/api/courses/1/books'
          ? json(200, {books: [{id: 1, title: 'Database Basics', author: 'Anna Lee', priceCents: 3500, stock: 12, required: 1}]})
          : json(200, {books: []}));
    render(<ExtensionPanel onSelectBook={vi.fn()} />);
    await screen.findByRole('option', {name: 'DB301 - Database Theory and Application'});
    fireEvent.change(screen.getByLabelText('Select Course'), {target: {value: '1'}});
    expect(await screen.findByText('Database Basics')).toBeInTheDocument();
    expect(screen.getByText('Required')).toBeInTheDocument();
    expect(screen.queryByText('Optional')).not.toBeInTheDocument();
    // CHG-006: "Show all textbooks" requests all=true and adds the optional book.
    fireEvent.click(screen.getByLabelText('Show all textbooks'));
    expect(await screen.findByText('Optional')).toBeInTheDocument();
    expect(m.mock.calls.map(c => c[0])).toEqual(['/api/courses', '/api/courses/1/books', '/api/courses/1/books?all=true']);
    fireEvent.change(screen.getByLabelText('Select Course'), {target: {value: '2'}});
    await screen.findByText('No linked textbooks.');
    expect(screen.queryByText('Database Basics')).not.toBeInTheDocument();
  });

  it('shows an error when courses cannot be loaded', async () => {
    stubFetch(async () => json(500, {error: {code: 'INTERNAL_ERROR', message: 'x'}}));
    render(<ExtensionPanel onSelectBook={vi.fn()} />);
    await screen.findByText('Could not load courses.');
    await waitFor(() => expect(screen.getByLabelText('Select Course')).not.toBeDisabled());
  });
});
