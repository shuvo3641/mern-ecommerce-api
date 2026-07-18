import express from "express";
import { verifyLogin } from "../middlewares/verifyLogin.middleware.js";
import { getAppSettings, updateAppSettings } from "../controllers/appSettings.controller.js";
import { rateLimiter } from "../middlewares/rateLimiter.js";

// Init Router
const router = express.Router();


// GET SETTINGS
router.get("/", rateLimiter({windowMs: 1 * 60 * 1000, max: 200}), getAppSettings);


// UPDATE SETTINGS
router.put("/", rateLimiter({windowMs: 1 * 60 * 1000, max: 5}), verifyLogin, updateAppSettings);



export default router;