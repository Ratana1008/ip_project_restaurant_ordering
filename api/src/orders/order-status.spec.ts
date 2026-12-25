import { ACTIVE_STATUSES, nextStatus } from './order-status.js';

describe('order status', () => {
  it('moves pending, preparing, ready, completed in that order', () => {
    expect(nextStatus('pending')).toBe('preparing');
    expect(nextStatus('preparing')).toBe('ready');
    expect(nextStatus('ready')).toBe('completed');
  });

  it('has no next step after completed, or for a cancelled order', () => {
    expect(nextStatus('completed')).toBeNull();
    expect(nextStatus('cancelled')).toBeNull();
  });

  it('shows the chef only orders that still need work', () => {
    expect(ACTIVE_STATUSES).toEqual(['pending', 'preparing', 'ready']);
  });
});
