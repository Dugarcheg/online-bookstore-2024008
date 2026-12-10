// Vector indexing of D1 books: specs/003-events-recommendation FR-SEM-02 (task T307).
// Runs only through the dev route (src/routes/dev.ts). Vector id = String(books.id).
import type {AiPort, VectorPort} from './ai';

export const bookText = (b: {title: string; author: string; description: string | null}) =>
  [b.title, b.author, b.description ?? ''].join('. ');

export async function indexBooks(db: D1Database, ai: AiPort, vectors: VectorPort): Promise<number> {
  const {results} = await db.prepare('SELECT id, title, author, description FROM books ORDER BY id')
    .all<{id: number; title: string; author: string; description: string | null}>();
  // Small classroom dataset: batches of 50 texts per embedding call.
  for (let i = 0; i < results.length; i += 50) {
    const chunk = results.slice(i, i + 50);
    const values = await ai.embed(chunk.map(bookText));
    await vectors.upsert(chunk.map((b, j) => ({id: String(b.id), values: values[j]})));
  }
  return results.length;
}
