// UI types (camelCase). client/api.ts converts the API's snake_case rows (FR-UI-03).
export type Book = {id: number; title: string; author: string; priceCents: number; stock: number; categoryId: number; description?: string | null; isbn?: string | null; publishedDate?: string | null};
export type Category = {id: number; name: string; description?: string | null};
export type Purchase = {customerId: number; bookId: number; qty: number; requestKey: string};
export type Receipt = {orderId: number; bookId: number; qty: number; unitPriceCents: number; totalCents: number};
// specs/003-events-recommendation: semantic search and RAG cards (camelCase from the Worker, values from D1).
export type BookSummary = {id: number; title: string; author: string; priceCents: number; stock: number; description?: string | null};
export type RankedBook = BookSummary & {score: number};
export type RecommendationResult = {answer: string; books: BookSummary[]};
export type OrderStatus = 'pending' | 'processed';
// specs/004-university-textbook-store.
export type Course = {id: number; courseCode: string; courseName: string};
export type CourseBook = BookSummary & {required: 0 | 1};
export type Health = {status: 'ok'; d1: 1};
