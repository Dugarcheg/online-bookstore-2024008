// specs/002-purchase AC-UI-04 / FR-UI-05 (task T009).
import {render, screen} from '@testing-library/react';
import {expect, it} from 'vitest';
import {OrderReceipt} from '../../client/components/OrderReceipt';

it('shows the Worker receipt values, including the purchase-time price', () => {
  render(<OrderReceipt receipt={{orderId: 101, bookId: 1, qty: 3, unitPriceCents: 2999, totalCents: 8997}} />);
  const receipt = screen.getByRole('region', {name: 'Order receipt'});
  expect(receipt).toHaveTextContent('Order ID: 101');
  expect(receipt).toHaveTextContent('Book ID: 1');
  expect(receipt).toHaveTextContent('Quantity: 3');
  expect(receipt).toHaveTextContent('Unit Price: $29.99');
  expect(receipt).toHaveTextContent('Total: $89.97');
});
