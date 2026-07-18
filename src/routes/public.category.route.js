import express from 'express'
import { getCategories, getCategoryBySlug } from '../controllers/public.category.controller.js';
import { rateLimiter } from '../middlewares/rateLimiter.js';

// Init Router
const router = express.Router()

// Get All Categories
router.get(
    '/',
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 200 }),
    getCategories
)

// Get Category By Slug
router.get(
    '/:slug',
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 200 }),
    getCategoryBySlug
)

export default router;