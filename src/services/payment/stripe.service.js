import { stripe } from "../../config/payment/stripe.js";


export const stripeRefund = async (order)=>{
    try{
        // Transection ID
        const paymentIntentId = order?.payment?.transactionId
        if(!paymentIntentId){
            return {
                success: false,
                error: 'Transaction ID missing'
            };
        }
        if(!order?.pricing?.total){
            return {
                success: false,
                error: 'Order amount missing'
            };
        }

        // Refund
        const refund = await stripe.refunds.create({
            payment_intent: paymentIntentId
        })
        if(!refund || refund.status !== 'succeeded'){
            return {
                success: false,
                error: "Stripe refund failed."
            };
        }

        return {
            success: true,
            data: refund
        };
    }catch(error){
        return {
            success: true,
            error: error?.message
        };
    }
}