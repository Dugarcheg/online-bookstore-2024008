import { describe, expect, it } from 'vitest';
import { exports } from 'cloudflare:workers';

describe('Worker basics', () => {
  it('GET /api/health returns health status', async () => {
    const response = await exports.default.fetch('https://example.test/api/health');
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      status: 'ok',
      service: 'online-bookstore',
      phase: 'starter',
    });
  });

  it('unknown route returns 404', async () => {
    const response = await exports.default.fetch('https://example.test/api/unknown');
    expect(response.status).toBe(404);
  });
});
