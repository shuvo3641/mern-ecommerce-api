import Terms from "../models/terms.model.js";
import { responseHandler } from "../utils/responseHandler.js";


// GET Terms
export const getTerms = async (req, res)=>{
    try{
        // Find Term From DB
        let terms = await Terms.findOne();

        // If not exists → create empty doc
        if(!terms){
            terms = await Terms.create({ content: "" });
        }

        return responseHandler(res, 200, 'Terms and conditions fetched successfully.', terms)
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
};



// UPDATE Terms
export const updateTerms = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Get Content From Body
        const {content} = req.body;
        console.log(content)

        // Find Terms From DB & Update
        let terms = await Terms.findOne();
        if(!terms){
            terms = await Terms.create({ content });
        }else{
            terms.content = content;
            await terms.save();
        }

        return responseHandler(res, 200, 'Terms & Conditions updated successfully.')
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
};