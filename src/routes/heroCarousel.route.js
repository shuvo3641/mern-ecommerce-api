import express from "express";
import { verifyLogin } from "../middlewares/verifyLogin.middleware.js";
import { rateLimiter } from "../middlewares/rateLimiter.js";
import { createHeroCarousel, deleteHeroCarousel, getHeroCarousels, toggleHeroCarouselStatus, updateHeroCarousel } from "../controllers/heroCarousel.controller.js";

// Init Router
const router = express.Router();


// Create Hero Carousel
router.post(
    "/",
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 10 }),
    createHeroCarousel
);


// Update Hero Carousel
router.put(
    "/",
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 15 }),
    updateHeroCarousel
);


// Get Hero Carousels
router.get(
    "/",
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 100 }),
    getHeroCarousels
);


// Delete Hero Carousel
router.delete(
    "/:id",
    verifyLogin,
    rateLimiter({ windowMs: 10 * 60 * 1000, max: 5 }),
    deleteHeroCarousel
);


// Toggle Hero Carousel Status
router.patch(
    "/:id",
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 20 }),
    toggleHeroCarouselStatus
);


export default router;