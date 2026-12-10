// Fakes for specs/003-events-recommendation FR-TEST-01: no remote Workers AI or Vectorize in automated tests.
// Fake book data is allowed here because these tests check Worker logic, not D1 integration.
import type {AiPort, ChatMessage, VectorMatch, VectorPort} from '../../src/services/ai';

export const vector384 = () => Array.from({length: 384}, (_, i) => (i % 7) / 10);

export function fakeAi(output: string | (() => string) = '[]', opts: {failEmbed?: boolean} = {}) {
  const calls = {embed: 0, generate: 0, messages: [] as ChatMessage[][]};
  const ai: AiPort = {
    async embed(texts) {
      calls.embed++;
      if (opts.failEmbed) throw new Error('AI down');
      return texts.map(() => vector384());
    },
    async generate(messages) {
      calls.generate++;
      calls.messages.push(messages);
      return typeof output === 'function' ? output() : output;
    },
  };
  return {ai, calls};
}

export function fakeVectors(matches: VectorMatch[], opts: {fail?: boolean} = {}) {
  const upserts: {id: string; values: number[]}[] = [];
  const vectors: VectorPort = {
    async query() { if (opts.fail) throw new Error('Vectorize down'); return matches; },
    async upsert(records) { upserts.push(...records); },
  };
  return {vectors, upserts};
}

type Row = {id: number; title: string; author: string; description: string | null; priceCents: number; stock: number};

/** Minimal in-memory D1 stand-in for `SELECT ... FROM books WHERE id = ?` (unit tests only). */
export function fakeBooksDb(rows: Row[]) {
  const books = new Map(rows.map(r => [r.id, {...r}]));
  const db = {
    prepare(sql: string) {
      return {
        bind(...args: unknown[]) {
          return {
            async first() {
              if (!/FROM books WHERE id = \?/.test(sql)) throw new Error(`unexpected SQL in fake: ${sql}`);
              return books.get(args[0] as number) ?? null;
            },
          };
        },
      };
    },
  };
  return {db: db as unknown as D1Database, books};
}
