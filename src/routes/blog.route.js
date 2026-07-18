import express from 'express'
import { verifyLogin } from '../middlewares/verifyLogin.middleware.js';
import { rateLimiter } from '../middlewares/rateLimiter.js';
import { createBlog, deleteBlog, getAllBlogs, getSingleBlog, updateBlog } from '../controllers/blog.controller.js';

// Init Router
const router = express.Router()


// Create Blog
router.post(
    '/',
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 10 }),
    createBlog
)


// Get All Blogs
router.get(
    '/',
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 100 }),
    getAllBlogs
)


// Update Blog
router.put(
    "/",
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 15 }),
    updateBlog
);


// Delete Blog
router.delete(
    "/:id",
    verifyLogin,
    rateLimiter({ windowMs: 10 * 60 * 1000, max: 5 }),
    deleteBlog
);


// Get Single Blog
router.get(
    "/:id",
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 100 }),
    getSingleBlog
);


export default router;