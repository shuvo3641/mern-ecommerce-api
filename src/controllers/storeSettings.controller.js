import StoreSettings from "../models/storeSetting.model.js";
import { responseHandler } from "../utils/responseHandler.js";
import Currency from "../models/currency.model.js";


// Get Store Settings
export const getStoreSettings = async (req, res)=>{
    try{
        // Get Settings
        const settings = await StoreSettings.findOne().populate("currencyId");
        if(!settings){
            return responseHandler(res, 404, "Store settings not found.", null);
        }

        return responseHandler(res, 200, "Store settings fetched successfully.", settings);
    }catch(error){
        return responseHandler(res, 500, "Internal server error.", null, error);
    }
};


// Update or Create Store Settings
export const updateStoreSettings = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Get Settings Data From Body
        let {tax, currencyId} = req.body;
        if(isNaN(Number(tax))){
            return responseHandler(res, 400, 'Tax must be a valid number.')
        }

        // Validate
        if(tax < 0){
            return responseHandler(res, 400, "Tax must be >= 0.");
        }
        if(!currencyId){
            return responseHandler(res, 400, "currencyId is required.");
        }
        
        // Find Currency By ID
        const currency = await Currency.findById(currencyId);
        if(!currency){
            return responseHandler(res, 404, "Currency not found.");
        }

        // Update Or Create
        const updatedSettings = await StoreSettings.findOneAndUpdate(
            {},
            {tax, currencyId},
            {new: true, upsert: true, setDefaultsOnInsert: true}
        )

        return responseHandler(res, 200, "Store settings updated successfully.", updatedSettings);
    }catch(error){
        return responseHandler(res, 500, "Internal server error.", null, error);
    }
};