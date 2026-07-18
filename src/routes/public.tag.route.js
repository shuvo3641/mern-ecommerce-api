import express from "express";
import { getTags } from "../controllers/public.tag.controller.js";
import { rateLimiter } from "../middlewares/rateLimiter.js";

// Init Router
const router = express.Router();


// Get All Tags
router.get(
    "/",
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 200 }),
    getTags
);

export default router;