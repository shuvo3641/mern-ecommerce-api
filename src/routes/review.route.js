import express from "express";
import { verifyLogin } from "../middlewares/verifyLogin.middleware.js";
import { rateLimiter } from "../middlewares/rateLimiter.js";
import { addReview, deleteReview, getAllReviews, getReviewsByProductId, getSingleReview, updateReview } from "../controllers/review.controller.js";

// Init Router
const router = express.Router();


// Add Review
router.post(
    '/',
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 10 }),
    addReview
)


// Get All Reviews
router.get(
    '/',
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 100 }),
    getAllReviews
)


// Get Reviews By Product ID
router.get(
    '/product/:productId',
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 200 }),
    getReviewsByProductId
)


// Get Single Review
router.get(
    '/:id',
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 100 }),
    getSingleReview
)


// Delete Review
router.delete(
    '/:id',
    verifyLogin,
    rateLimiter({ windowMs: 10 * 60 * 1000, max: 5 }),
    deleteReview
)


// Update Review
router.put(
    '/:id',
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 15 }),
    updateReview
)

export default router;