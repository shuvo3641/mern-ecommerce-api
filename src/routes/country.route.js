import express from 'express';
import { getAllCountries } from '../controllers/country.controller.js';
import { rateLimiter } from '../middlewares/rateLimiter.js';

// Init Router
const router = express.Router();


// Get all countries
router.get(
    '/',
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 200 }),
    getAllCountries
);


export default router;