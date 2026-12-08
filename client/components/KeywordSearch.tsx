import {useState} from 'react';
// FR-UI-02: text is sent as typed; the Worker trims it (FR-SEARCH-06).
export function KeywordSearch({busy, onSearch}: {busy: boolean; onSearch: (query: string) => void}) {
  const [query, setQuery] = useState('');
  return <form className="search" role="search" onSubmit={e => { e.preventDefault(); if (!busy && query.length > 0) onSearch(query); }}>
    <label htmlFor="keyword">Search by title or author</label>
    <input id="keyword" type="text" value={query} maxLength={100} disabled={busy} placeholder="Search books..."
      onChange={e => setQuery(e.target.value)} />
    <button type="submit" disabled={busy || query.length === 0}>{busy ? 'Please wait...' : 'Search'}</button>
  </form>;
}
