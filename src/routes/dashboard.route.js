import express from 'express'
import { verifyLogin } from '../middlewares/verifyLogin.middleware.js';
import { rateLimiter } from '../middlewares/rateLimiter.js';
import { getDashboardData } from '../controllers/dashboard.controller.js';

// Init Router
const router = express.Router()


// Get Dashboard Data
router.get(
    '/',
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 60 }),
    getDashboardData
)

export default router;