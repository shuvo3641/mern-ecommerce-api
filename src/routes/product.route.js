import express from 'express'
import { verifyLogin } from '../middlewares/verifyLogin.middleware.js'
import { rateLimiter } from '../middlewares/rateLimiter.js'
import { addProduct, deleteProduct, getAllProducts, singleProductById, toggleFeatured, updateProduct } from '../controllers/product.controller.js'

// Init Router
const router = express.Router()


// Add Product
router.post(
    '/',
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 10 }),
    addProduct
)


// Get Products
router.get(
    '/',
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 100 }),
    getAllProducts
)


// Update Product
router.put(
    '/',
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 15 }),
    updateProduct
)


// Get Single Product By ID
router.get(
    '/:id',
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 100 }),
    singleProductById
)


// Delete Product
router.delete(
    '/:id',
    verifyLogin,
    rateLimiter({ windowMs: 10 * 60 * 1000, max: 5 }),
    deleteProduct
)


// Toggle Featured
router.patch(
    '/:id',
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 20 }),
    toggleFeatured
)

export default router