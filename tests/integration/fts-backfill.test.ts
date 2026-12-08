// specs/002-purchase: AC-FTS-02 backfill (TC-17). Task T003.
// Reproduces the real upgrade path: 0001 + seed first, then 0002/0003 on a separate fresh local D1.
import {execFile} from 'node:child_process';
import {cp, mkdtemp, readdir, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {promisify} from 'node:util';
import {afterAll, expect, it} from 'vitest';

const run = promisify(execFile);
let dir = '';
afterAll(async () => { if (dir) await rm(dir, {recursive: true, force: true}); });

it('books that existed before 0002_fts.sql are found after the migration (rebuild backfill)', async () => {
  dir = await mkdtemp(join(tmpdir(), 'bookstore-backfill-'));
  const migrations = join(dir, 'migrations');
  await cp('migrations', join(dir, 'all'), {recursive: true});
  await cp('migrations/0001_initial.sql', join(migrations, '0001_initial.sql'));
  await writeFile(join(dir, 'wrangler.json'), JSON.stringify({name: 'backfill', compatibility_date: '2025-11-15',
    d1_databases: [{binding: 'DB', database_name: 'backfill', database_id: '00000000-0000-0000-0000-000000000002', migrations_dir: 'migrations'}]}));
  const wrangler = (...args: string[]) => run(process.execPath, [resolve('node_modules/wrangler/bin/wrangler.js'), ...args,
    '--local', '--config', join(dir, 'wrangler.json'), '--persist-to', join(dir, 'state')],
    {cwd: dir, env: {...process.env, CI: 'true', WRANGLER_SEND_METRICS: 'false'}});
  await wrangler('d1', 'migrations', 'apply', 'DB');
  // --command instead of --file: see scripts/test-integration.mjs (wrangler 4.50.0 FileHandle error).
  await wrangler('d1', 'execute', 'DB', `--command=${await readFile('sql/seed.sql', 'utf8')}`);
  for (const f of await readdir(join(dir, 'all'))) if (f.endsWith('.sql')) await cp(join(dir, 'all', f), join(migrations, f));
  await wrangler('d1', 'migrations', 'apply', 'DB');
  const {stdout} = await wrangler('d1', 'execute', 'DB', '--json', '--command',
    `SELECT rowid AS id FROM books_fts WHERE books_fts MATCH '"database"' ORDER BY rowid;
     SELECT event_type, published_at IS NULL AS unpublished FROM order_events ORDER BY id;`);
  const [fts, events] = (JSON.parse(stdout.slice(stdout.indexOf('['))) as {results: unknown[]}[]).map(r => r.results);
  expect((fts as {id: number}[]).map(r => r.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13]);
  // 0003 copied the seeded outbox rows unchanged. (`wrangler d1 execute --json` prints NULL as "null", so test IS NULL.)
  expect(events).toEqual([{event_type: 'created', unpublished: 1}, {event_type: 'paid', unpublished: 1}]);
}, 60_000);
