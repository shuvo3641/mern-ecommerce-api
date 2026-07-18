import express from 'express'
import { getMoreProducts, getPriceRange, getProductDetails, getProducts, getRecommendedProducts } from '../controllers/public.product.controller.js';
import { rateLimiter } from '../middlewares/rateLimiter.js';

// Init Router
const router = express.Router()

// Get Products
router.get(
    '/',
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 200 }),
    getProducts
)

// Get More Products
router.get(
    '/more',
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 200 }),
    getMoreProducts
)

// Get Product Price Range
router.get(
    '/price/range',
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 200 }),
    getPriceRange
)

// Get Recommended Products
router.get(
    '/recommended/:slug',
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 200 }),
    getRecommendedProducts
)

// Get Product Details
router.get(
    '/:slug',
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 200 }),
    getProductDetails
)

export default router