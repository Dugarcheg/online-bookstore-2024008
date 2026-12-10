// specs/003-events-recommendation: AC-EVT-01..04, SC-EVT-01, SC-EVT-02 (Queue test cases of Session 3 Step 3-8). Task T314.
// Real local D1 (all migrations + seed on a fresh database, never remote) through getPlatformProxy.
// The Queue is replaced by a recording sender: messages, failures and duplicate deliveries are controlled by the test.
import {execFile} from 'node:child_process';
import {mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {promisify} from 'node:util';
import {afterAll, beforeAll, describe, expect, it} from 'vitest';
import {getPlatformProxy} from 'wrangler';
import {processOrderEvent, UnknownEventError} from '../../src/queue/consumer';
import {drainOutbox, publishOrderCreated, publishOrderEvent, type EventSender, type OrderEventMessage} from '../../src/services/outbox';
import {createPurchase} from '../../src/services/purchase';

const run = promisify(execFile);
let dir = '';
let db: D1Database;
let dispose: () => Promise<void>;

beforeAll(async () => {
  dir = await mkdtemp(join(tmpdir(), 'bookstore-events-'));
  const config = join(dir, 'wrangler.json');
  await writeFile(config, JSON.stringify({name: 'events', compatibility_date: '2025-11-15',
    d1_databases: [{binding: 'DB', database_name: 'events', database_id: '00000000-0000-0000-0000-000000000004', migrations_dir: resolve('migrations')}]}));
  const wrangler = (...args: string[]) => run(process.execPath, [resolve('node_modules/wrangler/bin/wrangler.js'), ...args,
    '--local', '--config', config, '--persist-to', join(dir, 'state')], {cwd: dir, env: {...process.env, CI: 'true', WRANGLER_SEND_METRICS: 'false'}});
  await wrangler('d1', 'migrations', 'apply', 'DB');
  // --command instead of --file: see scripts/test-integration.mjs (wrangler 4.50.0 FileHandle error).
  await wrangler('d1', 'execute', 'DB', `--command=${await readFile('sql/seed.sql', 'utf8')}`);
  const proxy = await getPlatformProxy<{DB: D1Database}>({configPath: config, persist: {path: join(dir, 'state', 'v3')}});
  db = proxy.env.DB;
  dispose = proxy.dispose;
}, 120_000);
afterAll(async () => { await dispose?.(); if (dir) await rm(dir, {recursive: true, force: true}); });

function recorder(fail = false) {
  const sent: OrderEventMessage[] = [];
  const queue: EventSender = {async send(body) { if (fail) throw new Error('Queue unavailable'); sent.push(body); }};
  return {sent, queue};
}

async function newBook(stock: number, priceCents = 2000): Promise<number> {
  const isbn = `ev-${crypto.randomUUID()}`;
  await db.prepare('INSERT INTO books (category_id, title, author, isbn, price_cents, stock) VALUES (1, ?, ?, ?, ?, ?)')
    .bind(`Event fixture ${isbn}`, 'Fixture', isbn, priceCents, stock).run();
  return (await db.prepare('SELECT id FROM books WHERE isbn = ?').bind(isbn).first<{id: number}>())!.id;
}

/** One committed order through the real Session 2 purchase batch; returns its order and outbox event IDs. */
async function order(bookId: number, qty: number) {
  const r = await createPurchase(db, {customerId: 1, bookId, qty, requestKey: crypto.randomUUID()});
  expect(r.status).toBe(201);
  const {orderId} = await r.json() as {orderId: number};
  const e = await db.prepare(`SELECT id FROM order_events WHERE order_id = ? AND event_type = 'order.created'`).bind(orderId).first<{id: number}>();
  return {orderId, eventId: e!.id};
}

const eventRow = (id: number) => db.prepare('SELECT published_at AS publishedAt, processed_at AS processedAt FROM order_events WHERE id = ?')
  .bind(id).first<{publishedAt: string | null; processedAt: string | null}>();
const sold = async (bookId: number) => (await db.prepare('SELECT COALESCE(SUM(qty_sold), 0) AS total FROM sales_daily WHERE book_id = ?')
  .bind(bookId).first<{total: number}>())!.total;
const inbox = async (eventId: number) => (await db.prepare('SELECT COUNT(*) AS n FROM processed_events WHERE event_id = ?')
  .bind(eventId).first<{n: number}>())!.n;

describe('Transactional outbox and idempotent consumer', () => {
  it('AC-EVT-01: publication sends {eventId} and marks published_at only after send', async () => {
    const {orderId, eventId} = await order(await newBook(5), 1);
    expect(await eventRow(eventId)).toEqual({publishedAt: null, processedAt: null});
    const {sent, queue} = recorder();
    await publishOrderCreated(db, queue, orderId);
    expect(sent).toEqual([{eventId}]);
    expect((await eventRow(eventId))!.publishedAt).not.toBeNull();
    // A second publication of an already published event sends nothing.
    expect(await publishOrderEvent(db, queue, eventId)).toBe(false);
    expect(sent).toHaveLength(1);
  });

  it('AC-EVT-03: a failed send keeps the committed order and leaves the event unpublished', async () => {
    const bookId = await newBook(5);
    const {orderId, eventId} = await order(bookId, 2);
    await publishOrderCreated(db, recorder(true).queue, orderId); // never throws
    await publishOrderCreated(db, undefined, orderId);              // missing binding: never throws
    expect(await eventRow(eventId)).toEqual({publishedAt: null, processedAt: null});
    const o = await db.prepare('SELECT COUNT(*) AS n FROM orders WHERE id = ?').bind(orderId).first<{n: number}>();
    expect(o!.n).toBe(1);
    expect((await db.prepare('SELECT stock FROM books WHERE id = ?').bind(bookId).first<{stock: number}>())!.stock).toBe(3);
  });

  it('AC-EVT-04: the drain republishes unpublished events; an empty drain changes nothing', async () => {
    const {eventId} = await order(await newBook(5), 1);
    const first = recorder();
    expect(await drainOutbox(db, first.queue)).toBeGreaterThanOrEqual(1);
    expect(first.sent).toContainEqual({eventId});
    expect((await eventRow(eventId))!.publishedAt).not.toBeNull();
    const before = await db.prepare('SELECT id, published_at, processed_at FROM order_events ORDER BY id').all();
    const second = recorder();
    expect(await drainOutbox(db, second.queue)).toBe(0);
    expect(second.sent).toEqual([]);
    expect((await db.prepare('SELECT id, published_at, processed_at FROM order_events ORDER BY id').all()).results).toEqual(before.results);
  });

  it('AC-EVT-04: a failing send during the drain does not stop the other events', async () => {
    const a = await order(await newBook(5), 1);
    const b = await order(await newBook(5), 1);
    let calls = 0;
    const flaky: EventSender = {async send() { calls++; if (calls === 1) throw new Error('first send fails'); }};
    await drainOutbox(db, flaky);
    const rows = [await eventRow(a.eventId), await eventRow(b.eventId)];
    expect(rows.filter(r => r!.publishedAt === null)).toHaveLength(1);
    await drainOutbox(db, recorder().queue);
    expect((await eventRow(a.eventId))!.publishedAt).not.toBeNull();
    expect((await eventRow(b.eventId))!.publishedAt).not.toBeNull();
  });

  it('AC-EVT-02: the same event delivered twice changes processed state and sales once', async () => {
    const bookId = await newBook(5);
    const {eventId} = await order(bookId, 2);
    expect(await processOrderEvent(db, eventId)).toBe('processed');
    expect(await processOrderEvent(db, eventId)).toBe('duplicate');
    expect(await inbox(eventId)).toBe(1);
    expect(await sold(bookId)).toBe(2);
    expect((await eventRow(eventId))!.processedAt).not.toBeNull();
  });

  it('AC-EVT-03: a consumer failure rolls back all three writes; a retry succeeds', async () => {
    const bookId = await newBook(5);
    const {eventId} = await order(bookId, 3);
    await db.prepare(`CREATE TRIGGER fail_sales BEFORE INSERT ON sales_daily BEGIN SELECT RAISE(ABORT, 'simulated failure'); END`).run();
    try {
      await expect(processOrderEvent(db, eventId)).rejects.toThrow();
      expect(await inbox(eventId)).toBe(0);
      expect(await sold(bookId)).toBe(0);
      expect((await eventRow(eventId))!.processedAt).toBeNull();
    } finally {
      await db.prepare('DROP TRIGGER fail_sales').run();
    }
    expect(await processOrderEvent(db, eventId)).toBe('processed');
    expect(await sold(bookId)).toBe(3);
  });

  it('unknown or non-order.created events have no business effect (retried, then dead-lettered)', async () => {
    await expect(processOrderEvent(db, 999_999)).rejects.toBeInstanceOf(UnknownEventError);
    await expect(processOrderEvent(db, 1)).rejects.toBeInstanceOf(UnknownEventError); // seed event type 'created'
    expect(await inbox(1)).toBe(0);
  });

  it('SC-EVT-01: after all events are consumed, sales_daily equals the aggregate of orders and order_items', async () => {
    const {results} = await db.prepare(`SELECT id FROM order_events WHERE event_type = 'order.created' AND processed_at IS NULL`).all<{id: number}>();
    for (const {id} of results) await processOrderEvent(db, id);
    const projection = await db.prepare('SELECT day, book_id, qty_sold FROM sales_daily ORDER BY day, book_id').all();
    const authoritative = await db.prepare(
      `SELECT DATE(o.created_at) AS day, oi.book_id, SUM(oi.quantity) AS qty_sold
       FROM orders o JOIN order_items oi ON oi.order_id = o.id
       JOIN order_events e ON e.order_id = o.id AND e.event_type = 'order.created'
       GROUP BY DATE(o.created_at), oi.book_id ORDER BY day, oi.book_id`).all();
    expect(projection.results.length).toBeGreaterThan(0);
    expect(projection.results).toEqual(authoritative.results);
  });
});
