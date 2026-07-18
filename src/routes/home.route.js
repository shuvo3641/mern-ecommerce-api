import express from 'express'
import { getHomeData } from '../controllers/home.controller.js';
import { rateLimiter } from '../middlewares/rateLimiter.js';

// Init Router
const router = express.Router()


// Get Home Data
router.get(
    '/',
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 200 }),
    getHomeData
)

export default router;