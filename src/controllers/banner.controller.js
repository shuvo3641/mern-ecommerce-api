import Banner from "../models/banner.model.js";
import formidable from 'formidable'
import Category from "../models/category.model.js";
import Product from "../models/product.model.js";
import Brand from "../models/brand.model.js";
import Tag from "../models/tag.model.js";
import cloudinary from "../config/cloudinary.js";
import { responseHandler } from "../utils/responseHandler.js";


// Add Banner
export const createBanner = async (req, res)=>{
    try{
        // Get current user
        const currentUser = req.user;
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, "Access denied. You don’t have permission.");
        }

        // Parse form-data
        const form = formidable({});
        let fields, files;
        try{
            [fields, files] = await form.parse(req);
        }catch(err){
            return responseHandler(res, 500, "Form data parse failed.", null, err);
        }

        // Extract fields
        const linkType = fields?.linkType?.[0] || null;
        const linkId = fields?.linkId?.[0] || null;
        const title = fields?.title?.[0] || "";
        const subtitle = fields?.subtitle?.[0] || "";
        const buttonText = fields?.buttonText?.[0] || "";
        const status = fields?.status?.[0] || "active";
        const image = files?.image?.[0]?.filepath || null;

        // Validation
        if(!image){
            return responseHandler(res, 400, "Banner image is required.");
        }
        if(!linkType){
            return responseHandler(res, 400, "Link type is required.");
        }
        if(!linkId){
            return responseHandler(res, 400, `${linkType} is required.`);
        }
        if(!title.trim()){
            return responseHandler(res, 400, "Title is required.");
        }
        const allowedTypes = ["Category", "Product", "Brand", "Tag"];
        if(!allowedTypes.includes(linkType)){
            return responseHandler(res, 400, "Invalid link type.");
        }

        // Validate selected item exists in DB
        let existingItem = null;
        if(linkType === "Category"){
            existingItem = await Category.findById(linkId);
        }else if(linkType === "Product"){
            existingItem = await Product.findById(linkId);
        }else if(linkType === "Brand"){
            existingItem = await Brand.findById(linkId);
        }else if(linkType === "Tag"){
            existingItem = await Tag.findById(linkId);
        }
        if(!existingItem){
            return responseHandler(res, 404, `${linkType} not found or invalid selected item.`);
        }

        // Upload image
        let uploadedImage;
        try{
            uploadedImage = await cloudinary.uploader.upload(image);
        }catch(err){
            return responseHandler(res, 500, "Image upload failed.", null, err);
        }

        // Create banner
        await Banner.create({
            image: {
                url: uploadedImage.secure_url,
                public_id: uploadedImage.public_id
            },
            linkType,
            linkId,
            title: title.trim(),
            subtitle: subtitle.trim(),
            buttonText: buttonText.trim(),
            status
        });

        return responseHandler(res, 201, "Banner created successfully.");
    }catch(error){
        return responseHandler(res, 500, "Internal server error.", null, error);
    }
};



// Update Banner
export const updateBanner = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user;
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, "Access denied. You don’t have permission.");
        }

        // Form Data
        const form = formidable({});
        let fields, files;
        try{
            [fields, files] = await form.parse(req);
        }catch(err){
            return responseHandler(res, 500, "Form data parse failed.", null, err);
        }

        // Banner ID
        const bannerId = fields?.bannerId?.[0] || null;
        if(!bannerId){
            return responseHandler(res, 400, "Banner ID is required.");
        }

        // Find existing banner
        const banner = await Banner.findById(bannerId);
        if(!banner){
            return responseHandler(res, 404, "Banner not found.");
        }

        // Extract fields
        const linkType = fields?.linkType?.[0];
        const linkId = fields?.linkId?.[0];
        const title = fields?.title?.[0];
        const subtitle = fields?.subtitle?.[0];
        const buttonText = fields?.buttonText?.[0];
        const status = fields?.status?.[0];
        const image = files?.image?.[0]?.filepath;

        // Validate linkType
        const allowedTypes = ["Category", "Product", "Brand", "Tag"];
        if(linkType && !allowedTypes.includes(linkType)){
            return responseHandler(res, 400, "Invalid link type.");
        }

        // If linkType is provided → linkId must be provided
        if(linkType && !linkId){
            return responseHandler(res, 400, `${linkType} is required.`);
        }

        // Validate Selected Item
        if(linkType && linkId){
            let existingItem = null;
            if(linkType === "Category"){
                existingItem = await Category.findById(linkId);
            }else if(linkType === "Product"){
                existingItem = await Product.findById(linkId);
            }else if(linkType === "Brand"){
                existingItem = await Brand.findById(linkId);
            }else if(linkType === "Tag"){
                existingItem = await Tag.findById(linkId);
            }
            if(!existingItem){
                return responseHandler(res, 404, `${linkType} not found or invalid selected item.`);
            }
        }

        // IMAGE UPDATE
        let uploadedImage;
        if(image){
            try{
                uploadedImage = await cloudinary.uploader.upload(image);
                // delete old image
                if(banner.image?.public_id){
                    await cloudinary.uploader.destroy(banner.image.public_id);
                }
            }catch(err){
                return responseHandler(res, 500, "Image upload failed.", null, err);
            }
        }

        // BUILD UPDATE DATA
        const updateData = {};
        if(uploadedImage){
            updateData.image = {
                url: uploadedImage.secure_url,
                public_id: uploadedImage.public_id,
            };
        }
        if(linkType) updateData.linkType = linkType;
        if(linkId) updateData.linkId = linkId;
        if(title?.trim()) updateData.title = title.trim();
        if(subtitle !== undefined) updateData.subtitle = subtitle.trim();
        if(buttonText !== undefined) updateData.buttonText = buttonText.trim();
        if(status) updateData.status = status;

        // Update
        const updated = await Banner.findByIdAndUpdate(
            bannerId,
            updateData,
            {new: true}
        );

        return responseHandler(res, 200, "Banner updated successfully.");
    }catch(error){
        return responseHandler(res, 500, "Internal server error.", null, error);
    }
};



// Get Banners
export const getBanners = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user;
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, "Access denied. You don’t have permission.");
        }

        // QUERY FILTERS
        const status = req.query.status || "";
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;

        // Skip
        const skip = (page - 1) * limit;

        // BUILD FILTER OBJECT
        const filter = {};
        if(status && ['active', 'inactive'].includes(status)){
            filter.status = status;
        }

        // GET DATA
        const banners = await Banner.find(filter)
            .populate("linkId")
            .sort({createdAt: -1})
            .skip(skip)
            .limit(limit);

        // Total Banners
        const totalBanners = await Banner.countDocuments(filter);

        return responseHandler(res, 200, "Banners fetched successfully", {
            banners,
            totalBanners
        });
    }catch(error){
        return responseHandler(res, 500, "Internal server error.", null, error);
    }
};



// Delete Banner
export const deleteBanner = async (req, res)=>{
    try{
        // Current User From Middleware
        const currentUser = req.user;
        if(!["superadmin", "admin"].includes(currentUser.role)){
            return responseHandler(res, 401, "Access denied. You don’t have permission.");
        }

        // Get Banner Id From Params
        const {id} = req.params;
        if(!id){
            return responseHandler(res, 400, "Banner ID is required.");
        }

        // Find Banner By ID
        const banner = await Banner.findById(id);
        if(!banner){
            return responseHandler(res, 404, "Banner not found.");
        }

        // delete image from cloudinary
        if(banner.image?.public_id){
            try{
                await cloudinary.uploader.destroy(banner.image.public_id);
            }catch(err){
                console.log("Cloudinary delete error:", err);
            }
        }

        // Delete Banner
        await banner.deleteOne();

        return responseHandler(res, 200, "Banner deleted successfully.");
    }catch(error){
        return responseHandler(res, 500, "Internal server error.", null, error);
    }
};



// Toggle Banner Status
export const toggleBannerStatus = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user;
        if(!["superadmin", "admin"].includes(currentUser.role)){
            return responseHandler(res, 401, "Access denied. You don’t have permission.");
        }

        // Get Banner ID From Params
        const {id} = req.params;
        if(!id){
            return responseHandler(res, 400, "Banner ID is required.");
        }

        // Find Banner By ID
        const banner = await Banner.findById(id);
        if(!banner){
            return responseHandler(res, 404, "Banner not found.");
        }

        // toggle
        banner.status = banner.status === "active" ? "inactive" : "active";
        await banner.save();

        return responseHandler(res, 200, "Status updated successfully.");
    }catch(error){
        return responseHandler(res, 500, "Internal server error.", null, error);
    }
};