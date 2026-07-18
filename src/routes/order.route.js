import express from 'express'
import { verifyLogin } from '../middlewares/verifyLogin.middleware.js';
import { rateLimiter } from '../middlewares/rateLimiter.js';
import { deleteOrder, getAllOrders, getSingleOrder, updateOrder } from '../controllers/order.controller.js';

// Init Router
const router = express.Router()


// Get All Orders
router.get(
    '/',
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 100 }),
    getAllOrders
)


// Update Order
router.put(
    '/',
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 15 }),
    updateOrder
)


// Get Single Order
router.get(
    '/:id',
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 100 }),
    getSingleOrder
)


// Delete Order
router.delete(
    '/:id',
    verifyLogin,
    rateLimiter({ windowMs: 10 * 60 * 1000, max: 5 }),
    deleteOrder
)


export default router;