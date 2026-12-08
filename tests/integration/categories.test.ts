// specs/001-catalog-search: task T014.
import { describe, expect, it } from 'vitest';

const base = process.env.TEST_BASE_URL;
if (!base) throw new Error('Run npm run test:integration (isolated local Worker).');

describe('US1: categories (T014)', () => {
  it('GET /api/categories returns 200 with seeded categories ordered by name', async () => {
    const response = await fetch(`${base}/api/categories`);
    expect(response.status).toBe(200);
    const categories = (await response.json()) as { id: number; name: string }[];
    expect(categories.map((c) => c.name)).toEqual(['Computer Science', 'Databases', 'Programming']);
  });
});
