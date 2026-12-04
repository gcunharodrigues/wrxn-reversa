# Architecture

🟢 CONFIRMED Node.js HTTP service, single process, no framework (`src/server.js`).
Components: `server` (HTTP routing, `src/server.js`), `orders` (order rules, `src/orders.js`), `db` (in-memory store, `src/db.js`).
`server` calls `orders`; `orders` calls `db`. There is no test suite and no configuration layer: the port is a constant.
