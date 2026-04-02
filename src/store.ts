import { v4 as uuidv4 } from 'uuid';

// ---------------------------------------------------------------------------
// Configuration Constants
// ---------------------------------------------------------------------------

/** Every nth order qualifies for a discount code. */
export const NTH_ORDER = 5;

/** Discount percentage applied when a valid code is used. */
export const DISCOUNT_PERCENT = 10;

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface CartItem {
  itemId: string;
  price: number;   // unit price
  quantity: number;
}

export interface Order {
  orderId: string;
  userId: string;
  items: CartItem[];
  totalBeforeDiscount: number;
  discountApplied: number;   // dollar amount deducted
  totalAfterDiscount: number;
  discountCode: string | null;
  createdAt: string;
}

export interface DiscountCode {
  code: string;
  used: boolean;
  orderId: string | null; // order that redeemed it
}

// ---------------------------------------------------------------------------
// In-Memory Data Store
// ---------------------------------------------------------------------------

/** userId → list of cart items */
export let carts: Map<string, CartItem[]> = new Map();

/** All placed orders, in chronological order */
export let orders: Order[] = [];

/** code → DiscountCode metadata */
export let discountCodes: Map<string, DiscountCode> = new Map();

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Reset the entire store — used in tests for isolation.
 */
export function resetStore(): void {
  carts = new Map();
  orders = [];
  discountCodes = new Map();
}

/**
 * Round a number to 2 decimal places (avoids floating-point drift).
 */
export function roundCurrency(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Generate a unique discount code string.
 */
export function generateCodeString(): string {
  return `DISCOUNT-${uuidv4().slice(0, 8).toUpperCase()}`;
}
