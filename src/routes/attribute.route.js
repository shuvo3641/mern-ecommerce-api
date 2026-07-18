import express from "express";
import { verifyLogin } from "../middlewares/verifyLogin.middleware.js";
import { addAttribute, getAllAttributes, updateAttribute, deleteAttribute, toggleAttributeStatus } from "../controllers/attribute.controller.js";
import { rateLimiter } from "../middlewares/rateLimiter.js";

// Init Router
const router = express.Router();


// Add Attribute
router.post("/", rateLimiter({windowMs: 1 * 60 * 1000, max: 10}), verifyLogin, addAttribute);


// Get All Attributes
router.get("/", rateLimiter({windowMs: 1 * 60 * 1000, max: 200}), getAllAttributes);


// Update Attribute
router.put("/", rateLimiter({windowMs: 1 * 60 * 1000, max: 15}), verifyLogin, updateAttribute);


// Toggle Status
router.patch("/:attributeId/status", rateLimiter({windowMs: 1 * 60 * 1000, max: 20}), verifyLogin, toggleAttributeStatus);


// Delete Attribute
router.delete("/:attributeId", rateLimiter({windowMs: 1 * 60 * 1000, max: 5}), verifyLogin, deleteAttribute);




export default router;