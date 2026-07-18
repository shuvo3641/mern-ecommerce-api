import express from "express";
import { verifyLogin } from "../middlewares/verifyLogin.middleware.js";
import { addAttributeValue, getAllAttributeValues, updateAttributeValue, deleteAttributeValue } from "../controllers/attributeValue.controller.js";
import { rateLimiter } from "../middlewares/rateLimiter.js";

// Init Router
const router = express.Router();


// Add Attribute Value
router.post("/", rateLimiter({windowMs: 1 * 60 * 1000, max: 10}), verifyLogin, addAttributeValue);


// Get All Attribute Values
router.get("/", rateLimiter({windowMs: 1 * 60 * 1000, max: 200}), getAllAttributeValues);


// Update Attribute Value
router.put("/", rateLimiter({windowMs: 1 * 60 * 1000, max: 15}), verifyLogin, updateAttributeValue);


// Delete Attribute Value
router.delete("/:valueId", rateLimiter({windowMs: 1 * 60 * 1000, max: 5}), verifyLogin, deleteAttributeValue);


export default router;