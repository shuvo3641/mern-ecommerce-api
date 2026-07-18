import express from 'express'
import { verifyLogin } from '../middlewares/verifyLogin.middleware.js';
import { rateLimiter } from '../middlewares/rateLimiter.js';
import { deleteComment, getCommentReplies, getCommentsByPostId, postComment, postCommentReplay, reactOnComment, updateComment } from '../controllers/comment.controller.js';


// Init Router
const router = express.Router()


// Post Comment
router.post(
    '/',
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 20 }),
    postComment
)


// Post Comment Replay
router.post(
    '/replay',
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 15 }),
    postCommentReplay
)


// Get Comment Replies
router.get(
    '/replies',
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 100 }),
    getCommentReplies
)


// React On Comment
router.patch(
    '/react',
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 30 }),
    reactOnComment
)


// Update Comment
router.put(
    '/',
    verifyLogin,
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 15 }),
    updateComment
)


// Delete Comment
router.delete(
    '/:commentId',
    verifyLogin,
    rateLimiter({ windowMs: 10 * 60 * 1000, max: 5 }),
    deleteComment
)


// Get Comments By Post Id
router.get(
    '/:postId',
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 100 }),
    getCommentsByPostId
)

export default router;