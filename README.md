# Uniblox E-Commerce Backend API

A lightweight e-commerce backend built with **Node.js**, **TypeScript**, and **Express**. Uses an in-memory data store and features a configurable nth-order discount system.

## Quick Start

### Prerequisites
- Node.js ≥ 18
- npm ≥ 9

### Install & Run

```bash
# Install dependencies
npm install

# Start the dev server (ts-node)
npm run dev

# Or build and run the compiled JS
npm run build
npm start
```

The server starts on `http://localhost:3000` by default.

### Run Tests

```bash
npm test
```

---

## API Endpoints

### User APIs

#### 1. `POST /cart/add` — Add item to cart

```bash
curl -X POST http://localhost:3000/cart/add \
  -H "Content-Type: application/json" \
  -d '{"userId": "user-1", "itemId": "item-a", "price": 29.99, "quantity": 2}'
```

#### 2. `POST /checkout` — Checkout (with optional discount)

```bash
# Without discount
curl -X POST http://localhost:3000/checkout \
  -H "Content-Type: application/json" \
  -d '{"userId": "user-1"}'

# With discount code
curl -X POST http://localhost:3000/checkout \
  -H "Content-Type: application/json" \
  -d '{"userId": "user-1", "discountCode": "DISCOUNT-XXXXXXXX"}'
```

### Admin APIs

#### 3. `POST /admin/discount/generate` — Generate discount code

Only succeeds when `totalOrders` is a non-zero multiple of `NTH_ORDER` (default: 5).

```bash
curl -X POST http://localhost:3000/admin/discount/generate
```

#### 4. `GET /admin/stats` — Store statistics

```bash
curl http://localhost:3000/admin/stats
```

**Response:**
```json
{
  "totalItemsPurchased": 7,
  "totalRevenue": 680,
  "totalDiscountAmount": 20,
  "discountCodes": [
    { "code": "DISCOUNT-A1B2C3D4", "used": true, "orderId": "..." }
  ]
}
```

---

## Configuration

Edit `src/store.ts` to change the discount constants:

| Constant           | Default | Description                                         |
|--------------------|---------|-----------------------------------------------------|
| `NTH_ORDER`        | 5       | Every nth order qualifies for a discount code        |
| `DISCOUNT_PERCENT` | 10      | Percentage discount applied when a valid code is used |

---

## Project Structure

```
├── src/
│   ├── index.ts         # Express server setup & entry point
│   ├── store.ts         # In-memory data store, types, config
│   ├── controllers.ts   # Business logic for all endpoints
│   └── routes.ts        # Route definitions
├── tests/
│   └── ecommerce.test.ts  # Jest unit tests
├── package.json
├── tsconfig.json
├── jest.config.js
├── README.md
├── DECISIONS.md
```
