import express from 'express';
import { getOrderSummary } from '../controllers/checkout.controller.js';
import { verifyLogin } from '../middlewares/verifyLogin.middleware.js';
import { rateLimiter } from '../middlewares/rateLimiter.js';

// Init Router
const router = express.Router();


// Get Order Summery
router.get(
    '/order/summary',
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 50 }),
    getOrderSummary
)

export default router;