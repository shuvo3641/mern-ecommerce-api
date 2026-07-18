import express from "express";
import { verifyLogin } from "../middlewares/verifyLogin.middleware.js";
import { createBannerSlider, deleteBannerSlider, getBannerSliders, toggleBannerSliderStatus, updateBannerSlider } from "../controllers/bannerSlider.controller.js";
import { rateLimiter } from "../middlewares/rateLimiter.js";


// Init Router
const router = express.Router();


// Create Banner Slider
router.post("/", rateLimiter({windowMs: 1 * 60 * 1000, max: 10}), verifyLogin, createBannerSlider);


// Update Banner Slider
router.put("/", rateLimiter({windowMs: 1 * 60 * 1000, max: 15}), verifyLogin, updateBannerSlider);


// Get Banner Sliders
router.get("/", rateLimiter({windowMs: 1 * 60 * 1000, max: 100}), verifyLogin, getBannerSliders);


// Delete Banner Slider
router.delete("/:id", rateLimiter({windowMs: 10 * 60 * 1000, max: 10}), verifyLogin, deleteBannerSlider);


// Toggle Banner Slider Status
router.patch("/:id", rateLimiter({windowMs: 1 * 60 * 1000, max: 20}), verifyLogin, toggleBannerSliderStatus);


export default router;