import Review from "../models/review.model.js";
import { responseHandler } from "../utils/responseHandler.js";


// Get Reviews
export const getReviews = async (req, res)=>{
    try{
        // Product ID From Params
        const { productId } = req.params;

        // Pagination From Query
        let {page=1, limit=20} = req.query;
        page = Number(page);
        limit = Number(limit);

        // Validate
        if(!productId){
            return responseHandler(res, 400, 'Product ID is required.');
        }
        if(isNaN(page)){
            return responseHandler(res, 400, 'Invalid page number.')
        }
        if(isNaN(limit)){
            return responseHandler(res, 400, 'Invalid limit value.')
        }

        // Pagination
        const skip = (page - 1) * limit;

        // Get reviews
        const reviews = await Review.find({
            product: productId,
            status: "approved"
        })
        .populate("user", "name email")
        .sort({createdAt: -1})
        .skip(skip)
        .limit(limit);

        // Total count
        const totalReviews = await Review.countDocuments({
            product: productId,
            status: "approved"
        });

        return responseHandler(res, 200, 'Reviews fetched successfully.', {
            reviews,
            totalReviews
        });
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
};