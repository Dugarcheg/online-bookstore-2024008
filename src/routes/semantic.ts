// GET /api/books/semantic?q= : specs/003-events-recommendation FR-SEM-03, FR-SEM-04 (task T308), AC-SEM-01, AC-SEM-02.
import {apiError} from '../http';
import {aiFromEnv, vectorsFromEnv, type AiPort, type VectorPort} from '../services/ai';
import {MAX_QUERY_LENGTH, minScoreFrom, retrieveBooks} from '../services/retrieval';
import {aiRateLimit} from './ai-guard';

export type AiDeps = {ai: AiPort; vectors: VectorPort};
export const depsFromEnv = (env: Env): AiDeps => ({ai: aiFromEnv(env), vectors: vectorsFromEnv(env)});

export async function semanticSearch(request: Request, env: Env, deps: AiDeps = depsFromEnv(env)): Promise<Response> {
  const query = new URL(request.url).searchParams.get('q')?.trim() ?? '';
  if (!query || query.length > MAX_QUERY_LENGTH) return apiError(400, 'INVALID_INPUT', 'Enter a valid search query (1-500 characters).');
  const limited = await aiRateLimit(request, env);
  if (limited) return limited;
  try {
    const books = await retrieveBooks(env.DB, deps.ai, deps.vectors, query, minScoreFrom(env.SEMANTIC_MIN_SCORE));
    return Response.json({books}, {headers: {'Cache-Control': 'no-store'}});
  } catch (err) {
    console.error('Semantic search failed', err instanceof Error ? err.name : 'unknown');
    return apiError(503, 'DEPENDENCY_UNAVAILABLE', 'Semantic search is currently unavailable.');
  }
}
