import express from 'express'
import { createOrder } from '../controllers/public.order.controller.js';
import { verifyLogin } from '../middlewares/verifyLogin.middleware.js';
import { rateLimiter } from '../middlewares/rateLimiter.js';

// Init Router
const router = express.Router()

// Create Order
router.post(
    '/',
    verifyLogin,
    rateLimiter({ windowMs: 10 * 60 * 1000, max: 5 }),
    createOrder
)

export default router;