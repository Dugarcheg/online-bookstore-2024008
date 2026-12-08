// Category list handler (task T016).
import { selectAllCategories } from '../db/queries';

export async function listCategories(env: Env): Promise<Response> {
  return Response.json(await selectAllCategories(env.DB));
}
