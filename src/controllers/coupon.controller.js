import Coupon from "../models/coupon.model.js";
import { responseHandler } from "../utils/responseHandler.js";


// Create Coupon
export const createCoupon = async (req, res)=>{
    try{
        // Curreng User From Middleware
        const currentUser = req.user;
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.');
        }

        // Coupon Data From Body
        let {code, discountType, amount, maxDiscount, startDate, expiryDate, minimumSpend, maximumSpend, usesLimitPerUser, totalUsesLimit, products, categories, tags, brands, description, status} = req.body;

        // VALIDATION
        if(!code?.trim()){
            return responseHandler(res, 400, "Coupon code is required.");
        }
        amount = Number(amount);
        if(isNaN(amount) || amount < 0){
            return responseHandler(res, 400, "Amount must be a valid positive number.");
        }
        if(discountType && !["fixed", "percentage"].includes(discountType)){
            return responseHandler(res, 400, "Invalid discount type.");
        }
        if(discountType === "percentage" && amount > 100){
            return responseHandler(res, 400, "Percentage discount cannot be greater than 100%.");
        }

        // NUMBER NORMALIZATION
        maxDiscount = Number(maxDiscount) || 0;
        minimumSpend = Number(minimumSpend) || 0;
        maximumSpend = maximumSpend !== undefined ? Number(maximumSpend) : null;
        usesLimitPerUser = Number(usesLimitPerUser) || 0;
        totalUsesLimit = Number(totalUsesLimit) || 0;

        // DATE HANDLING
        let start = null;
        let expiry = null;
        if(startDate){
            start = new Date(startDate);
            if(isNaN(start.getTime())){
                return responseHandler(res, 400, "Invalid startDate.");
            }
        }
        if(expiryDate){
            expiry = new Date(expiryDate);
            if(isNaN(expiry.getTime())){
                return responseHandler(res, 400, "Invalid expiryDate.");
            }
        }
        if(start && expiry && expiry < start){
            return responseHandler(res, 400, "Expiry date must be after start date.");
        }

        // NORMALIZE CODE
        const couponCode = code.trim().toUpperCase();

        // DUPLICATE CHECK
        const exists = await Coupon.findOne({code: couponCode});
        if(exists){
            return responseHandler(res, 409, "Coupon code already exists.");
        }

        // CREATE
        const newCoupon = await Coupon.create({
            code: couponCode,
            discountType: discountType || "fixed",
            amount,

            maxDiscount,
            ...(start && { startDate: start }),
            ...(expiry && { expiryDate: expiry }),

            minimumSpend,
            maximumSpend,

            usesLimitPerUser,
            totalUsesLimit,

            products: Array.isArray(products) ? products : [],
            categories: Array.isArray(categories) ? categories : [],
            tags: Array.isArray(tags) ? tags : [],
            brands: Array.isArray(brands) ? brands : [],

            description: description || "",
            status: status || "active"
        });

        return responseHandler(res, 201, "Coupon created successfully.", newCoupon);
    }catch(error){
        return responseHandler(res, 500, "Internal server error.", null, error);
    }
};



// Get Coupons
export const getCoupons = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Query Params
        let {search, status, page, limit} = req.query;

        // Default Pagination
        page = Number(page) || 1;
        limit = Number(limit) || 10;
        const skip = (page - 1) * limit;

        // Build Query
        let query = {};

        if(search?.trim()){
            query.code = { $regex: search.trim(), $options: "i" } // Case-insensitive search
        }
        if(status && ["active", "inactive"].includes(status)){
            query.status = status;
        }

        // Total Count
        const totalCoupons = await Coupon.countDocuments(query);

        // Get Coupons
        const coupons = await Coupon.find(query)
            .sort({createdAt: -1})
            .skip(skip)
            .limit(limit)
            .populate("products categories tags brands");

        return responseHandler(res, 200, "Coupons fetched successfully.", {
            totalCoupons,
            coupons
        });
    }catch(error){
        return responseHandler(res, 500, "Internal server error.", null, error);
    }
};



// Update Coupon
export const updateCoupon = async (req, res) => {
    try {
        // Current User From Middleware
        const currentUser = req.user;
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.');
        }

        // Body Data
        let {id, code, discountType, amount, maxDiscount, startDate, expiryDate, minimumSpend, maximumSpend, usesLimitPerUser, totalUsesLimit, products, categories, tags, brands, description, status} = req.body;

        // Find existing coupon
        const coupon = await Coupon.findById(id);
        if(!coupon){
            return responseHandler(res, 404, "Coupon not found.");
        }

        // VALIDATION

        // Code validation + duplicate check
        let couponCode;
        if(code){
            if(!code.trim()){
                return responseHandler(res, 400, "Coupon code is required.");
            }
            couponCode = code.trim().toUpperCase();
            const exists = await Coupon.findOne({
                code: couponCode,
                _id: {$ne: id} 
            });
            if(exists){
                return responseHandler(res, 409, "Coupon code already exists.");
            }
        }

        // Discount type validation
        if(discountType && !["fixed", "percentage"].includes(discountType)){
            return responseHandler(res, 400, "Invalid discount type.");
        }

        // Amount validation
        if (amount !== undefined) {
            amount = Number(amount);
            if(isNaN(amount) || amount < 0){
                return responseHandler(res, 400, "Amount must be a valid positive number.");
            }

            // percentage rule
            const type = discountType || coupon.discountType;
            if(type === "percentage" && amount > 100){
                return responseHandler(res, 400, "Percentage discount cannot be greater than 100%.");
            }
        }

        // Number normalization
        if (maxDiscount !== undefined) maxDiscount = Number(maxDiscount) || 0;
        if (minimumSpend !== undefined) minimumSpend = Number(minimumSpend) || 0;
        if (maximumSpend !== undefined) maximumSpend = maximumSpend !== null ? Number(maximumSpend) : null;
        if (usesLimitPerUser !== undefined) usesLimitPerUser = Number(usesLimitPerUser) || 0;
        if (totalUsesLimit !== undefined) totalUsesLimit = Number(totalUsesLimit) || 0;

        // Date validation
        let start = coupon.startDate;
        let expiry = coupon.expiryDate;

        if(startDate !== undefined){
            start = startDate ? new Date(startDate) : null;
            if(start && isNaN(start.getTime())){
                return responseHandler(res, 400, "Invalid startDate.");
            }
        }

        if(expiryDate !== undefined){
            expiry = expiryDate ? new Date(expiryDate) : null;
            if(expiry && isNaN(expiry.getTime())){
                return responseHandler(res, 400, "Invalid expiryDate.");
            }
        }

        if(start && expiry && expiry < start){
            return responseHandler(res, 400, "Expiry date must be after start date.");
        }

        // UPDATE DATA 
        const updateData = {};

        if (couponCode) updateData.code = couponCode;
        if (discountType) updateData.discountType = discountType;
        if (amount !== undefined) updateData.amount = amount;

        if (maxDiscount !== undefined) updateData.maxDiscount = maxDiscount;
        if (startDate !== undefined) updateData.startDate = start;
        if (expiryDate !== undefined) updateData.expiryDate = expiry;

        if (minimumSpend !== undefined) updateData.minimumSpend = minimumSpend;
        if (maximumSpend !== undefined) updateData.maximumSpend = maximumSpend;

        if (usesLimitPerUser !== undefined) updateData.usesLimitPerUser = usesLimitPerUser;
        if (totalUsesLimit !== undefined) updateData.totalUsesLimit = totalUsesLimit;

        if (products) updateData.products = Array.isArray(products) ? products : [];
        if (categories) updateData.categories = Array.isArray(categories) ? categories : [];
        if (tags) updateData.tags = Array.isArray(tags) ? tags : [];
        if (brands) updateData.brands = Array.isArray(brands) ? brands : [];

        if (description !== undefined) updateData.description = description;
        if (status) updateData.status = status;

        // UPDATE
        const updatedCoupon = await Coupon.findByIdAndUpdate(
            id,
            { $set: updateData },
            { new: true, runValidators: true }
        );

        return responseHandler(res, 200, "Coupon updated successfully.", updatedCoupon);
    }catch(error){
        return responseHandler(res, 500, "Internal server error.", null, error);
    }
};



// Toggle Coupon Status
export const toggleCouponStatus = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Get Coupon ID from params
        const {id} = req.params;
        if(!id){
            return responseHandler(res, 400, "Coupon ID is required.")
        }

        // Find Coupon
        const coupon = await Coupon.findById(id);
        if(!coupon){
            return responseHandler(res, 404, "Coupon not found.")
        }

        // Toggle Status
        coupon.status = coupon.status === "active" ? "inactive" : "active";
        await coupon.save();

        return responseHandler(res, 200, `Coupon status updated to '${coupon.status}'.`);
    }catch(error){
        return responseHandler(res, 500, "Internal server error.", null, error);
    }
};



// Delete Coupon
export const deleteCoupon = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Get Coupon ID from params
        const {id} = req.params;
        if(!id){
            return responseHandler(res, 400, "Coupon ID is required.")
        }

        // Find Coupon
        const coupon = await Coupon.findById(id);
        if(!coupon){
            return responseHandler(res, 404, "Coupon not found.")
        }

        // Delete Coupon
        await Coupon.findByIdAndDelete(id)

        return responseHandler(res, 200, "Coupon deleted successfully.");
    }catch(error){
        return responseHandler(res, 500, "Internal server error.", null, error);
    }
};