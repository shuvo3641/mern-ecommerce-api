import express from "express";
import { getWishlist, toggleWishlist } from "../controllers/wishlist.controller.js";
import { verifyLogin } from "../middlewares/verifyLogin.middleware.js";
import { rateLimiter } from "../middlewares/rateLimiter.js";

// Init Router
const router = express.Router();


// Get Wishlist
router.get(
    "/",
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 100 }),
    getWishlist
);


// Add To Wishlist
router.post(
    "/:productId",
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 25 }),
    toggleWishlist
);

export default router;