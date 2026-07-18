import express from 'express'
import { getBlogDetailsBySlug, getBlogs } from '../controllers/public.blog.controller.js';
import { rateLimiter } from '../middlewares/rateLimiter.js';

// Init Router
const router = express.Router()

// Get Blogs
router.get(
    '/',
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 200 }),
    getBlogs
)

// Get Blog Details By Slug
router.get(
    '/:slug',
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 200 }),
    getBlogDetailsBySlug
)

export default router;