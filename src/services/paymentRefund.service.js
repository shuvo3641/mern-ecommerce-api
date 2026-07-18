import { paypalRefund } from "./payment/paypal.service.js"
import { razorpayRefund } from "./payment/razorpay.service.js"
import { sslCommerzRefund } from "./payment/sslcommerz.service.js"
import { stripeRefund } from "./payment/stripe.service.js"

// Payment Refund
export const paymentRefund = async (order)=>{
    // Method
    const method = order?.payment?.method
    if(!method){
        return {
            success: false,
            error: 'Payment method not found'
        };
    }

    // SSL Commerz
    if(method === 'sslcommerz'){
        return await sslCommerzRefund(order)
    }

    // Stripe
    if(method === 'stripe'){
        return await stripeRefund(order)
    }

    // Paypal
    if(method === 'paypal'){
        return await paypalRefund(order)
    }

    // Razorpay
    if(method === 'razorpay'){
        return await razorpayRefund(order)
    }

    return {
        success: false,
        error: 'Unsupported payment method'
    };
}