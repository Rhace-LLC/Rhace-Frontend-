import { describe, expect, it } from 'vitest';
import { renderToStaticMarkup } from 'react-dom/server';
import ReservationOrders from './ReservationOrders';
import type { OrderDto } from '../types';

const line = (name: string, itemType: string, lineTotal: number) =>
  ({ _id: name, name, itemType, quantity: 1, lineTotal, addons: [] }) as never;

const order = (id: string, lines: unknown[], total: number, status = 'placed'): OrderDto =>
  ({ _id: id, status, currency: 'NGN', total, lines, createdAt: '2026-03-01T10:00:00Z' }) as unknown as OrderDto;

describe('ReservationOrders', () => {
  it('titles the list and labels each order by what it is', () => {
    const html = renderToStaticMarkup(
      <ReservationOrders
        orders={[
          order('o1', [line('Jollof rice', 'dish', 5000)], 5000),
          order('o2', [line('Gym', 'hotel_service', 0), line('In house spa', 'hotel_service', 40000), line('Yoga Classes', 'hotel_service', 50000)], 90000),
          order('o3', [line('Red wine', 'drink', 12000)], 12000, 'delivered'),
        ]}
      />
    );
    expect(html).toContain('All orders and service requests');
    expect(html).toContain('Food order');
    expect(html).toContain('Drink order');
    expect(html).toContain('Service request');
    expect(html).not.toContain('Pre-ordered food');
    expect(html).toContain('5 items');
  });

  it('never calls a spa or gym booking a food order', () => {
    const html = renderToStaticMarkup(<ReservationOrders orders={[order('o2', [line('In house spa', 'hotel_service', 40000)], 40000)]} />);
    expect(html).toContain('Service request');
    expect(html).not.toContain('Food order');
  });

  it('shows nothing when there are no lines', () => {
    expect(renderToStaticMarkup(<ReservationOrders orders={[order('o', [], 0)]} />)).toBe('');
  });
});
