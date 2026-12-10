// University Textbook Store: specs/004-university-textbook-store FR-EXT-05..07 (task T313), AC-EXT-01..05.
import {apiError} from '../http';

export async function listCourses(env: Env): Promise<Response> {
  const {results} = await env.DB.prepare(
    'SELECT id, course_code AS courseCode, course_name AS courseName FROM courses ORDER BY course_code',
  ).all();
  return Response.json({courses: results});
}

// CHG-006 / AC-EXT-06: required textbooks by default; ?all=true returns every linked textbook.
export async function getCourseBooks(env: Env, rawId: string, url?: URL): Promise<Response> {
  const courseId = /^[1-9]\d{0,15}$/.test(rawId) ? Number(rawId) : NaN;
  if (!Number.isSafeInteger(courseId)) return apiError(400, 'INVALID_INPUT', 'Invalid course ID.');
  const course = await env.DB.prepare('SELECT id FROM courses WHERE id = ?').bind(courseId).first();
  if (!course) return apiError(404, 'COURSE_NOT_FOUND', 'Course not found.');
  const all = url?.searchParams.get('all') === 'true' ? 1 : 0;
  // M:N through the junction table course_books (not books.category_id: a category is not a course).
  const {results} = await env.DB.prepare(
    `SELECT b.id, b.title, b.author, b.price_cents AS priceCents, b.stock, cb.required
     FROM course_books cb
     JOIN books b ON b.id = cb.book_id
     WHERE cb.course_id = ? AND (? = 1 OR cb.required = 1)
     ORDER BY b.id`,
  ).bind(courseId, all).all();
  return Response.json({books: results});
}
