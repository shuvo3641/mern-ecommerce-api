import formidable from "formidable"
import { responseHandler } from "../utils/responseHandler.js"
import { generateSlug } from "../utils/generateSlug.js"
import Brand from "../models/brand.model.js"
import cloudinary from "../config/cloudinary.js"
import Product from "../models/product.model.js" // Keep if you want to check product counts


// Add Brand
export const addBrand = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }
        
        // Get Brand Data From Formidable
        const form = formidable({})
        let fields
        let files
        try{
            [fields, files] = await form.parse(req)
        }catch(err){
            return responseHandler(res, 500, 'Form data parse failed.', null, err)
        }

        // Extract Form Data
        const name = fields?.name?.[0] || null
        let slug = fields?.slug?.[0] || ''
        const shortDesc = fields?.shortDesc?.[0] || ''
        const image = files?.image?.[0]?.filepath || null
        if(!slug || slug === 'undefined'){
            slug = ''
        }

        // Validate
        if(!name?.trim()){
            return responseHandler(res, 400, 'Brand name is required.')
        }
        if(shortDesc && shortDesc.length > 200){
            return responseHandler(res, 400, 'Description cannot exceed 200 characters.')
        }

        // Generate Slug
        let baseSlug = generateSlug(slug || name)
        let newSlug = baseSlug

        // Check Slug Exist
        let existingSlug = await Brand.findOne({slug: newSlug})
        while(existingSlug){
            newSlug = `${baseSlug}-${Date.now()}`
            existingSlug = await Brand.findOne({slug: newSlug})
        }

        // Upload Image To Cloudinary
        let uploadedImage
        if(image){
            try{
                uploadedImage = await cloudinary.uploader.upload(image)
            }catch(err){
                return responseHandler(res, 500, 'Image upload failed.', null, err)
            }
        }

        // Create Brand
        const newBrand = await Brand.create({
            name,
            slug: newSlug,
            description: shortDesc,
            image: {
                url: uploadedImage ? uploadedImage.secure_url : '',
                publicId: uploadedImage ? uploadedImage.public_id : ''
            } 
        })

        return responseHandler(res, 201, 'Brand created successfully.', newBrand)
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}


// Get All brand
export const getAllBrands = async (req, res)=>{
    try{
        let {search= '', status= '', featured= '', page= 1, limit= 10} = req.query
        page = Number(page)
        limit = Number(limit)

        // Validate
        if(status && !['active', 'inactive'].includes(status)){
            return responseHandler(res, 400, 'Invalid status value.')
        }
        if(featured && !['featured', 'not-featured'].includes(featured)){
            return responseHandler(res, 400, 'Invalid featured value.')
        }
        if(isNaN(page) || page < 1){
            return responseHandler(res, 400, 'Invalid page number.')
        }
        if(isNaN(limit) || limit < 1){
            return responseHandler(res, 400, 'Invalid limit value.')
        }

        // Filter
        let filter = {}
        if(search?.trim()){
            filter.name = {$regex: search, $options: 'i'}
        }
        if(status){
            if(status === 'active'){
                filter.isActive = true
            }else{
                filter.isActive = false
            }
        }
        if(featured){
            if(featured === 'featured'){
                filter.isFeatured = true
            }else{
                filter.isFeatured = false
            }
        }

        // Count Brands
        const totalBrands = await Brand.countDocuments(filter)

        // Find All Brands
        const brands = await Brand.find(filter)
        .skip((page - 1) * limit)
        .limit(limit)
        .sort({createdAt: -1})

        // Brands With Product Count
        const brandsWithProductCount = await Promise.all(
            brands.map(async (brand)=>{
                let productCount = await Product.countDocuments({brand: brand._id})
                return {
                    ...brand.toObject(),
                    productCount
                }
            })
        )

        return responseHandler(res, 200, 'Brands fetched successfully.', {
            brands: brandsWithProductCount,
            totalBrands
        })
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}


// Update Brand
export const updateBrand = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }
        
        // Get Brand Data From Formidable
        const form = formidable({})
        let fields
        let files
        try{
            [fields, files] = await form.parse(req)
        }catch(err){
            return responseHandler(res, 500, 'Form data parse failed.', null, err)
        }

        // Extract Form Data
        const name = fields?.name?.[0] || null
        let slug = fields?.slug?.[0] || null
        const shortDesc = fields?.shortDesc?.[0] || ''
        const brandId = fields?.brandId?.[0] || ''
        const image = files?.image?.[0]?.filepath || null
        if(!slug || slug === 'undefined'){
            slug = ''
        }

        // Validate
        if(!name?.trim()){
            return responseHandler(res, 400, 'Brand name is required.')
        }
        if(shortDesc && shortDesc.length > 200){
            return responseHandler(res, 400, 'Description cannot exceed 200 characters.')
        }
        if(!brandId){
            return responseHandler(res, 400, 'Brand id is required.')
        }

        // Find Brand
        const brand = await Brand.findById(brandId)
        if(!brand){
            return responseHandler(res, 404, 'Brand not found.')
        }

        // Generate Slug
        let baseSlug = generateSlug(slug ? slug : name)
        let newSlug = baseSlug

        // Check Slug Exist
        let existingSlug = await Brand.findOne({slug: newSlug, _id: {$ne: brandId}})
        while(existingSlug){
            newSlug = `${baseSlug}-${Date.now()}`
            existingSlug = await Brand.findOne({slug: newSlug, _id: {$ne: brandId}})
        }

        // Upload Image To Cloudinary
        let uploadedImage
        if(image){
            // Upload New
            try{
                uploadedImage = await cloudinary.uploader.upload(image)
            }catch(err){
                return responseHandler(res, 500, 'Image upload failed.', null, err)
            }

            // Delete Prev
            try{
                await cloudinary.uploader.destroy(brand.image.publicId)
            }catch(err){
                console.error("Image delete failed", err);
                // return responseHandler(res, 500, 'Image delete failed.', null, err)
            }
        }

        // Save Data
        brand.name = name
        brand.slug = newSlug
        brand.description = shortDesc
        brand.image.url = uploadedImage ? uploadedImage?.secure_url : brand.image.url
        brand.image.publicId = uploadedImage ? uploadedImage?.public_id : brand.image.publicId
        await brand.save()

        return responseHandler(res, 201, 'Brand updated successfully.')
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}


// Delete Brand
export const deleteBrand = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Get Brand Id From Params
        let {brandId} = req.params
        brandId = brandId?.toString()

        // Validate
        if(!brandId){
            return responseHandler(res, 400, 'Brand id is required.')
        }

        // Find Brand
        const brand = await Brand.findById(brandId)
        if(!brand){
            return responseHandler(res, 404, 'Brand not found.')
        }

        // Brand Product Count
        const productCount = await Product.countDocuments({brand: brandId})
        if(productCount > 0){
            return responseHandler(res, 400, 'Cannot delete brand because it has associated products.')
        }

        // Delete Brand Image From Cloudinary
        if(brand.image && brand.image.publicId){
            try{
                await cloudinary.uploader.destroy(brand.image.publicId)
            }catch(err){
                console.error('Image delete failed.', err)
            }
        }

        // Delete Brand
        await Brand.findByIdAndDelete(brandId)

        return responseHandler(res, 201, 'Brand deleted successfully.')
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}


// Featured Brand
export const featuredBrand = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Get Brand Id From Params
        let {brandId} = req.params
        if(!brandId){
            return responseHandler(res, 400, 'Brand id is required.')
        }

        // Find Brand By ID
        const brand = await Brand.findById(brandId)
        if(!brand){
            return responseHandler(res, 404, 'Brand not found.')
        }

        // Toggle Featured
        brand.isFeatured = !brand.isFeatured
        await brand.save()

        return responseHandler(res, 200, `Brand ${brand.isFeatured ? 'marked as featured' : 'removed from featured'} successfully.`)
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}


// Status Brand
export const toggleBrandStatus = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Get Brand Id From Params
        let {brandId} = req.params
        if(!brandId){
            return responseHandler(res, 400, 'Brand id is required.')
        }

        // Find Brand By ID
        const brand = await Brand.findById(brandId)
        if(!brand){
            return responseHandler(res, 404, 'Brand not found.')
        }

        // Toggle Status
        brand.isActive = !brand.isActive
        await brand.save()

        return responseHandler(res, 200, `Brand ${brand.isActive ? 'activated' : 'deactivated'} successfully.`)
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}