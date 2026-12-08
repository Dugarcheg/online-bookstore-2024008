// specs/002-purchase: SC-002, Session 2 Step 12 negative controls (task T012).
// Each experiment: its own fresh local D1 (wrangler, --local), 20 trials, stock 1, two concurrent buyers.
//   A: schema without the stock CHECK + unsafe purchase       (tests/fixtures/unsafe-schema.sql)
//   B: approved migrations (CHECK)   + unsafe purchase
//   C: approved migrations (CHECK)   + real createPurchase()  (src/services/purchase.ts, one D1 batch)
import {execFile} from 'node:child_process';
import {mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {promisify} from 'node:util';
import {afterAll, describe, expect, it} from 'vitest';
import {getPlatformProxy} from 'wrangler';
import {createPurchase, type Purchase} from '../../src/services/purchase';
import {unsafePurchase} from './unsafe-purchase';

const run = promisify(execFile);
const TRIALS = 20;
const dirs: string[] = [];
afterAll(async () => { for (const d of dirs) await rm(d, {recursive: true, force: true}); });

type Outcome = {overselling: number; partial: number; correct: number};

async function localDb(schema: 'unsafe' | 'approved') {
  const dir = await mkdtemp(join(tmpdir(), `bookstore-negative-${schema}-`));
  dirs.push(dir);
  const config = join(dir, 'wrangler.json');
  await writeFile(config, JSON.stringify({name: 'negative-control', compatibility_date: '2025-11-15',
    d1_databases: [{binding: 'DB', database_name: 'negative', database_id: '00000000-0000-0000-0000-000000000003',
      migrations_dir: resolve('migrations')}]}));
  const args = schema === 'unsafe'
    ? ['d1', 'execute', 'DB', `--command=${await readFile('tests/fixtures/unsafe-schema.sql', 'utf8')}`] // not --file, see scripts/test-integration.mjs
    : ['d1', 'migrations', 'apply', 'DB'];
  await run(process.execPath, [resolve('node_modules/wrangler/bin/wrangler.js'), ...args, '--local', '--config', config,
    '--persist-to', join(dir, 'state')], {cwd: dir, env: {...process.env, CI: 'true', WRANGLER_SEND_METRICS: 'false'}});
  if (schema === 'approved') {
    // Categories are seed data, not migration data.
    await run(process.execPath, [resolve('node_modules/wrangler/bin/wrangler.js'), 'd1', 'execute', 'DB', '--command',
      "INSERT INTO categories (id, name) VALUES (1, 'Fixture')", '--local', '--config', config, '--persist-to', join(dir, 'state')],
      {cwd: dir, env: {...process.env, CI: 'true', WRANGLER_SEND_METRICS: 'false'}});
  }
  return getPlatformProxy<{DB: D1Database}>({configPath: config, persist: {path: join(dir, 'state', 'v3')}});
}

async function experiment(schema: 'unsafe' | 'approved', buy: (db: D1Database, p: Purchase) => Promise<unknown>): Promise<Outcome> {
  const {env, dispose} = await localDb(schema);
  const db = env.DB;
  const outcome: Outcome = {overselling: 0, partial: 0, correct: 0};
  try {
    for (let t = 0; t < TRIALS; t++) {
      const tag = crypto.randomUUID();
      const book = await db.prepare(`INSERT INTO books (category_id, title, author, isbn, price_cents, stock)
        VALUES (1, 'Last Copy', 'Fixture', ?, 3000, 1) RETURNING id`).bind(tag).first<{id: number}>();
      const a = await db.prepare('INSERT INTO customers (email, name) VALUES (?, ?) RETURNING id').bind(`${tag}-a@example.com`, 'A').first<{id: number}>();
      const b = await db.prepare('INSERT INTO customers (email, name) VALUES (?, ?) RETURNING id').bind(`${tag}-b@example.com`, 'B').first<{id: number}>();
      const keys = [crypto.randomUUID(), crypto.randomUUID()];
      await Promise.all([
        buy(db, {customerId: a!.id, bookId: book!.id, qty: 1, requestKey: keys[0]}),
        buy(db, {customerId: b!.id, bookId: book!.id, qty: 1, requestKey: keys[1]}),
      ]);
      const s = await db.prepare(`SELECT
          (SELECT stock FROM books WHERE id = ?1) AS stock,
          (SELECT COUNT(*) FROM orders WHERE request_key IN (?2, ?3)) AS orders,
          (SELECT COUNT(*) FROM order_items WHERE book_id = ?1) AS items,
          (SELECT COUNT(*) FROM order_events e JOIN orders o ON o.id = e.order_id WHERE o.request_key IN (?2, ?3)) AS events`)
        .bind(book!.id, keys[0], keys[1]).first<{stock: number; orders: number; items: number; events: number}>();
      const oversold = s!.stock < 0 || s!.items > 1;
      const partial = s!.orders !== s!.items || s!.orders !== s!.events;
      if (oversold) outcome.overselling++;
      if (partial) outcome.partial++;
      if (s!.stock === 0 && s!.orders === 1 && s!.items === 1 && s!.events === 1) outcome.correct++;
    }
  } finally {
    await dispose();
  }
  return outcome;
}

const report: Record<string, Outcome> = {};
describe(`Negative controls: ${TRIALS} independent trials per experiment`, () => {
  it('A. unsafe purchase without CHECK: the concurrency check detects overselling', async () => {
    report.A = await experiment('unsafe', unsafePurchase);
    console.log('A. Unsafe - without CHECK', report.A);
    expect(report.A.overselling).toBeGreaterThan(0);
  }, 120_000);

  it('B. unsafe purchase with CHECK: no negative stock, but partial orders are possible', async () => {
    report.B = await experiment('approved', unsafePurchase);
    console.log('B. Unsafe - with CHECK', report.B);
    expect(report.B.overselling).toBe(0);
  }, 120_000);

  it('C. CHECK + atomic batch (real createPurchase): no overselling, no partial writes', async () => {
    report.C = await experiment('approved', createPurchase);
    console.log('C. Safe - CHECK + Batch', report.C);
    expect(report.C).toEqual({overselling: 0, partial: 0, correct: TRIALS});
    console.table(report);
  }, 120_000);
});
