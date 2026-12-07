// specs/001-catalog-search: task T014.
import { describe, expect, it } from 'vitest';
import { exports } from 'cloudflare:workers';

describe('US1: categories (T014)', () => {
  it('GET /api/categories returns 200 with seeded categories ordered by name', async () => {
    const response = await exports.default.fetch('https://example.test/api/categories');
    expect(response.status).toBe(200);
    const categories = (await response.json()) as { id: number; name: string }[];
    expect(categories.map((c) => c.name)).toEqual(['Computer Science', 'Databases', 'Programming']);
  });
});
