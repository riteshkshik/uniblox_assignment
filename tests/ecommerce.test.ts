import request from 'supertest';
import app from '../src/index';
import { resetStore, orders, NTH_ORDER } from '../src/store';

beforeEach(() => {
  resetStore();
});

// ---------------------------------------------------------------------------
// Helper: add an item to a user's cart
// ---------------------------------------------------------------------------
function addItem(userId: string, itemId: string, price: number, quantity: number) {
  return request(app)
    .post('/cart/add')
    .send({ userId, itemId, price, quantity });
}

// Helper: checkout for a user
function doCheckout(userId: string, discountCode?: string) {
  return request(app)
    .post('/checkout')
    .send({ userId, discountCode });
}

// Helper: generate discount code via admin API
function generateDiscount() {
  return request(app).post('/admin/discount/generate');
}

// Helper: place N orders for distinct users to reach a milestone
async function placeNOrders(n: number): Promise<void> {
  for (let i = 0; i < n; i++) {
    const userId = `user-${i}`;
    await addItem(userId, 'item-1', 100, 1);
    await doCheckout(userId);
  }
}

// ===========================================================================
// 1. Adding items to the cart
// ===========================================================================
describe('POST /cart/add', () => {
  it('should add a new item to the cart', async () => {
    const res = await addItem('user-1', 'item-a', 29.99, 2);

    expect(res.status).toBe(200);
    expect(res.body.cart).toHaveLength(1);
    expect(res.body.cart[0]).toMatchObject({
      itemId: 'item-a',
      price: 29.99,
      quantity: 2,
    });
  });

  it('should merge quantities when adding the same item again', async () => {
    await addItem('user-1', 'item-a', 10, 1);
    const res = await addItem('user-1', 'item-a', 10, 3);

    expect(res.status).toBe(200);
    expect(res.body.cart).toHaveLength(1);
    expect(res.body.cart[0].quantity).toBe(4);
  });

  it('should keep separate items distinct in the cart', async () => {
    await addItem('user-1', 'item-a', 10, 1);
    const res = await addItem('user-1', 'item-b', 20, 2);

    expect(res.status).toBe(200);
    expect(res.body.cart).toHaveLength(2);
  });

  it('should reject invalid input (missing userId)', async () => {
    const res = await request(app)
      .post('/cart/add')
      .send({ itemId: 'item-a', price: 10, quantity: 1 });

    expect(res.status).toBe(400);
    expect(res.body.error).toBeDefined();
  });
});

// ===========================================================================
// 2. Checkout without discount — correct total
// ===========================================================================
describe('POST /checkout (no discount)', () => {
  it('should calculate the correct total without a discount', async () => {
    await addItem('user-1', 'item-a', 25.50, 2);
    await addItem('user-1', 'item-b', 15.00, 1);

    const res = await doCheckout('user-1');

    expect(res.status).toBe(200);
    expect(res.body.order.totalBeforeDiscount).toBe(66);
    expect(res.body.order.discountApplied).toBe(0);
    expect(res.body.order.totalAfterDiscount).toBe(66);
    expect(res.body.order.discountCode).toBeNull();
  });

  it('should clear the cart after checkout', async () => {
    await addItem('user-1', 'item-a', 10, 1);
    await doCheckout('user-1');

    // Attempting a second checkout should fail (empty cart)
    const res = await doCheckout('user-1');
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/cart is empty/i);
  });

  it('should reject checkout with an empty cart', async () => {
    const res = await doCheckout('user-1');
    expect(res.status).toBe(400);
  });
});

// ===========================================================================
// 3. Admin generates a discount code ONLY on the nth order
// ===========================================================================
describe('POST /admin/discount/generate', () => {
  it('should NOT generate a code when no orders have been placed', async () => {
    const res = await generateDiscount();
    expect(res.status).toBe(400);
  });

  it('should NOT generate a code before reaching the nth order', async () => {
    await placeNOrders(NTH_ORDER - 1);

    const res = await generateDiscount();
    expect(res.status).toBe(400);
  });

  it('should generate a code exactly on the nth order', async () => {
    await placeNOrders(NTH_ORDER);

    const res = await generateDiscount();
    expect(res.status).toBe(201);
    expect(res.body.code).toBeDefined();
    expect(typeof res.body.code).toBe('string');
  });

  it('should NOT generate a duplicate code for the same milestone', async () => {
    await placeNOrders(NTH_ORDER);

    await generateDiscount(); // first code — succeeds
    const res = await generateDiscount(); // duplicate — should fail
    expect(res.status).toBe(400);
  });

  it('should generate another code at the 2×nth order milestone', async () => {
    await placeNOrders(NTH_ORDER);
    await generateDiscount();

    // Place NTH_ORDER more orders to reach 2×NTH_ORDER
    for (let i = NTH_ORDER; i < NTH_ORDER * 2; i++) {
      const userId = `user-${i}`;
      await addItem(userId, 'item-1', 50, 1);
      await doCheckout(userId);
    }

    const res = await generateDiscount();
    expect(res.status).toBe(201);
  });
});

// ===========================================================================
// 4. Checkout applies the discount correctly with a valid code
// ===========================================================================
describe('POST /checkout (with valid discount)', () => {
  it('should apply the discount and mark the code as used', async () => {
    // Reach nth order milestone and generate a code
    await placeNOrders(NTH_ORDER);
    const genRes = await generateDiscount();
    const code = genRes.body.code;

    // Add items for a new user and checkout with the code
    await addItem('discount-user', 'item-x', 200, 1);
    const res = await doCheckout('discount-user', code);

    expect(res.status).toBe(200);
    expect(res.body.order.totalBeforeDiscount).toBe(200);
    expect(res.body.order.discountApplied).toBe(20); // 10% of 200
    expect(res.body.order.totalAfterDiscount).toBe(180);
    expect(res.body.order.discountCode).toBe(code);
  });
});

// ===========================================================================
// 5. Checkout rejects invalid or already-used discount codes
// ===========================================================================
describe('POST /checkout (invalid / used discount)', () => {
  it('should reject a completely invalid discount code', async () => {
    await addItem('user-1', 'item-a', 50, 1);

    const res = await doCheckout('user-1', 'FAKE-CODE-123');
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/invalid/i);
  });

  it('should reject an already-used discount code', async () => {
    // Generate a code and use it
    await placeNOrders(NTH_ORDER);
    const genRes = await generateDiscount();
    const code = genRes.body.code;

    await addItem('user-a', 'item-1', 100, 1);
    await doCheckout('user-a', code); // use it

    // Try to use the same code again
    await addItem('user-b', 'item-2', 100, 1);
    const res = await doCheckout('user-b', code);

    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/already been used/i);
  });
});

// ===========================================================================
// 6. Admin stats
// ===========================================================================
describe('GET /admin/stats', () => {
  it('should return correct aggregate statistics', async () => {
    // Place 5 orders (each: 1 item @ $100)
    await placeNOrders(NTH_ORDER);

    // Generate a code and use it on the 6th order
    const genRes = await generateDiscount();
    const code = genRes.body.code;

    await addItem('discount-user', 'item-x', 100, 2); // 2 items @ $100 = $200
    await doCheckout('discount-user', code); // pays $180 after 10% off

    const res = await request(app).get('/admin/stats');

    expect(res.status).toBe(200);
    // 5 orders × 1 item + 1 order × 2 items = 7
    expect(res.body.totalItemsPurchased).toBe(7);
    // 5 × $100 + $180 = $680
    expect(res.body.totalRevenue).toBe(680);
    // $20 discount on the 6th order
    expect(res.body.totalDiscountAmount).toBe(20);
    // 1 discount code, used
    expect(res.body.discountCodes).toHaveLength(1);
    expect(res.body.discountCodes[0].used).toBe(true);
  });
});
