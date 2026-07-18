import express from "express";
import { verifyLogin } from "../middlewares/verifyLogin.middleware.js";
import { rateLimiter } from "../middlewares/rateLimiter.js";
import { addTag, deleteTag, featuredTag, getAllTags, toggleTagStatus, updateTag } from "../controllers/tag.controller.js";

// Init Router
const router = express.Router();


// Add Tag
router.post(
    "/",
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 10 }),
    addTag
);


// Get All Tags
router.get(
    "/",
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 100 }),
    getAllTags
);


// Update Tag
router.put(
    "/",
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 15 }),
    updateTag
);


// Toggle Featured
router.patch(
    "/:tagId/featured",
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 20 }),
    featuredTag
);


// Toggle Status
router.patch(
    "/:tagId/status",
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 20 }),
    toggleTagStatus
);


// Delete Tag
router.delete(
    "/:tagId",
    verifyLogin,
    rateLimiter({ windowMs: 10 * 60 * 1000, max: 5 }),
    deleteTag
);


export default router;