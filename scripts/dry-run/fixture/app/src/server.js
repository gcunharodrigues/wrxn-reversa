import http from 'node:http';
import { createOrder, cancelOrder } from './orders.js';
const PORT = 3000;
http.createServer((req, res) => {
  if (req.method === 'POST' && req.url === '/orders') {
    let body = '';
    req.on('data', c => { body += c; });
    req.on('end', () => { const { customerId, items, coupon } = JSON.parse(body); res.end(JSON.stringify(createOrder(customerId, items, coupon))); });
  } else if (req.method === 'POST' && req.url.startsWith('/orders/cancel/')) {
    res.end(JSON.stringify(cancelOrder(Number(req.url.split('/').pop()))));
  } else { res.statusCode = 404; res.end('not found'); }
}).listen(PORT);
