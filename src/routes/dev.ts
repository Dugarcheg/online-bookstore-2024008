// POST /api/dev/reindex : development-only vector indexing, specs/003-events-recommendation FR-SEM-02 (task T307).
// Enabled only when DEV_ROUTES and WRITES_ENABLED are exactly "true" (set in .dev.vars, never committed).
import {apiError, writesAllowed} from '../http';
import {indexBooks} from '../services/index-books';
import {depsFromEnv, type AiDeps} from './semantic';

export async function reindexRoute(env: Env, deps: AiDeps = depsFromEnv(env)): Promise<Response> {
  if (!writesAllowed(env.DEV_ROUTES) || !writesAllowed(env.WRITES_ENABLED)) return apiError(404, 'NOT_FOUND', 'API route not found.');
  try {
    const indexed = await indexBooks(env.DB, deps.ai, deps.vectors);
    return Response.json({indexed}, {headers: {'Cache-Control': 'no-store'}});
  } catch (err) {
    console.error('Reindex failed', err instanceof Error ? err.name : 'unknown');
    return apiError(503, 'DEPENDENCY_UNAVAILABLE', 'Indexing failed.');
  }
}
