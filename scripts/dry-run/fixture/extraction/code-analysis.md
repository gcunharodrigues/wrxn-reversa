# Code analysis

## orders (`src/orders.js`)

- 🟢 CONFIRMED `createOrder(customerId, items, coupon)`: sums `price * qty`, applies the coupon discount, stores the order with status `open`, logs with `console.log`.
- 🟢 CONFIRMED `cancelOrder(id)`: throws `not found` for an unknown id and `cannot cancel shipped order` for a shipped order; otherwise sets status `cancelled`.
- 🟡 INFERRED An empty `items` list creates an order with total 0.

## server (`src/server.js`)

- 🟢 CONFIRMED `POST /orders` and `POST /orders/cancel/<id>`; any other route answers 404. The port is the constant 3000. Errors thrown by the rules are not caught.
