import {useCallback, useEffect, useState} from 'react';
import {getBooks, getHealth, searchBooks, type SearchMode} from './api';
import type {Book} from './types';
import {BookCatalog} from './components/BookCatalog';
import {BookDetail} from './components/BookDetail';
import {ExtensionPanel} from './components/ExtensionPanel';
import {RecommendationPanel} from './components/RecommendationPanel';
import {SemanticSearch} from './components/SemanticSearch';
import {KeywordSearch} from './components/KeywordSearch';
import {StatusMessage} from './components/StatusMessage';

type Mode = {kind: 'catalog'} | {kind: 'search'; query: string; searchMode: SearchMode};
// specs/003-events-recommendation FR-UI-08: page navigation (Session 3).
type Page = 'catalog' | 'semantic' | 'recommendation' | 'courses';
const PAGES: {page: Page; label: string}[] = [
  {page: 'catalog', label: 'Catalog'}, {page: 'semantic', label: 'Semantic Search'},
  {page: 'recommendation', label: 'AI Recommendation'}, {page: 'courses', label: 'Courses'},
];

// specs/001-catalog-search User Story 4 (AC-UI-01..03, CHG-003).
// specs/002-purchase User Story 3 (AC-UI-04, AC-UI-05, FR-UI-04..07).
export default function App() {
  const [health, setHealth] = useState<'loading' | 'ok' | 'error'>('loading');
  const [books, setBooks] = useState<Book[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [mode, setMode] = useState<Mode>({kind: 'catalog'});
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [page, setPage] = useState<Page>('catalog');
  // Opens the existing D1-backed BookDetail from Semantic Search, AI Recommendation or Courses.
  const openBookDetail = useCallback((id: number) => { setSelectedId(id); setPage('catalog'); }, []);
  // A purchase with an uncertain result locks navigation so its request key is not lost (FR-UI-04).
  const [pending, setPending] = useState(false);
  // Bumped after a purchase: the current list (catalog or active search) is re-read from D1 (FR-UI-06).
  const [refreshKey, setRefreshKey] = useState(0);
  const refreshList = useCallback(() => setRefreshKey(k => k + 1), []);

  useEffect(() => {
    const controller = new AbortController();
    getHealth(controller.signal).then(() => { if (!controller.signal.aborted) setHealth('ok'); })
      .catch(() => { if (!controller.signal.aborted) setHealth('error'); });
    return () => controller.abort();
  }, []);

  // One request per mode change; an aborted older request never overwrites newer results.
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true); setError('');
    const request = mode.kind === 'catalog' ? getBooks(controller.signal) : searchBooks(mode.query, controller.signal, mode.searchMode);
    request.then(data => { if (!controller.signal.aborted) setBooks(data); })
      .catch((e: unknown) => { if (!controller.signal.aborted) { setBooks([]); setError(e instanceof Error && e.message ? e.message : 'Request failed.'); } })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [mode, refreshKey]);

  return <>
    <header><div className="container"><p className="eyebrow">Database Theory &amp; Application · 2026</p><h1>Online Bookstore</h1><p>Catalog, search, simulated purchase, semantic search and AI recommendation · data from Cloudflare D1</p></div></header>
    <main className="container">
      <StatusMessage error={health === 'error'}>{health === 'loading' ? 'Checking Worker and D1…' : health === 'ok' ? 'Worker and D1 connected (SELECT 1).' : 'Worker or D1 unavailable. Check the local terminal and retry.'}</StatusMessage>
      <nav aria-label="Pages">
        {PAGES.map(p => <button key={p.page} type="button" className={page === p.page ? '' : 'secondary'}
          aria-current={page === p.page ? 'page' : undefined} disabled={pending} onClick={() => setPage(p.page)}>{p.label}</button>)}
      </nav>
      {page === 'catalog' && <>
      <section aria-labelledby="catalog-title">
        <h2 id="catalog-title">{mode.kind === 'catalog' ? 'All books' : `Search results for "${mode.query}"`}</h2>
        <KeywordSearch busy={loading || pending} onSearch={(query, searchMode) => { setSelectedId(null); setMode({kind: 'search', query, searchMode}); }} />
        {mode.kind === 'search' && <button className="secondary" disabled={loading || pending} onClick={() => { setSelectedId(null); setMode({kind: 'catalog'}); }}>Show all books</button>}
        {selectedId !== null && <BookDetail id={selectedId} onClose={() => setSelectedId(null)} locked={pending}
          onInventoryChanged={refreshList} onPendingChange={setPending} />}
        {loading && <StatusMessage>Loading books...</StatusMessage>}
        {!loading && error && <StatusMessage error>{error}</StatusMessage>}
        {!loading && !error && <>
          {mode.kind === 'search' && <p>{books.length} {books.length === 1 ? 'book' : 'books'} found</p>}
          <BookCatalog books={books} onSelect={setSelectedId} disabled={pending} />
        </>}
      </section>
      </>}
      {page === 'semantic' && <SemanticSearch onSelectBook={openBookDetail} />}
      {page === 'recommendation' && <RecommendationPanel onSelectBook={openBookDetail} />}
      {page === 'courses' && <ExtensionPanel onSelectBook={openBookDetail} />}
    </main>
    <footer className="container">Synthetic data only · Simulated purchases · D1 is the source of truth</footer>
  </>;
}
