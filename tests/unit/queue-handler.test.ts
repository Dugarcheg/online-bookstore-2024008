// specs/003-events-recommendation: FR-EVT-05/06 message handling (read-only guard, invalid messages). Task T314.
import {describe, expect, it} from 'vitest';
import {handleQueueBatch, isEventId} from '../../src/queue/consumer';
import type {OrderEventMessage} from '../../src/services/outbox';

function batch(bodies: unknown[]) {
  const log: string[] = [];
  const messages = bodies.map((body, i) => ({body, id: String(i), timestamp: new Date(), attempts: 1,
    ack: () => log.push(`ack ${i}`), retry: () => log.push(`retry ${i}`)}));
  return {log, batch: {queue: 'q', messages, retryAll: () => log.push('retryAll'), ackAll: () => log.push('ackAll')} as unknown as MessageBatch<OrderEventMessage>};
}

describe('queue handler', () => {
  it('read-only deployment retries the whole batch and touches no database', async () => {
    const {log, batch: b} = batch([{eventId: 1}]);
    await handleQueueBatch(b, {WRITES_ENABLED: 'false', DB: undefined} as unknown as Env);
    expect(log).toEqual(['retryAll']);
  });

  it('invalid message bodies are retried (then dead-lettered by the queue), never acked', async () => {
    const {log, batch: b} = batch([{eventId: 0}, {eventId: '1'}, null, {eventId: 1.5}]);
    await handleQueueBatch(b, {WRITES_ENABLED: 'true', DB: undefined} as unknown as Env);
    expect(log).toEqual(['retry 0', 'retry 1', 'retry 2', 'retry 3']);
  });

  it('isEventId accepts positive safe integers only', () => {
    expect([1, 42].every(isEventId)).toBe(true);
    expect([0, -1, 1.5, '1', null, Number.MAX_SAFE_INTEGER + 1].some(isEventId)).toBe(false);
  });
});
