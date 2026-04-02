import { Request, Response } from 'express';
import { v4 as uuidv4 } from 'uuid';
import {
  carts,
  orders,
  discountCodes,
  CartItem,
  Order,
  NTH_ORDER,
  DISCOUNT_PERCENT,
  roundCurrency,
  generateCodeString,
} from './store';

// ============================= User APIs =====================================

/**
 * POST /cart/add
 * Body: { userId, itemId, price, quantity }
 *
 * Adds an item to the user's cart. If the same itemId already exists in the
 * cart, its quantity is incremented (and price is updated to the latest value).
 */
export function addToCart(req: Request, res: Response): void {
  const { userId, itemId, price, quantity } = req.body;

  // --- Input validation ---------------------------------------------------
  if (!userId || typeof userId !== 'string') {
    res.status(400).json({ error: 'userId is required and must be a string.' });
    return;
  }
  if (!itemId || typeof itemId !== 'string') {
    res.status(400).json({ error: 'itemId is required and must be a string.' });
    return;
  }
  if (typeof price !== 'number' || price <= 0) {
    res.status(400).json({ error: 'price must be a positive number.' });
    return;
  }
  if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity <= 0) {
    res.status(400).json({ error: 'quantity must be a positive integer.' });
    return;
  }

  // --- Business logic -----------------------------------------------------
  const cart = carts.get(userId) ?? [];

  const existingItem = cart.find((item) => item.itemId === itemId);
  if (existingItem) {
    existingItem.quantity += quantity;
    existingItem.price = price; // latest price wins
  } else {
    cart.push({ itemId, price, quantity });
  }

  carts.set(userId, cart);

  res.status(200).json({
    message: 'Item added to cart.',
    cart,
  });
}

/**
 * POST /checkout
 * Body: { userId, discountCode? }
 *
 * Validates the optional discount code, computes the total, records the order,
 * and clears the user's cart.
 */
export function checkout(req: Request, res: Response): void {
  const { userId, discountCode } = req.body;

  // --- Input validation ---------------------------------------------------
  if (!userId || typeof userId !== 'string') {
    res.status(400).json({ error: 'userId is required and must be a string.' });
    return;
  }

  const cart = carts.get(userId);
  if (!cart || cart.length === 0) {
    res.status(400).json({ error: 'Cart is empty.' });
    return;
  }

  // --- Discount validation ------------------------------------------------
  let discountApplied = 0;
  let appliedCode: string | null = null;

  if (discountCode) {
    const codeEntry = discountCodes.get(discountCode);

    if (!codeEntry) {
      res.status(400).json({ error: 'Invalid discount code.' });
      return;
    }
    if (codeEntry.used) {
      res.status(400).json({ error: 'Discount code has already been used.' });
      return;
    }

    appliedCode = discountCode;
  }

  // --- Compute totals -----------------------------------------------------
  const totalBeforeDiscount = roundCurrency(
    cart.reduce((sum, item) => sum + item.price * item.quantity, 0),
  );

  if (appliedCode) {
    discountApplied = roundCurrency(totalBeforeDiscount * (DISCOUNT_PERCENT / 100));
  }

  const totalAfterDiscount = roundCurrency(totalBeforeDiscount - discountApplied);

  // --- Record order -------------------------------------------------------
  const order: Order = {
    orderId: uuidv4(),
    userId,
    items: [...cart],
    totalBeforeDiscount,
    discountApplied,
    totalAfterDiscount,
    discountCode: appliedCode,
    createdAt: new Date().toISOString(),
  };

  orders.push(order);

  // Mark discount code as used
  if (appliedCode) {
    const codeEntry = discountCodes.get(appliedCode)!;
    codeEntry.used = true;
    codeEntry.orderId = order.orderId;
  }

  // Clear the cart
  carts.delete(userId);

  res.status(200).json({
    message: 'Order placed successfully.',
    order,
  });
}

// ============================= Admin APIs ====================================

/**
 * POST /admin/discount/generate
 *
 * Generates a discount code ONLY if the current total number of orders is a
 * non-zero multiple of NTH_ORDER (i.e. every nth order triggers a new code).
 */
export function generateDiscount(_req: Request, res: Response): void {
  const totalOrders = orders.length;

  if (totalOrders === 0 || totalOrders % NTH_ORDER !== 0) {
    res.status(400).json({
      error: `Discount code can only be generated when total orders is a non-zero multiple of ${NTH_ORDER}. Current total orders: ${totalOrders}.`,
    });
    return;
  }

  // Prevent generating multiple codes for the same milestone
  const alreadyGeneratedForMilestone = Array.from(discountCodes.values()).length;
  const expectedCodesAtThisMilestone = totalOrders / NTH_ORDER;
  if (alreadyGeneratedForMilestone >= expectedCodesAtThisMilestone) {
    res.status(400).json({
      error: 'A discount code has already been generated for this milestone.',
    });
    return;
  }

  const code = generateCodeString();
  discountCodes.set(code, { code, used: false, orderId: null });

  res.status(201).json({
    message: 'Discount code generated successfully.',
    code,
    milestone: totalOrders,
  });
}

/**
 * GET /admin/stats
 *
 * Returns aggregate store statistics.
 */
export function getStats(_req: Request, res: Response): void {
  const totalItemsPurchased = orders.reduce(
    (sum, order) => sum + order.items.reduce((s, item) => s + item.quantity, 0),
    0,
  );

  const totalRevenue = roundCurrency(
    orders.reduce((sum, order) => sum + order.totalAfterDiscount, 0),
  );

  const totalDiscountAmount = roundCurrency(
    orders.reduce((sum, order) => sum + order.discountApplied, 0),
  );

  const allDiscountCodes = Array.from(discountCodes.values()).map((dc) => ({
    code: dc.code,
    used: dc.used,
    orderId: dc.orderId,
  }));

  res.status(200).json({
    totalItemsPurchased,
    totalRevenue,
    totalDiscountAmount,
    discountCodes: allDiscountCodes,
  });
}
