import express from 'express'
import { getBrands } from '../controllers/public.brand.controller.js'
import { rateLimiter } from '../middlewares/rateLimiter.js'

// Init Router
const router = express.Router()


// Get Brands
router.get(
    '/',
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 200 }),
    getBrands
)

export default router