import express from "express";
import { verifyLogin } from "../middlewares/verifyLogin.middleware.js";
import { rateLimiter } from "../middlewares/rateLimiter.js";
import { getTerms, updateTerms } from "../controllers/terms.controller.js";

// Init Router
const router = express.Router();


// GET Terms
router.get(
    "/",
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 100 }),
    getTerms
);


// UPDATE Terms
router.put(
    "/",
    verifyLogin,
    rateLimiter({ windowMs: 10 * 60 * 1000, max: 5 }),
    updateTerms
);


export default router;