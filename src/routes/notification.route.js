import express from 'express'
import { verifyLogin } from '../middlewares/verifyLogin.middleware.js';
import { rateLimiter } from '../middlewares/rateLimiter.js';
import { deleteNotification, getNotifications, markAsRead } from '../controllers/notification.controller.js';

// Init Router
const router = express.Router()


// Get Notifications
router.get(
    '/',
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 100 }),
    getNotifications
)


// Mark As Read
router.patch(
    '/:id',
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 30 }),
    markAsRead
)


// Delete Notification
router.delete(
    '/:id',
    verifyLogin,
    rateLimiter({ windowMs: 10 * 60 * 1000, max: 10 }),
    deleteNotification
)


export default router;