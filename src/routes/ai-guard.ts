// AI endpoint protection: specs/003-events-recommendation FR-SEC-01 (task T312), AC-SEC-01.
// Checked before any Workers AI call; on failure the AI is never reached.
import {apiError} from '../http';

export async function aiRateLimit(request: Request, env: Env): Promise<Response | null> {
  const limiter = env.AI_LIMITER as RateLimit | undefined;
  if (!limiter) return apiError(503, 'DEPENDENCY_UNAVAILABLE', 'AI services are not configured.');
  const key = request.headers.get('CF-Connecting-IP') ?? 'unknown-client';
  const {success} = await limiter.limit({key});
  return success ? null : apiError(429, 'RATE_LIMITED', 'Too many AI requests. Please try again later.');
}
