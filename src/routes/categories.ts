// Category list handler (task T016).
import { selectAllCategories } from '../db/queries';
import { ok } from '../utils/responses';

export async function listCategories(env: Env): Promise<Response> {
  return ok(await selectAllCategories(env.DB));
}
