// specs/001-catalog-search User Story 4: AC-UI-01..03 (CHG-003). fetch is mocked; D1 evidence comes from the browser check.
import {fireEvent, render, screen, within} from '@testing-library/react';
import {describe, expect, it, vi} from 'vitest';
import App from '../../client/App';

const row = (id: number, title: string, stock = 5) =>
  ({id, title, author: `Author ${id}`, price_cents: 3900 + id, stock, category_id: 1});
const ok = (body: unknown) => Promise.resolve(new Response(JSON.stringify(body), {status: 200}));
const fail = (status: number, code: string, message: string) =>
  Promise.resolve(new Response(JSON.stringify({error: {code, message}}), {status}));

function mockApi(routes: Record<string, () => Promise<Response>>) {
  const fetchMock = vi.fn((input: RequestInfo | URL) => {
    const path = String(input);
    const handler = routes[path] ?? (path === '/api/health' ? () => ok({status: 'ok', d1: 1}) : undefined);
    return handler ? handler() : fail(404, 'NOT_FOUND', 'API route not found.');
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}
const paths = (m: ReturnType<typeof mockApi>) => m.mock.calls.map(c => String(c[0]));
const cardTitles = () => screen.getAllByRole('article').map(a => within(a).getByRole('heading').textContent);

describe('Starter shell', () => {
  it('reports the health API result', async () => {
    const m = mockApi({'/api/books': () => ok([])});
    render(<App />);
    expect(screen.getByRole('heading', {name: 'Online Bookstore'})).toBeInTheDocument();
    expect(await screen.findByText('Worker and D1 connected (SELECT 1).')).toBeInTheDocument();
    expect(m).toHaveBeenCalledWith('/api/health', expect.objectContaining({signal: expect.any(AbortSignal)}));
  });

  it('shows an error instead of inventing a successful connection', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));
    render(<App />);
    expect(await screen.findByText(/Worker or D1 unavailable/)).toHaveAttribute('role', 'alert');
  });
});

describe('AC-UI-01: catalog from the API', () => {
  it('shows one card per API book with price, stock and sold-out label, in API order', async () => {
    const m = mockApi({'/api/books': () => ok([row(2, 'B Book'), row(1, 'A Book', 0)])});
    render(<App />);
    expect(screen.getByText('Loading books...')).toBeInTheDocument(); // AC-UI-03 loading
    await screen.findByText('B Book');
    expect(cardTitles()).toEqual(['B Book', 'A Book']);
    expect(screen.getByText('$39.02')).toBeInTheDocument();
    expect(screen.getByText('In stock: 5')).toBeInTheDocument();
    expect(screen.getByText('Sold out')).toBeInTheDocument();
    expect(paths(m)).toContain('/api/books');
  });
});

describe('AC-UI-02: search calls the Worker', () => {
  it('sends the keyword to /api/books/search and renders exactly the returned books', async () => {
    const m = mockApi({
      '/api/books': () => ok([row(1, 'A Book'), row(2, 'B Book'), row(3, 'C Book')]),
      '/api/books/search?q=database': () => ok([row(3, 'C Book'), row(1, 'A Book')]),
    });
    render(<App />);
    await screen.findByText('B Book');
    fireEvent.change(screen.getByLabelText('Search by title or author'), {target: {value: 'database'}});
    fireEvent.click(screen.getByRole('button', {name: 'Search'}));
    expect(await screen.findByText('2 books found')).toBeInTheDocument();
    expect(cardTitles()).toEqual(['C Book', 'A Book']);
    expect(paths(m)).toContain('/api/books/search?q=database');
  });
});

describe('AC-UI-03: detail, empty and error states', () => {
  it('shows "No books found." for an empty search and returns to the catalog', async () => {
    mockApi({'/api/books': () => ok([row(1, 'A Book')]), '/api/books/search?q=unknownxyz': () => ok([])});
    render(<App />);
    await screen.findByText('A Book');
    fireEvent.change(screen.getByLabelText('Search by title or author'), {target: {value: 'unknownxyz'}});
    fireEvent.click(screen.getByRole('button', {name: 'Search'}));
    expect(await screen.findByText('No books found.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', {name: 'Show all books'}));
    expect(await screen.findByText('A Book')).toBeInTheDocument();
  });

  it('shows the API error message when the catalog request fails', async () => {
    mockApi({'/api/books': () => fail(500, 'INTERNAL_ERROR', 'The request could not be completed.')});
    render(<App />);
    expect(await screen.findByRole('alert')).toHaveTextContent('The request could not be completed.');
  });

  it('opens details through /api/books/{id}', async () => {
    const m = mockApi({
      '/api/books': () => ok([row(7, 'Seven')]),
      '/api/books/7': () => ok({...row(7, 'Seven'), description: 'Detail text', isbn: '9780000000073'}),
    });
    render(<App />);
    fireEvent.click(await screen.findByRole('button', {name: 'View details: Seven'}));
    const detail = await screen.findByRole('region', {name: 'Book details'});
    expect(await within(detail).findByText('Detail text')).toBeInTheDocument();
    expect(within(detail).getByText('Stock: 5')).toBeInTheDocument();
    expect(paths(m)).toContain('/api/books/7');
  });
});

// specs/002-purchase: AC-FTS-01 (UI part), AC-UI-04, FR-UI-04, FR-UI-06.
describe('Session 2: search mode and purchase in the App', () => {
  it('full-text mode sends mode=fts and renders the Worker results', async () => {
    const m = mockApi({
      '/api/books': () => ok([row(1, 'A Book')]),
      '/api/books/search?q=database%20design&mode=fts': () => ok([row(3, 'Relational Database Design')]),
    });
    render(<App />);
    await screen.findByText('A Book');
    fireEvent.change(screen.getByLabelText('Search by title or author'), {target: {value: 'database design'}});
    fireEvent.change(screen.getByLabelText('Search mode'), {target: {value: 'fts'}});
    fireEvent.click(screen.getByRole('button', {name: 'Search'}));
    expect(await screen.findByText('1 book found')).toBeInTheDocument();
    expect(paths(m)).toContain('/api/books/search?q=database%20design&mode=fts');
  });

  it('after a purchase shows the receipt and re-reads the book and the list from the API', async () => {
    let stock = 5;
    const m = mockApi({
      '/api/books': () => ok([row(1, 'A Book', stock)]),
      '/api/books/1': () => ok(row(1, 'A Book', stock)),
      '/api/orders': () => { stock -= 2; return Promise.resolve(new Response(JSON.stringify(
        {orderId: 9, bookId: 1, qty: 2, unitPriceCents: 3901, totalCents: 7802}), {status: 201})); },
    });
    render(<App />);
    fireEvent.click(await screen.findByRole('button', {name: 'View details: A Book'}));
    const detail = await screen.findByRole('region', {name: 'Book details'});
    expect(await within(detail).findByText('Stock: 5')).toBeInTheDocument();
    fireEvent.change(within(detail).getByLabelText('Quantity'), {target: {value: '2'}});
    fireEvent.click(within(detail).getByRole('button', {name: 'Buy Now'}));
    expect(await within(detail).findByRole('region', {name: 'Order receipt'})).toHaveTextContent('Total: $78.02');
    expect(await within(detail).findByText('Stock: 3')).toBeInTheDocument();
    expect(await screen.findByText('In stock: 3')).toBeInTheDocument();
    expect(paths(m).filter(p => p === '/api/books')).toHaveLength(2);
    expect(paths(m).filter(p => p === '/api/books/1')).toHaveLength(2);
  });

  it('locks navigation while a purchase result is uncertain', async () => {
    mockApi({
      '/api/books': () => ok([row(1, 'A Book'), row(2, 'B Book')]),
      '/api/books/1': () => ok(row(1, 'A Book')),
      '/api/orders': () => Promise.reject(new TypeError('Failed to fetch')),
    });
    render(<App />);
    fireEvent.click(await screen.findByRole('button', {name: 'View details: A Book'}));
    const detail = await screen.findByRole('region', {name: 'Book details'});
    fireEvent.click(await within(detail).findByRole('button', {name: 'Buy Now'}));
    expect(await within(detail).findByRole('button', {name: 'Retry Same Purchase'})).toBeEnabled();
    expect(screen.getByRole('button', {name: 'View details: B Book'})).toBeDisabled();
    expect(screen.getByRole('button', {name: 'Close details'})).toBeDisabled();
    expect(screen.getByLabelText('Search by title or author')).toBeDisabled();
  });
});
