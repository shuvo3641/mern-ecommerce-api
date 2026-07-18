import { razorpay } from "../../config/payment/razorpay.js";


export const razorpayRefund = async (order)=>{
    try{
        // Transaction ID
        const paymentId = order?.payment?.transactionId;
        if(!paymentId){
            return {
                success: false,
                error: "Transaction ID missing"
            };
        }

        // Order Amount
        if(!order?.pricing?.total){
            return {
                success: false,
                error: "Order amount missing."
            };
        }

        // Fetch Payment
        const payment = await razorpay.payments.fetch(paymentId);
        if(payment.status !== "captured"){
            return {
                success: false,
                error: `Payment status is ${payment.status}, not captured.`
            };
        }

        // Refund
        const refund = await razorpay.payments.refund(paymentId, {
            speed: "normal"
        })
        if(!refund || refund.status !== "processed"){
            return {
                success: false,
                error: "Razorpay refund failed."
            }; 
        }

        return {
            success: true,
            data: refund
        };
    }catch(error){
        return {
            success: false,
            error: error?.error?.description || error?.message
        };
    }
}