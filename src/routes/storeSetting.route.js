import express from "express";
import { getStoreSettings, updateStoreSettings } from "../controllers/storeSettings.controller.js";
import { verifyLogin } from "../middlewares/verifyLogin.middleware.js";
import { rateLimiter } from "../middlewares/rateLimiter.js";

const router = express.Router();


// Get store settings
router.get(
    "/",
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 100 }),
    getStoreSettings
);


// Update store settings
router.put(
    "/",
    verifyLogin,
    rateLimiter({ windowMs: 10 * 60 * 1000, max: 5 }),
    updateStoreSettings
);


export default router;