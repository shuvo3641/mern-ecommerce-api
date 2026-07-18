import express from "express";
import { initPaypalPayment, initRazorpayPayment, initSslCommerzPayment, initStripePayment, paypalPaymentFail, paypalPaymentSuccess, razorpayPaymentVerify, sslCommerzPaymentCancel, sslCommerzPaymentFail, sslCommerzPaymentSuccess, stripePaymentFail, stripePaymentSuccess } from "../controllers/payment.controller.js";
import { verifyLogin } from "../middlewares/verifyLogin.middleware.js";
import { rateLimiter } from "../middlewares/rateLimiter.js";

// Init Router
const router = express.Router();


// INIT SSL Commerz PAYMENT
router.post(
    "/sslcommerz/init",
    verifyLogin,
    rateLimiter({ windowMs: 10 * 60 * 1000, max: 5 }),
    initSslCommerzPayment
);

// CALLBACK ROUTES (SSLCommerz)
router.post(
    "/sslcommerz/success",
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 50 }),
    sslCommerzPaymentSuccess
);

router.post(
    "/sslcommerz/fail",
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 50 }),
    sslCommerzPaymentFail
);

router.post(
    "/sslcommerz/cancel",
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 50 }),
    sslCommerzPaymentCancel
);




// Init Stripe Payment
router.post(
    '/stripe/init',
    verifyLogin,
    rateLimiter({ windowMs: 10 * 60 * 1000, max: 5 }),
    initStripePayment
)

// CALLBACK ROUTES (Stripe)
router.get(
    "/stripe/success",
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 50 }),
    stripePaymentSuccess
);

router.get(
    "/stripe/fail",
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 50 }),
    stripePaymentFail
);




// Init Paypal Payment
router.post(
    '/paypal/init',
    verifyLogin,
    rateLimiter({ windowMs: 10 * 60 * 1000, max: 5 }),
    initPaypalPayment
)

// CALLBACK ROUTES (Paypal)
router.get(
    "/paypal/success",
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 50 }),
    paypalPaymentSuccess
);

router.get(
    "/paypal/fail",
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 50 }),
    paypalPaymentFail
);




// Init Razorpay Payment
router.post(
    '/razorpay/init',
    rateLimiter({ windowMs: 10 * 60 * 1000, max: 5 }),
    verifyLogin,
    initRazorpayPayment
)

// CALLBACK ROUTES (Razorpay)
router.post(
    '/razorpay/verify',
    rateLimiter({ windowMs: 1 * 60 * 1000, max: 100 }),
    razorpayPaymentVerify
)


export default router;