import express from 'express'
import { verifyLogin } from '../middlewares/verifyLogin.middleware.js'
import { rateLimiter } from '../middlewares/rateLimiter.js'
import { addBrand, deleteBrand, featuredBrand, getAllBrands, toggleBrandStatus, updateBrand } from '../controllers/brand.controller.js'

// Init Router
const router = express.Router()


// Add Brand
router.post(
    '/',
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 10 }),
    addBrand
)


// Get All Brands
router.get(
    '/',
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 100 }),
    getAllBrands
)


// Update Brand
router.put(
    '/',
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 15 }),
    updateBrand
)


// Featured Brand
router.patch(
    '/:brandId/featured',
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 20 }),
    featuredBrand
)


// Status Brand
router.patch(
    '/:brandId/status',
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 20 }),
    toggleBrandStatus
)


// Delete Brand
router.delete(
    '/:brandId',
    verifyLogin,
    rateLimiter({ windowMs: 10 * 60 * 1000, max: 5 }),
    deleteBrand
)


export default router