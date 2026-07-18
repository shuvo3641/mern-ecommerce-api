import Currency from "../models/currency.model.js";
import { responseHandler } from "../utils/responseHandler.js";


// Get All Currencies
export const getAllCurrencies = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Find Currencies
        const currencies = await Currency.find().sort({name: 1});

        return responseHandler(res, 200, "Currencies fetched successfully.", currencies);
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error);
    }
};