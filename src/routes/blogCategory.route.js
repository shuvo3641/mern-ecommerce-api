import express from "express";
import { verifyLogin } from "../middlewares/verifyLogin.middleware.js";
import { rateLimiter } from "../middlewares/rateLimiter.js";
import { addBlogCategory, deleteBlogCategory, getAllBlogCategories, toggleBlogCategoryStatus, updateBlogCategory } from "../controllers/blogCategory.controller.js";

// Init Router
const router = express.Router();


// Add Blog Category
router.post(
    "/",
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 10 }),
    addBlogCategory
);


// Get All Blog Categories
router.get(
    "/",
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 100 }),
    getAllBlogCategories
);


// Update Blog Category
router.put(
    "/",
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 15 }),
    updateBlogCategory
);


// Toggle Status
router.patch(
    "/:blogCategoryId",
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 20 }),
    toggleBlogCategoryStatus
);


// Delete Blog Category
router.delete(
    "/:blogCategoryId",
    verifyLogin,
    rateLimiter({ windowMs: 10 * 60 * 1000, max: 5 }),
    deleteBlogCategory
);


export default router;