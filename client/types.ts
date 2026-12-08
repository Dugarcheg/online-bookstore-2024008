// UI types (camelCase). client/api.ts converts the API's snake_case rows (FR-UI-03).
export type Book = {id: number; title: string; author: string; priceCents: number; stock: number; categoryId: number; description?: string | null; isbn?: string | null; publishedDate?: string | null};
export type Category = {id: number; name: string; description?: string | null};
export type Purchase = {customerId: number; bookId: number; qty: number; requestKey: string};
export type Receipt = {orderId: number; bookId: number; qty: number; unitPriceCents: number; totalCents: number};
export type RankedBook = Book & {score: number};
export type Health = {status: 'ok'; d1: 1};
