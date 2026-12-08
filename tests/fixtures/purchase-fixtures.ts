// Test helpers for specs/002-purchase (tasks T010-T012). Local D1 only.
// assertDatabaseState() runs real SELECT queries with `wrangler d1 execute --local`
// against the same persisted local D1 that the Worker under test uses.
import {execFile} from 'node:child_process';
import {resolve} from 'node:path';
import {promisify} from 'node:util';
import {expect} from 'vitest';

const run = promisify(execFile);
export const readBase = process.env.TEST_BASE_URL;
export const writeBase = process.env.TEST_WRITE_BASE_URL;
const config = process.env.TEST_D1_CONFIG;
if (!readBase || !writeBase || !config) throw new Error('Run npm run test:integration (isolated local Workers).');

export type Purchase = {customerId: number; bookId: number; qty: number; requestKey: string};
export type Counts = {stock: number; orders: number; items: number; events: number};
type Which = 'read' | 'write';

const stateOf = (which: Which) => (which === 'write' ? process.env.TEST_WRITE_D1_STATE : process.env.TEST_D1_STATE)!;
// SQL string literal for values created by the tests themselves (UUIDs, fixture tags).
export const lit = (s: string) => `'${s.replaceAll("'", "''")}'`;

/** Runs SQL on the local D1 of the read-only or the write-enabled Worker; returns the rows of every statement. */
export async function d1(sql: string, which: Which = 'write'): Promise<Record<string, unknown>[][]> {
  const args = [resolve('node_modules/wrangler/bin/wrangler.js'), 'd1', 'execute', 'DB', '--local',
    '--config', config!, '--persist-to', stateOf(which), '--json', '--command', sql];
  const {stdout} = await run(process.execPath, args, {env: {...process.env, CI: 'true', WRANGLER_SEND_METRICS: 'false'},
    maxBuffer: 16 * 1024 * 1024});
  const start = stdout.indexOf('[');
  const parsed = JSON.parse(stdout.slice(start)) as {results: Record<string, unknown>[]}[];
  return parsed.map(r => r.results);
}

export type Fixture = {bookId: number; customerA: number; customerB: number; priceCents: number; tag: string};

/** Creates n independent fixtures (one new book + two new customers each) in one SQL call. */
export async function createFreshLocalFixtures(n: number, opts: {stock: number; priceCents?: number; title?: string}): Promise<Fixture[]> {
  const price = opts.priceCents ?? 3000;
  const tags = Array.from({length: n}, () => `fx-${crypto.randomUUID()}`);
  const sql = tags.map(tag => [
    `INSERT INTO books (category_id, title, author, isbn, price_cents, stock) VALUES (1, ${lit(opts.title ?? `Fixture ${tag}`)}, 'Fixture Author', ${lit(tag)}, ${price}, ${opts.stock});`,
    `INSERT INTO customers (email, name) VALUES (${lit(`${tag}-a@example.com`)}, 'Fixture A'), (${lit(`${tag}-b@example.com`)}, 'Fixture B');`,
  ].join('\n')).join('\n') +
    `\nSELECT b.isbn AS tag, b.id AS bookId, ca.id AS customerA, cb.id AS customerB FROM books b
     JOIN customers ca ON ca.email = b.isbn || '-a@example.com' JOIN customers cb ON cb.email = b.isbn || '-b@example.com'
     WHERE b.isbn IN (${tags.map(lit).join(',')});`;
  const results = await d1(sql);
  const rows = results[results.length - 1] as {tag: string; bookId: number; customerA: number; customerB: number}[];
  return tags.map(tag => {
    const r = rows.find(x => x.tag === tag);
    if (!r) throw new Error('fixture not created');
    return {bookId: r.bookId, customerA: r.customerA, customerB: r.customerB, priceCents: price, tag};
  });
}
export const createFreshLocalFixture = async (opts: {stock: number; priceCents?: number; title?: string}) =>
  (await createFreshLocalFixtures(1, opts))[0];

export const postOrder = (input: unknown, base = writeBase!) =>
  fetch(`${base}/api/orders`, {method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(input)});

export const newPurchase = (f: Fixture, qty = 1, customer: 'A' | 'B' = 'A'): Purchase =>
  ({customerId: customer === 'A' ? f.customerA : f.customerB, bookId: f.bookId, qty, requestKey: crypto.randomUUID()});

/** Real SELECTs: stock of each book and rows linked to the given request keys. */
export async function readDatabaseState(items: {bookId: number; keys: string[]}[], which: Which = 'write'): Promise<Counts[]> {
  const sql = items.map(({bookId, keys}) => {
    const k = keys.length ? keys.map(lit).join(',') : "''";
    return `SELECT
      (SELECT stock FROM books WHERE id = ${bookId}) AS stock,
      (SELECT COUNT(*) FROM orders WHERE request_key IN (${k})) AS orders,
      (SELECT COUNT(*) FROM order_items i JOIN orders o ON o.id = i.order_id WHERE o.request_key IN (${k})) AS items,
      (SELECT COUNT(*) FROM order_events e JOIN orders o ON o.id = e.order_id
         WHERE o.request_key IN (${k}) AND e.event_type = 'order.created'
           AND e.published_at IS NULL AND e.processed_at IS NULL) AS events;`;
  }).join('\n');
  return (await d1(sql, which)).map(rows => rows[0] as Counts);
}

export async function assertDatabaseState(bookId: number, keys: string[], expected: Counts, which: Which = 'write') {
  const [actual] = await readDatabaseState([{bookId, keys}], which);
  expect(actual).toEqual(expected);
}

export async function errorBody(r: Response): Promise<{error: {code: string; message: string}}> {
  const body = await r.json() as {error: {code: string; message: string}};
  expect(Object.keys(body)).toEqual(['error']);
  expect(typeof body.error.code).toBe('string');
  expect(typeof body.error.message).toBe('string');
  return body;
}
