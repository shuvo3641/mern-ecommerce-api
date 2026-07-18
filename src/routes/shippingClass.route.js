import express from "express";
import { getAllShippingClasses, addShippingClass, updateShippingClass, deleteShippingClass } from "../controllers/shippingClass.controller.js";
import { verifyLogin } from "../middlewares/verifyLogin.middleware.js";
import { rateLimiter } from "../middlewares/rateLimiter.js";

const router = express.Router();


// GET all shipping classes
router.get(
    "/",
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 100 }),
    getAllShippingClasses
);


// ADD new shipping class
router.post(
    "/",
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 10 }),
    addShippingClass
);


// UPDATE shipping class by ID
router.put(
    "/",
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 15 }),
    updateShippingClass
);


// DELETE shipping class by ID
router.delete(
    "/:id",
    verifyLogin,
    rateLimiter({ windowMs: 10 * 60 * 1000, max: 5 }),
    deleteShippingClass
);


export default router;