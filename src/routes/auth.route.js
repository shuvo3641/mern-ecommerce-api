import express from 'express'
import { cancelOrder, forgotPassword, getMe, getOrdersByUserId, loginByGoogle, loginUserByEmail, logoutUser, payNow, registerUser, resendOtp, resetPassword, updatePassword, updateProfile, verifyOtp } from '../controllers/auth.controller.js';
import { verifyLogin } from '../middlewares/verifyLogin.middleware.js';
import { rateLimiter } from '../middlewares/rateLimiter.js';


// Init Router
const router = express.Router()


// Register User
router.post('/register', rateLimiter({windowMs: 1 * 60 * 1000, max: 5}), registerUser)


// Email Login
router.post('/login/email', rateLimiter({windowMs: 1 * 60 * 1000, max: 5}), loginUserByEmail)


// Forgot Password
router.post('/password/forgot', rateLimiter({windowMs: 10 * 60 * 1000, max: 3}), forgotPassword)


// Reset Password
router.post('/password/reset', rateLimiter({windowMs: 10 * 60 * 1000, max: 5}), resetPassword)


// Verify OTP
router.post('/otp/verify', rateLimiter({windowMs: 5 * 60 * 1000, max: 5}), verifyOtp)


// Resend OTP
router.post('/otp/resend', rateLimiter({windowMs: 5 * 60 * 1000, max: 3}), resendOtp)


// Google Login
router.post('/login/google', rateLimiter({windowMs: 1 * 60 * 1000, max: 10}), loginByGoogle)










// Get Current User
router.get('/me', rateLimiter({windowMs: 1 * 60 * 1000, max: 60}), verifyLogin, getMe)

// Logout User
router.post('/logout', rateLimiter({windowMs: 1 * 60 * 1000, max: 20}), verifyLogin, logoutUser)

// Update Profile
router.put('/profile/update', rateLimiter({windowMs: 1 * 60 * 1000, max: 10}), verifyLogin, updateProfile)

// Get Irders By User ID
router.get('/orders', rateLimiter({windowMs: 1 * 60 * 1000, max: 50}), verifyLogin, getOrdersByUserId)

// Change Password
router.put('/password/update', rateLimiter({windowMs: 1 * 60 * 1000, max: 5}), verifyLogin, updatePassword)

// Cancel Order
router.put("/orders/cancel/:id", rateLimiter({windowMs: 10 * 60 * 1000, max: 5}), verifyLogin, cancelOrder);

// Pay Now
router.post("/orders/pay/:id", rateLimiter({windowMs: 10 * 60 * 1000, max: 5}), verifyLogin, payNow);


export default router;