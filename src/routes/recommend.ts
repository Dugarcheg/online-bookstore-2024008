// POST /api/recommendations : specs/003-events-recommendation FR-RAG-01..03 (task T310), AC-RAG-01..03.
import {apiError} from '../http';
import {MAX_QUERY_LENGTH, minScoreFrom} from '../services/retrieval';
import {recommendBooks} from '../services/recommendation';
import {aiRateLimit} from './ai-guard';
import {depsFromEnv, type AiDeps} from './semantic';

export async function recommendationRoute(request: Request, env: Env, deps: AiDeps = depsFromEnv(env)): Promise<Response> {
  const body = await request.json().catch(() => null) as {question?: unknown} | null;
  const question = typeof body?.question === 'string' ? body.question.trim() : '';
  if (!question || question.length > MAX_QUERY_LENGTH) return apiError(400, 'INVALID_INPUT', 'Enter a valid question (1-500 characters).');
  const limited = await aiRateLimit(request, env);
  if (limited) return limited;
  try {
    const result = await recommendBooks(env.DB, deps.ai, deps.vectors, question, minScoreFrom(env.SEMANTIC_MIN_SCORE));
    return Response.json(result, {headers: {'Cache-Control': 'no-store'}});
  } catch (err) {
    console.error('Recommendation failed', err instanceof Error ? err.name : 'unknown');
    return apiError(503, 'DEPENDENCY_UNAVAILABLE', 'AI recommendation is unavailable.');
  }
}
