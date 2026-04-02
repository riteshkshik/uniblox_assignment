import { Router } from 'express';
import { addToCart, checkout, generateDiscount, getStats } from './controllers';

const router = Router();

// ----------------------------- User APIs ------------------------------------
router.post('/cart/add', addToCart);
router.post('/checkout', checkout);

// ----------------------------- Admin APIs -----------------------------------
router.post('/admin/discount/generate', generateDiscount);
router.get('/admin/stats', getStats);

export default router;
