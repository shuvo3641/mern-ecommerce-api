import express from 'express'
import { getBlogCategories } from '../controllers/public.blogCategory.controller.js';
import { rateLimiter } from '../middlewares/rateLimiter.js';

// Init Rourer
const router = express.Router()

// Get Categories
router.get(
    '/',
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 200 }),
    getBlogCategories
)

export default router;