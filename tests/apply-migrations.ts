// Task T011a: apply migrations/0001_initial.sql and sql/seed.sql to the test D1.
import { applyD1Migrations } from 'cloudflare:test';
import { env } from 'cloudflare:workers';

const testEnv = env as unknown as {
  DB: D1Database;
  TEST_MIGRATIONS: Parameters<typeof applyD1Migrations>[1];
  TEST_SEED: string[];
};

await applyD1Migrations(testEnv.DB, testEnv.TEST_MIGRATIONS);

const row = await testEnv.DB.prepare('SELECT COUNT(*) AS n FROM categories').first<{ n: number }>();
if (!row || row.n === 0) {
  await testEnv.DB.batch(testEnv.TEST_SEED.map((sql) => testEnv.DB.prepare(sql)));
}
