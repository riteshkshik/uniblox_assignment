# Design Decisions

---

## Decision: State Management — In-Memory Storage Structure

**Context:** The application requires persistent-like storage for carts, orders, and discount codes without an external database.

**Options Considered:**
- Option A: Plain JavaScript objects (`{}`) as key-value stores with arrays for ordered data.
- Option B: ES6 `Map` for key-value lookups (carts, discount codes) and an `Array` for orders.

**Choice:** Option B — `Map` for carts and discount codes, `Array` for orders.

**Why:** `Map` provides O(1) key lookups with any string key (user IDs, discount codes) and cleaner iteration semantics compared to plain objects. An `Array` for orders preserves insertion order naturally, which is important for the nth-order discount logic that relies on `orders.length`. Using `let` bindings with a `resetStore()` function enables clean test isolation without complex teardown. This combination balances performance, readability, and testability.

---

## Decision: Discount Condition Tracking — How to Accurately Track the nth Order

**Context:** Every nth order across the entire store qualifies for a discount code. The system must track the global order count reliably and prevent duplicate code generation for the same milestone.

**Options Considered:**
- Option A: Maintain a separate counter variable that increments on each checkout.
- Option B: Derive the count directly from `orders.length`, since the orders array is the source of truth.

**Choice:** Option B — Derive from `orders.length`.

**Why:** A separate counter introduces the risk of desynchronization — if the counter and the array diverge (e.g., due to a bug or future refactor), the discount logic breaks silently. Using `orders.length` guarantees the count is always consistent with actual placed orders. The milestone-duplication guard (`alreadyGeneratedForMilestone >= expectedCodesAtThisMilestone`) prevents the admin from generating multiple codes for the same nth-order boundary, which is a critical business rule.

---

## Decision: Float/Currency Math — Handling Decimal Precision for Prices and Discounts

**Context:** JavaScript uses IEEE 754 floating-point arithmetic, which causes precision errors (e.g., `0.1 + 0.2 === 0.30000000000000004`). Financial calculations must be accurate.

**Options Considered:**
- Option A: Use a library like `decimal.js` or `dinero.js` for arbitrary-precision arithmetic.
- Option B: Use native `Math.round(value * 100) / 100` to round results to 2 decimal places.
- Option C: Store all values as integers (cents) and convert only for display.

**Choice:** Option B — `Math.round(value * 100) / 100` via a `roundCurrency()` helper.

**Why:** For this assignment's scope (no real money, no compounding interest), the native rounding approach is simple, dependency-free, and sufficient. It handles the common floating-point edge cases (e.g., `25.50 × 2 + 15.00 = 66.00`) correctly. A dedicated library would be overkill, and the cents-based approach would require conversion logic throughout the codebase with no practical benefit here. The `roundCurrency` helper centralizes the rounding logic, making it easy to swap in a more robust solution if requirements evolve.

---

## Decision: Project Architecture — Separation of Routes, Controllers, and Data Store

**Context:** The codebase must be clean, maintainable, and testable for a take-home assessment.

**Options Considered:**
- Option A: Single-file application with all logic in `index.ts`.
- Option B: Three-layer separation — `store.ts` (data), `controllers.ts` (business logic), `routes.ts` (HTTP routing), `index.ts` (server bootstrap).

**Choice:** Option B — Three-layer separation.

**Why:** This follows the Single Responsibility Principle and mirrors industry-standard patterns (MVC without the V). Each layer can be tested and modified independently: the store can be replaced with a real database without touching controllers, route paths can change without altering business logic, and controllers can be unit-tested by importing the store directly. The `index.ts` file exports the Express `app` object without starting the listener, enabling `supertest` to bind to it in tests without port conflicts — a critical testability concern.

---

## Decision: Validation Strategy — How to Validate Incoming Request Payloads

**Context:** API inputs must be validated before processing to prevent runtime errors and ensure data integrity.

**Options Considered:**
- Option A: Use a schema validation library like `zod`, `joi`, or `express-validator` with middleware.
- Option B: Inline manual validation in each controller function using type checks and early returns.

**Choice:** Option B — Inline manual validation with early returns.

**Why:** For four endpoints with simple payloads, a validation library adds a dependency and setup overhead that outweighs its benefits. Manual checks (`typeof`, truthiness, `Number.isInteger`) are explicit, readable, and produce clear error messages without learning a library-specific DSL. Each controller validates its own inputs at the top of the function, failing fast with a 400 response and a descriptive error message. This approach keeps the dependency footprint minimal and the code self-documenting. In a production system with dozens of endpoints and complex nested payloads, a schema library like `zod` would be the better choice.
