// Row types for the six common tables (specs/001-catalog-search/data-model.md, task T007).
// Money is stored as integer cents.

export interface Category {
  id: number;
  name: string;
  description: string | null;
  created_at: string;
}

export interface Book {
  id: number;
  category_id: number;
  title: string;
  author: string;
  description: string | null;
  isbn: string | null;
  price_cents: number;
  stock: number;
  published_date: string | null;
  created_at: string;
  updated_at: string;
}

export type BookSummary = Pick<Book, 'id' | 'title' | 'author' | 'price_cents' | 'stock' | 'category_id'>;

export interface Customer {
  id: number;
  email: string;
  name: string;
  created_at: string;
}

export type OrderStatus = 'pending' | 'paid' | 'shipped' | 'cancelled' | 'refunded';

export interface Order {
  id: number;
  customer_id: number;
  total_cents: number;
  status: OrderStatus;
  request_key: string;
  created_at: string;
  updated_at: string;
}

export interface OrderItem {
  id: number;
  order_id: number;
  book_id: number;
  quantity: number;
  unit_price_cents: number;
}

export type OrderEventType =
  | 'created'
  | 'paid'
  | 'shipped'
  | 'cancelled'
  | 'refunded'
  | 'stock_reserved'
  | 'stock_released';

export interface OrderEvent {
  id: number;
  order_id: number;
  event_type: OrderEventType;
  payload: string | null;
  created_at: string;
}
