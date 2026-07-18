import express from "express";
import { verifyLogin } from "../middlewares/verifyLogin.middleware.js";
import { rateLimiter } from "../middlewares/rateLimiter.js";
import { createCoupon, deleteCoupon, getCoupons, toggleCouponStatus, updateCoupon } from "../controllers/coupon.controller.js";


// Init Router
const router = express.Router();


// Create Coupon
router.post(
    "/",
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 10 }),
    createCoupon
);


// Get All Coupons
router.get(
    "/",
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 100 }),
    getCoupons
);


// Update Coupon
router.put(
    "/",
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 15 }),
    updateCoupon
);


// Toggle Status
router.patch(
    "/:id",
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 20 }),
    toggleCouponStatus
);


// Delete Coupon
router.delete(
    "/:id",
    verifyLogin,
    rateLimiter({ windowMs: 10 * 60 * 1000, max: 5 }),
    deleteCoupon
);


export default router;