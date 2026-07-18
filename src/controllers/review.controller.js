import mongoose from "mongoose";
import Review from "../models/review.model.js";
import { responseHandler } from "../utils/responseHandler.js";
import Notification from "../models/notification.model.js";
import Product from "../models/product.model.js";
import Order from "../models/order.model.js";



// Add Review
export const addReview = async (req, res)=>{
    try{
        // Current User From Middleware
        const currentUser = req.user;

        // Data from body
        const {productId, review, rating} = req.body;

        // Validate
        if(!productId?.trim()){
            return responseHandler(res, 400, "Product ID is required.");
        }
        if(!mongoose.Types.ObjectId.isValid(productId)){
            return responseHandler(res, 400, "Invalid product ID.");
        }
        if(!review || review.trim() === ""){
            return responseHandler(res, 400, "Review text is required.");
        }
        const parsedRating = Number(rating);
        if(isNaN(parsedRating) || parsedRating < 1 || parsedRating > 5){
            return responseHandler(res, 400, "Rating must be between 1 and 5.");
        }

        // Existing Product
        const existingProduct = await Product.findById(productId);
        if(!existingProduct){
            return responseHandler(res, 404, "Product not found.");
        }

        // Has Purchased
        const hasPurchased = await Order.findOne({
            user: currentUser._id,
            "orderItems.product": productId,
            "payment.status": "paid",
            orderStatus: "delivered"
        });
        if(!hasPurchased){
            return responseHandler(res, 403, "You can only review products you have purchased.");
        }

        // OPTIONAL: prevent duplicate review
        const existingReview = await Review.findOne({
            user: currentUser._id,
            product: productId
        });
        if(existingReview){
            return responseHandler(res, 400, "You have already reviewed this product.");
        }

        // Create Review
        const newReview = await Review.create({
            user: currentUser._id,
            product: productId,
            review: review.trim(),
            rating: parsedRating,
            status: "pending"
        });

        // Create New Review Notification
        await Notification.create({
            type: 'new_review',
            user: currentUser._id,
            message: `${currentUser?.name} added a new review.`,
            status: 'unread',
            review: newReview._id.toString(),
        })
        

        return responseHandler(res, 201,"Review added successfully.");
    }catch(error){
        return responseHandler(res, 500, "Internal server error.", null, error);
    }
};



// Get All Reviews
export const getAllReviews = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Query params
        let {status, rating, page=1, limit=10} = req.query;
        page = parseInt(page);
        limit = parseInt(limit);


        // Validate
        if(isNaN(page) || page < 1) page = 1;
        if(isNaN(limit) || limit < 1) limit = 10;


        // Build filter
        const filter = {};

        if(status && status !== "" && ['approved', 'pending'].includes(status)){
            filter.status = status;
        }
        const parsedRating = Number(rating);
        if(!isNaN(parsedRating) && parsedRating >= 1 && parsedRating <= 5){
            filter.rating = parsedRating;
        }

        // Total count
        const totalReviews = await Review.countDocuments(filter);

        // Get reviews
        const reviews = await Review.find(filter)
            .populate("user", "name email")
            .populate("product", "name image")
            .skip((page - 1) * limit)
            .limit(limit)
            .sort({createdAt: -1});

        // Response
        return responseHandler(res, 200, "Reviews fetched successfully", {
            reviews,
            totalReviews
        });
    }catch(error){
        return responseHandler(res, 500, "Internal server error.", null, error);
    }
};



// Get reviews By Product ID
export const getReviewsByProductId = async (req, res)=>{
    try{
        // Product ID From Params
        const {productId} = req.params;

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



// Get Single Review
export const getSingleReview = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 403, 'Access denied. You don’t have permission.')
        }


        // Review ID From Params
        const {id=""} = req.params;
        if(!id?.trim()){
            return responseHandler(res, 400, "Review ID is required.");
        }
        if(!mongoose.Types.ObjectId.isValid(id)){
            return responseHandler(res, 400, 'Invalid object ID.')
        }

        // Find Review
        const review = await Review.findById(id)
            .populate("user", "name email role profileImage createdAt")
            .populate("product", "name image");

        // Review Not Found
        if(!review){
            return responseHandler(res, 404, "Review not found.");
        }

        return responseHandler(res, 200, "Review fetched successfully.", review);
    }catch(error){
        return responseHandler(res, 500, "Internal server error.", null, error);
    }
};



// Delete Review
export const deleteReview = async (req, res)=>{
    try{
        // Review ID From Params
        const {id} = req.params;
        if(!id){
            return responseHandler(res, 400, "Review ID is required.");
        }

        // Find review
        const review = await Review.findById(id);
        if(!review){
            return responseHandler(res, 404, "Review not found.");
        }

        // Get current user
        const currentUser = req.user;

        // Role check
        const isAdmin = ["admin", "superadmin"].includes(currentUser.role);
        const isOwner = review.user.toString() === currentUser._id.toString();
        if(!isAdmin && !isOwner){
            return responseHandler(res, 403, "Access denied. You can only delete your own review.");
        }

        // NEW RULE: if user (not admin) and review is pending → block
        if(!isAdmin && review.status !== "approved"){
            return responseHandler(res, 403, "You can only delete published reviews.");
        }

        // Delete review
        await Review.findByIdAndDelete(id);

        return responseHandler(res, 200, "Review deleted successfully.");
    }catch(error){
        return responseHandler(res, 500, "Internal server error.", null, error);
    }
};



// Update Review
export const updateReview = async (req, res)=>{
    try{
        // Review Id From Params
        const {id} = req.params;
        if(!id?.trim()){
            return responseHandler(res, 400, "Review ID is required.");
        }
        if(!mongoose.Types.ObjectId.isValid(id)){
            return responseHandler(res, 400, "Invalid review ID.");
        }

        // Find Review By ID
        const review = await Review.findById(id);
        if(!review){
            return responseHandler(res, 404, "Review not found.");
        }

        // Current User From Middleware
        const currentUser = req.user;
        const isAdmin = ["admin", "superadmin"].includes(currentUser.role);
        const isOwner = review.user.toString() === currentUser._id.toString();

        // permission check
        if(!isAdmin && !isOwner){
            return responseHandler(res, 403, "Access denied. You can only update your own review.");
        }

        // NEW RULE: user cannot update if not approved
        if(!isAdmin && review.status !== "approved"){
            return responseHandler(res, 403, "You can only update published reviews.");
        }

        // Review Data From Body
        const {review: newText, rating, status} = req.body;

        // Validate
        if(!newText || newText.trim() === ""){
            return responseHandler(res, 400, "Review text is required.");
        }
        if(rating === undefined || rating === null){
            return responseHandler(res, 400, "Rating is required.");
        }
        const parsedRating = Number(rating);
        if(isNaN(parsedRating) || parsedRating < 1 || parsedRating > 5){
            return responseHandler(res, 400, "Rating must be between 1 and 5.");
        }

        // BUILD UPDATE DATA
        const updateData = {
            review: newText,
            rating: parsedRating,
        };

        // ADMIN can update status
        if(isAdmin){
            if(currentUser?._id?.toString() !== review?.user.toString() && !status){
                return responseHandler(res, 400, "Status is required.");
            }
            const allowedStatus = ["approved", "pending"];
            if(!allowedStatus.includes(status)){
                updateData.status = 'pending';
            }
            updateData.status = status;
        }else{
            updateData.status = "pending";
        }

        // UPDATE
        const updatedReview = await Review.findByIdAndUpdate(
            id,
            {$set: updateData},
            {new: true}
        )
        .populate("user", "name email role profileImage createdAt")
        .populate("product", "name image");


        // Create Update Review Notification
        if(currentUser?._id?.toString() === review?.user?.toString()){
            await Notification.create({
                type: 'review_updated',
                user: currentUser._id,
                message: `${currentUser?.name} updated and resubmitted a review.`,
                status: 'unread',
                review: updatedReview._id,
            })
        }



        return responseHandler(res, 200, "Review updated successfully.", updatedReview);
    }catch(error){
        return responseHandler(res, 500, "Internal server error.", null, error);
    }
};
