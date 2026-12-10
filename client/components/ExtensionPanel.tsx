import {useEffect, useState} from 'react';
import {getCourseBooks, getCourses} from '../api';
import {formatPrice} from '../format';
import type {Course, CourseBook} from '../types';

// specs/004-university-textbook-store User Story 1, AC-EXT-01, AC-EXT-04 (task T313).
type Props = {onSelectBook: (id: number) => void};

export function ExtensionPanel({onSelectBook}: Props) {
  const [courses, setCourses] = useState<Course[]>([]);
  const [selectedCourse, setSelectedCourse] = useState('');
  const [books, setBooks] = useState<CourseBook[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [courseError, setCourseError] = useState('');
  const [coursesLoading, setCoursesLoading] = useState(true);
  // CHG-006 / AC-EXT-06: required textbooks by default.
  const [showAll, setShowAll] = useState(false);

  // Course list: once, on mount.
  useEffect(() => {
    const controller = new AbortController();
    getCourses(controller.signal)
      .then(result => { if (!controller.signal.aborted) setCourses(result.courses); })
      .catch(() => { if (!controller.signal.aborted) setCourseError('Could not load courses.'); })
      .finally(() => { if (!controller.signal.aborted) setCoursesLoading(false); });
    return () => controller.abort();
  }, []);

  // Textbooks: whenever the selected course changes; the previous request is cancelled.
  useEffect(() => {
    setBooks([]); setError('');
    if (!selectedCourse) { setLoading(false); return; }
    const controller = new AbortController();
    setLoading(true);
    getCourseBooks(Number(selectedCourse), controller.signal, showAll)
      .then(result => { if (!controller.signal.aborted) setBooks(result.books); })
      .catch(() => { if (!controller.signal.aborted) setError('Could not load textbooks.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [selectedCourse, showAll]);

  return <section aria-labelledby="courses-title">
    <h2 id="courses-title">University Textbook Store</h2>
    <label htmlFor="course-select">Select Course</label>
    <select id="course-select" value={selectedCourse} disabled={coursesLoading} onChange={e => setSelectedCourse(e.target.value)}>
      <option value="">Choose a course</option>
      {courses.map(course => <option key={course.id} value={course.id}>{course.courseCode} - {course.courseName}</option>)}
    </select>
    <label>
      <input type="checkbox" checked={showAll} onChange={e => setShowAll(e.target.checked)} />
      Show all textbooks
    </label>
    <div role="status">
      {coursesLoading && <p>Loading courses...</p>}
      {courseError && <p className="error">{courseError}</p>}
      {!coursesLoading && !courseError && courses.length === 0 && <p>No courses available.</p>}
      {loading && <p>Loading textbooks...</p>}
      {error && <p className="error">{error}</p>}
      {selectedCourse && !loading && !error && books.length === 0 && <p>{showAll ? 'No linked textbooks.' : 'No required textbooks.'}</p>}
    </div>
    {books.map(book => <article key={book.id} className="card">
      <h3>{book.title}</h3>
      <p>{book.author}</p>
      <p>{book.required === 1 ? 'Required' : 'Optional'}</p>
      <p>Price: {formatPrice(book.priceCents)}</p>
      <p>Stock: {book.stock}</p>
      <button type="button" onClick={() => onSelectBook(book.id)}>View Book</button>
    </article>)}
  </section>;
}
