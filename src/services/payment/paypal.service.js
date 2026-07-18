import { getPaypalAccessToken } from "../../utils/getPaypalAccessToken.js";

export const paypalRefund = async (order)=>{
    try{
        // Transaction ID
        const transactionId = order?.payment?.transactionId
        if(!transactionId){
            return {
                success: false,
                error: 'Transaction ID missing.'
            };
        }
        if(!order?.pricing?.total){
            return {
                success: false,
                error: 'Order amount missing.'
            };
        }

        // Access Token
        const accessToken = await getPaypalAccessToken()
        if(!accessToken){
            return {
                success: false,
                error: 'Paypal access token failed.'
            };
        }

        // Refund
        const response = await fetch(`${process.env.PAYPAL_BASE_URL}/v2/payments/captures/${transactionId}/refund`, {
            method: 'POST',
            headers: {
                Authorization: `Bearer ${accessToken}`,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({})
        })
        
        // Refund Data
        const data = await response.json()

        // Failed
        if(!response.ok){
            return {
                success: false,
                error: data?.message || "Paypal refund failed.",
            };
        }
        if(data?.status !== "COMPLETED"){
            return {
                success: false,
                error: "Refund not completed."
            };
        }
        

        return {
            success: true,
            data: data
        };
    }catch(error){
        return {
            success: false,
            error: error?.message
        };
    }
}