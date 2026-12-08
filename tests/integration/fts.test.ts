// specs/002-purchase: AC-FTS-01..05 (TC-17), CHG-004. Tasks T003-T005, T010.
import {describe, expect, it} from 'vitest';
import {createFreshLocalFixture, d1, errorBody, lit, newPurchase, postOrder, readBase, writeBase} from '../fixtures/purchase-fixtures';

type BookSummary = {id: number; title: string; author: string; price_cents: number; stock: number; category_id: number};
const search = async (q: string, mode?: string, base = readBase!) => {
  const r = await fetch(`${base}/api/books/search?q=${encodeURIComponent(q)}${mode === undefined ? '' : `&mode=${mode}`}`);
  return {status: r.status, body: await r.json() as BookSummary[]};
};
const ftsIds = async (token: string) =>
  ((await d1(`SELECT rowid AS id FROM books_fts WHERE books_fts MATCH ${lit(`"${token}"`)} ORDER BY rowid`))[0] as {id: number}[]).map(r => r.id);

describe('FTS5 search API', () => {
  it('AC-FTS-01: mode=fts returns at most 10 books ranked by bm25, with price and stock from books', async () => {
    const {status, body} = await search('database', 'fts');
    expect(status).toBe(200);
    expect(body.length).toBe(10);
    const [sql] = await d1(`SELECT b.id, b.price_cents, b.stock FROM books_fts JOIN books b ON b.id = books_fts.rowid
      WHERE books_fts MATCH '"database"' ORDER BY bm25(books_fts), b.id LIMIT 10`, 'read');
    expect(body.map(b => ({id: b.id, price_cents: b.price_cents, stock: b.stock}))).toEqual(sql);
  });

  it('AC-FTS-01: several words are combined with AND', async () => {
    const {body} = await search('database design', 'fts');
    expect(body.map(b => b.title)).toEqual(['Relational Database Design']);
  });

  it('AC-FTS-03: missing mode and mode=like keep the Session 1 LIKE behavior', async () => {
    const plain = await search('base');
    const like = await search('base', 'like');
    expect(plain).toEqual(like);
    expect(plain.body.length).toBe(10);           // LIKE substring: "base" matches "Database"
    expect((await search('base', 'fts')).body).toEqual([]); // FTS5 token: no book has the word "base"
  });

  it('AC-FTS-04 / CHG-004: unknown mode and q longer than 100 characters -> 400', async () => {
    for (const r of [
      await fetch(`${readBase}/api/books/search?q=database&mode=vector`),
      await fetch(`${readBase}/api/books/search?q=${'a'.repeat(101)}`),
      await fetch(`${readBase}/api/books/search?q=${'a'.repeat(101)}&mode=fts`),
    ]) {
      expect(r.status).toBe(400);
      expect((await errorBody(r)).error.code).toBe('INVALID_INPUT');
    }
    expect((await search(`  ${'a'.repeat(100)}  `, 'fts')).status).toBe(200);
  });

  it('CHG-004: LIKE accepts at most 48 UTF-8 bytes (D1 LIKE pattern limit), instead of HTTP 500', async () => {
    expect((await search('a'.repeat(48))).status).toBe(200);
    expect((await search('я'.repeat(24))).status).toBe(200);
    for (const q of ['a'.repeat(49), 'я'.repeat(25)]) {
      const r = await fetch(`${readBase}/api/books/search?q=${encodeURIComponent(q)}`);
      expect(r.status).toBe(400);
      expect((await errorBody(r)).error.code).toBe('INVALID_INPUT');
    }
  });

  it('AC-FTS-05: punctuation-only or FTS5 syntax input is not interpreted', async () => {
    expect(await search('*', 'fts')).toEqual({status: 200, body: []});
    expect(await search('"', 'fts')).toEqual({status: 200, body: []});
    expect((await search('database OR NOT', 'fts')).status).toBe(200);
    expect((await search('   ', 'fts')).status).toBe(400);
  });
});

describe('TC-17 / AC-FTS-02: FTS5 index follows books', () => {
  it('every seeded book is in the index (count and a lowercase title)', async () => {
    const [rows] = await d1(`SELECT COUNT(*) AS n FROM books_fts`, 'read');
    const [books] = await d1(`SELECT COUNT(*) AS n FROM books`, 'read');
    expect(rows).toEqual(books);
    const [tuning] = await d1(`SELECT rowid AS id FROM books_fts WHERE books_fts MATCH '"tuning"'`, 'read');
    expect(tuning).toEqual([{id: 4}]);
  });

  it('INSERT, UPDATE, DELETE keep the index in sync; stock comes from books', async () => {
    const tag = crypto.randomUUID().slice(0, 8);
    const word = `quantum${tag.replace(/-/g, '')}`, renamed = `distributed${tag.replace(/-/g, '')}`;
    const f = await createFreshLocalFixture({stock: 5, title: `${word} Database`});
    expect(await ftsIds(word)).toEqual([f.bookId]);
    let api = await search(word, 'fts', writeBase);
    expect(api.body.map(b => [b.id, b.stock])).toEqual([[f.bookId, 5]]);

    expect((await postOrder(newPurchase(f, 1))).status).toBe(201); // stock 5 -> 4
    api = await search(word, 'fts', writeBase);
    expect(api.body.map(b => [b.id, b.stock])).toEqual([[f.bookId, 4]]);

    await d1(`UPDATE books SET title = ${lit(`${renamed} Database`)} WHERE id = ${f.bookId}`);
    expect(await ftsIds(word)).toEqual([]);
    expect(await ftsIds(renamed)).toEqual([f.bookId]);

    await d1(`DELETE FROM order_events WHERE order_id IN (SELECT order_id FROM order_items WHERE book_id = ${f.bookId});
      DELETE FROM orders WHERE id IN (SELECT order_id FROM order_items WHERE book_id = ${f.bookId});
      DELETE FROM books WHERE id = ${f.bookId}`);
    expect(await ftsIds(renamed)).toEqual([]);
    expect((await search(renamed, 'fts', writeBase)).body).toEqual([]);
  });
});
