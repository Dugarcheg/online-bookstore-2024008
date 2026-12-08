import type {Receipt} from '../types';
import {formatPrice} from '../format';
// specs/002-purchase FR-UI-05 (AC-UI-04): only values returned by the Worker (purchase-time price).
export function OrderReceipt({receipt}: {receipt: Receipt}) {
  return <section className="receipt" aria-label="Order receipt">
    <h3>Purchase Successful</h3>
    <p>Order ID: {receipt.orderId}</p>
    <p>Book ID: {receipt.bookId}</p>
    <p>Quantity: {receipt.qty}</p>
    <p>Unit Price: {formatPrice(receipt.unitPriceCents)}</p>
    <p>Total: {formatPrice(receipt.totalCents)}</p>
  </section>;
}
