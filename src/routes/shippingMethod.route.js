import express from 'express'
import { verifyLogin } from '../middlewares/verifyLogin.middleware.js'
import { rateLimiter } from '../middlewares/rateLimiter.js'
import { addShippingMethod, deleteShippingMethod, getShippingMethods, toggleShippingMethodStatus, updateShippingMethod } from '../controllers/shippingMethod.controller.js';

// Init Router
const router = express.Router()

// Add Method
router.post(
    '/',
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 10 }),
    addShippingMethod
)


// Update Method
router.put(
    '/',
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 15 }),
    updateShippingMethod
)


// Get Methods
router.get(
    '/',
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 100 }),
    getShippingMethods
)


// Delete Method
router.delete(
    '/:shippingMethodId',
    verifyLogin,
    rateLimiter({ windowMs: 10 * 60 * 1000, max: 5 }),
    deleteShippingMethod
)


// Toggle Method Status
router.patch(
    '/:shippingMethodId/status',
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 20 }),
    toggleShippingMethodStatus
)

export default router;