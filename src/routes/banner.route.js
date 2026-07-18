import express from "express";
import { verifyLogin } from "../middlewares/verifyLogin.middleware.js";
import { createBanner, deleteBanner, getBanners, toggleBannerStatus, updateBanner } from "../controllers/banner.controller.js";
import { rateLimiter } from "../middlewares/rateLimiter.js";

// Init Router
const router = express.Router();


// Create Banner
router.post("/", rateLimiter({windowMs: 1 * 60 * 1000, max: 10}), verifyLogin, createBanner);


// Update Banner
router.put("/", rateLimiter({windowMs: 1 * 60 * 1000, max: 15}), verifyLogin, updateBanner)


// Get Banners
router.get("/", rateLimiter({windowMs: 1 * 60 * 1000, max: 100}), verifyLogin, getBanners)


// Delete Banner
router.delete("/:id", rateLimiter({windowMs: 10 * 60 * 1000, max: 10}), verifyLogin, deleteBanner)


// Toggle Banner Status
router.patch("/:id", rateLimiter({windowMs: 1 * 60 * 1000, max: 20}), verifyLogin, toggleBannerStatus)




export default router;