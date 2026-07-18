import express from "express";
import { verifyLogin } from "../middlewares/verifyLogin.middleware.js";
import { rateLimiter } from "../middlewares/rateLimiter.js";
import { addToCart, getCart, removeFromCart, toggleCart, updateCart } from "../controllers/cart.controller.js";

// Init Router
const router = express.Router();


// Get Cart
router.get(
    "/",
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 100 }),
    getCart
);


// Add To Cart
router.post(
    "/",
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 20 }),
    addToCart
);


// Update Cart
router.put(
    "/",
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 20 }),
    updateCart
);


// Remove From Cart
router.delete(
    "/",
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 10 }),
    removeFromCart
);


// Toggle Cart
router.patch(
    "/:productId",
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 25 }),
    toggleCart
);


export default router;