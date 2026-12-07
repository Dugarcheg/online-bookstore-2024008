-- Seed data for local development and tests (Lab 1 Step 6, task T006).
-- Test data only: fictional books, test@example.com customer, no payment data.
-- 13 books match "database" (title or author), more than the search limit of 10 (AC-SEARCH-04).
-- Book 12 matches "database" in both title and author (FR-012, no duplicates).
-- Book 4 has a lowercase title to show case-insensitive search (AC-SEARCH-02).
-- Each statement ends with ";" at the end of a line; values contain no ";".

INSERT INTO categories (id, name, description) VALUES
  (1, 'Databases', 'Relational and non-relational database books'),
  (2, 'Programming', 'Programming languages and software development'),
  (3, 'Computer Science', 'Algorithms, networks and general computer science');

INSERT INTO books (id, category_id, title, author, description, isbn, price_cents, stock, published_date) VALUES
  (1, 1, 'Database Basics', 'Anna Lee', 'Introductory text on relational databases.', '9780000000011', 3500, 12, '2021-03-01'),
  (2, 1, 'Advanced Database Systems', 'Brian Kim', 'Query processing, transactions and recovery.', '9780000000028', 5900, 5, '2022-09-15'),
  (3, 1, 'Relational Database Design', 'Carla Diaz', 'Normalization from 1NF to BCNF.', '9780000000035', 4200, 8, '2020-01-20'),
  (4, 1, 'database tuning handbook', 'Dmitri Ivanov', 'Indexes, query plans and performance.', '9780000000042', 3900, 0, '2019-06-10'),
  (5, 1, 'Distributed Database Patterns', 'Elena Petrova', 'Replication, sharding and consistency.', '9780000000059', 6100, 3, '2023-02-11'),
  (6, 1, 'Database Security in Practice', 'Farid Khan', 'Access control and SQL injection defence.', '9780000000066', 4500, 7, '2022-04-05'),
  (7, 1, 'SQL for Database Beginners', 'Grace Ho', 'First steps with SELECT and JOIN.', '9780000000073', 2900, 20, '2018-11-30'),
  (8, 1, 'NoSQL vs Relational Database', 'Hiro Tanaka', 'Choosing a data store.', '9780000000080', 3300, 4, '2021-08-08'),
  (9, 1, 'Graph Database Modeling', 'Ines Silva', 'Nodes, edges and graph queries.', '9780000000097', 4700, 6, '2023-05-19'),
  (10, 1, 'Database Migrations at Scale', 'Jamal Brown', 'Evolving schemas safely.', '9780000000103', 5200, 2, '2024-01-12'),
  (11, 2, 'Practical Data Engineering', 'Database Research Group', 'Pipelines and batch processing.', '9780000000110', 5500, 9, '2024-07-01'),
  (12, 1, 'Database Recipes', 'The Database Team', 'Short solutions to common database tasks.', '9780000000127', 3100, 15, '2022-12-01'),
  (13, 1, 'Time-Series Database Guide', 'Liam Chen', 'Storing metrics and events.', '9780000000134', 4900, 1, '2025-03-03'),
  (14, 2, 'Clean TypeScript', 'Mia Wong', 'Readable and testable TypeScript.', '9780000000141', 3700, 10, '2024-10-10'),
  (15, 3, 'Networks Explained', 'Noah Park', 'From packets to HTTP.', '9780000000158', 4100, 6, '2020-05-05'),
  (16, 3, 'Algorithms Illustrated', 'Olga Smirnova', 'Sorting, searching and graphs.', '9780000000165', 4400, 11, '2021-02-14'),
  (17, 2, 'Cloud Computing Basics', 'Pavel Orlov', 'Serverless and edge platforms.', '9780000000172', 3600, 0, '2025-09-09');

INSERT INTO customers (id, email, name) VALUES
  (1, 'test@example.com', 'Test Customer');

INSERT INTO orders (id, customer_id, total_cents, status, request_key) VALUES
  (1, 1, 7000, 'paid', 'seed-order-0001');

INSERT INTO order_items (id, order_id, book_id, quantity, unit_price_cents) VALUES
  (1, 1, 1, 2, 3500);

INSERT INTO order_events (id, order_id, event_type, payload) VALUES
  (1, 1, 'created', '{"source":"seed"}'),
  (2, 1, 'paid', '{"source":"seed"}');
