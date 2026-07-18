import express from 'express'
import { verifyLogin } from '../middlewares/verifyLogin.middleware.js';
import { rateLimiter } from '../middlewares/rateLimiter.js';
import { addCategory, deleteCategory, featuredCategory, getAllCategories, toggleCategoryStatus, updateCategory } from '../controllers/category.controller.js';
const router = express.Router()


// Add Category
router.post(
    '/',
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 10 }),
    addCategory
)


// Get All Categories
router.get(
    '/',
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 100 }),
    getAllCategories
)


// Update Category
router.put(
    '/',
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 15 }),
    updateCategory
)


// Featured Category
router.patch(
    '/:categoryId/featured',
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 20 }),
    featuredCategory
)


// Status Category
router.patch(
    '/:categoryId/status',
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 20 }),
    toggleCategoryStatus
)


// Update Category
router.delete(
    '/:categoryId',
    verifyLogin,
    rateLimiter({ windowMs: 10 * 60 * 1000, max: 5 }),
    deleteCategory
)


export default router;