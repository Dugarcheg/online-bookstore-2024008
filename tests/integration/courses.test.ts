// specs/004-university-textbook-store: AC-EXT-01..05 (individual extension, M:N). Task T313.
// Real local Worker (read-only) and real local D1 seeded with sql/seed.sql + sql/seed-extension.sql.
import {describe, expect, it} from 'vitest';
import {d1, readBase} from '../fixtures/purchase-fixtures';

const get = (path: string) => fetch(`${readBase}${path}`);
type CourseBook = {id: number; title: string; author: string; priceCents: number; stock: number; required: number};

describe('University Textbook Store', () => {
  it('GET /api/courses lists courses ordered by code', async () => {
    const r = await get('/api/courses');
    expect(r.status).toBe(200);
    const {courses} = await r.json() as {courses: {id: number; courseCode: string; courseName: string}[]};
    expect(courses.map(c => c.courseCode)).toEqual(['CS201', 'DB301', 'EMPTY100', 'SE301']);
    expect(courses.find(c => c.id === 1)).toEqual({id: 1, courseCode: 'DB301', courseName: 'Database Theory and Application'});
  });

  it('AC-EXT-01 / AC-EXT-04: ?all=true returns exactly the linked books, equal to the SQL JOIN', async () => {
    const r = await get('/api/courses/1/books?all=true');
    expect(r.status).toBe(200);
    const {books} = await r.json() as {books: CourseBook[]};
    const [sql] = await d1(`SELECT b.id, b.title, b.author, b.price_cents AS priceCents, b.stock, cb.required
      FROM course_books cb JOIN books b ON b.id = cb.book_id WHERE cb.course_id = 1 ORDER BY b.id`, 'read');
    expect(books).toEqual(sql);
    expect(books.map(b => [b.id, b.required])).toEqual([[1, 1], [3, 0], [7, 1]]);
  });

  it('AC-EXT-02: one book appears in several courses', async () => {
    const one = (await (await get('/api/courses/1/books?all=true')).json() as {books: CourseBook[]}).books.map(b => b.id);
    const two = (await (await get('/api/courses/2/books?all=true')).json() as {books: CourseBook[]}).books.map(b => b.id);
    expect(one).toContain(3);
    expect(two).toContain(3);
    expect(two).toEqual([3, 14, 17]);
  });

  it('AC-EXT-06 (CHG-006): default shows required textbooks only; any value other than all=true keeps the default', async () => {
    const ids = async (q: string) => ((await (await get(`/api/courses/1/books${q}`)).json()) as {books: CourseBook[]}).books.map(b => [b.id, b.required]);
    expect(await ids('')).toEqual([[1, 1], [7, 1]]);
    expect(await ids('?all=false')).toEqual([[1, 1], [7, 1]]);
    expect(await ids('?all=1')).toEqual([[1, 1], [7, 1]]);
    expect(await ids('?all=true')).toEqual([[1, 1], [3, 0], [7, 1]]);
  });

  it('Step 7 fault exercise (instructor-seeded, not an observed agent error): category_id is not a course', async () => {
    // Incorrect AI assumption "course = book category": SELECT * FROM books WHERE category_id = 1
    const [byCategory] = await d1('SELECT id FROM books WHERE category_id = 1 ORDER BY id', 'read');
    const api = ((await (await get('/api/courses/1/books?all=true')).json()) as {books: CourseBook[]}).books.map(b => b.id);
    expect(byCategory.map(r => r.id)).not.toEqual(api);   // the wrong query returns 12 category-1 books, not 3 textbooks
    expect(byCategory.length).toBeGreaterThan(api.length);
    expect(api).toEqual([1, 3, 7]);                        // corrected query uses the course_books junction table
  });

  it('AC-EXT-03: a duplicate course-book pair is rejected by the primary key, still one row', async () => {
    await expect(d1('INSERT INTO course_books (course_id, book_id, required) VALUES (1, 1, 0)', 'read')).rejects.toThrow();
    const [[row]] = await d1('SELECT COUNT(*) AS n FROM course_books WHERE course_id = 1 AND book_id = 1', 'read');
    expect(row).toEqual({n: 1});
  });

  it('constraints: required must be 0 or 1; links must reference existing rows', async () => {
    await expect(d1('INSERT INTO course_books (course_id, book_id, required) VALUES (4, 2, 2)', 'read')).rejects.toThrow();
    await expect(d1('INSERT INTO course_books (course_id, book_id, required) VALUES (4, 99999, 1)', 'read')).rejects.toThrow();
    await expect(d1("INSERT INTO courses (course_code, course_name) VALUES ('DB301', 'Duplicate code')", 'read')).rejects.toThrow();
  });

  it('boundary: an existing course without books returns an empty list, not 404', async () => {
    const r = await get('/api/courses/4/books?all=true');
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({books: []});
  });

  it('AC-EXT-05: unknown course -> 404 COURSE_NOT_FOUND; malformed id -> 400', async () => {
    const r = await get('/api/courses/99999/books');
    expect(r.status).toBe(404);
    expect(await r.json()).toEqual({error: {code: 'COURSE_NOT_FOUND', message: 'Course not found.'}});
    for (const bad of ['abc', '0', '1.5', '-1']) expect((await get(`/api/courses/${bad}/books`)).status).toBe(400);
  });
});
