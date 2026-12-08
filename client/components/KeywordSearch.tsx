import {useState} from 'react';
import type {SearchMode} from '../api';
// FR-UI-02: text is sent as typed; the Worker trims it (FR-SEARCH-06).
// specs/002-purchase FR-UI-07: SQL (LIKE) or full-text (FTS5) search; the Worker runs the query.
export function KeywordSearch({busy, onSearch}: {busy: boolean; onSearch: (query: string, mode: SearchMode) => void}) {
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState<SearchMode>('like');
  return <form className="search" role="search" onSubmit={e => { e.preventDefault(); if (!busy && query.length > 0) onSearch(query, mode); }}>
    <label htmlFor="keyword">Search by title or author</label>
    <input id="keyword" type="text" value={query} maxLength={100} disabled={busy} placeholder="Search books..."
      onChange={e => setQuery(e.target.value)} />
    <label htmlFor="search-mode">Search mode</label>
    <select id="search-mode" value={mode} disabled={busy} onChange={e => setMode(e.target.value === 'fts' ? 'fts' : 'like')}>
      <option value="like">SQL Search</option>
      <option value="fts">Full-Text Search</option>
    </select>
    <button type="submit" disabled={busy || query.length === 0}>{busy ? 'Please wait...' : 'Search'}</button>
  </form>;
}
