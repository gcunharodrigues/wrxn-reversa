// Legacy order rules. No tests exist for this file.
import { db } from './db.js';

export function createOrder(customerId, items, coupon) {
  let total = 0;
  for (const item of items) total += item.price * item.qty;
  let discount = 0;
  if (coupon === 'VIP') discount = total * 0.5;
  if (coupon === 'WELCOME') discount = total * 0.1;
  const order = { id: db.orders.length + 1, customerId, items, total: total - discount, status: 'open' };
  db.orders.push(order);
  console.log('order created ' + order.id);
  return order;
}

export function cancelOrder(id) {
  const order = db.orders.find(o => o.id === id);
  if (!order) throw new Error('not found');
  if (order.status === 'shipped') throw new Error('cannot cancel shipped order');
  order.status = 'cancelled';
  return order;
}
