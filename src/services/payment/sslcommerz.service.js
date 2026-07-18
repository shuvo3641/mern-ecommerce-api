import { sslcz } from "../../config/payment/sslcommerz.js"
import { responseHandler } from "../../utils/responseHandler.js"


export const sslCommerzRefund = async (order)=>{
    try{
        // Safety checks
        if(!order?.payment?.transactionId){
            return {
                success: false,
                error: 'Transaction ID missing'
            };
        }
        if(!order?.pricing?.total){
            return {
                success: false,
                error: 'Order amount missing.'
            };
        }

        // Refund Data
        const data = {
            refund_amount: order.pricing.total,
            refund_remarks: 'Order Cancelled',
            bank_tran_id: order.payment.transactionId,
            refe_id: `REF-${order._id}`,
        }

        // Hit Refund
        const response = await sslcz.initiateRefund(data)

        // Send Response
        if(response?.status === 'success'){
            return {
                success: true,
                data: response
            };
        }

        return {
            success: false,
            error: response
        }
    }catch(error){
        return {
            success: false,
            error: error.message
        }
    }
}