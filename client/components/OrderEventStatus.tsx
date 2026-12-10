import {useState} from 'react';
import {getOrderStatus} from '../api';
import type {OrderStatus} from '../types';

// specs/003-events-recommendation FR-UI-08, AC-UI-06, AC-EVT-05 (task T305).
// requestKey is the original key of the successful purchase; it is sent only in the X-Request-Key header.
type Props = {orderId: number; requestKey: string};

export function OrderEventStatus({orderId, requestKey}: Props) {
  const [status, setStatus] = useState<'unknown' | OrderStatus | 'unavailable'>('unknown');
  const [busy, setBusy] = useState(false);

  async function refreshStatus() {
    setBusy(true);
    try {
      const result = await getOrderStatus(orderId, requestKey);
      setStatus(result.status);
    } catch {
      setStatus('unavailable');
    } finally {
      setBusy(false);
    }
  }

  return <section className="order-status" aria-label="Order processing status">
    <h3>Order #{orderId}</h3>
    <p role="status">{busy ? 'Checking status...' : `Processing status: ${status}`}</p>
    <button type="button" onClick={refreshStatus} disabled={busy}>Refresh Order Status</button>
  </section>;
}
