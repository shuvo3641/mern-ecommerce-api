import express from "express";
import { getContactSettings, updateContactSettings } from "../controllers/contactSetting.controller.js";
import { verifyLogin } from "../middlewares/verifyLogin.middleware.js";
import { rateLimiter } from "../middlewares/rateLimiter.js";

// Init Router
const router = express.Router();


// GET contact settings
router.get(
    "/",
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 100 }),
    getContactSettings
);


// UPDATE contact settings
router.put(
    "/",
    verifyLogin,
    rateLimiter({ windowMs: 10 * 60 * 1000, max: 5 }),
    updateContactSettings
);


export default router;