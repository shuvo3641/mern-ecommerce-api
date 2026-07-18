import express from "express";
import { getReviews } from "../controllers/public.review.controller.js";
import { rateLimiter } from "../middlewares/rateLimiter.js";

// Init Router
const router = express.Router();


// Get Reviews
router.get(
    "/:productId",
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 200 }),
    getReviews
);

export default router;