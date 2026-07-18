import formidable from "formidable"
import { responseHandler } from "../utils/responseHandler.js"
import { generateSlug } from "../utils/generateSlug.js"
import Category from "../models/category.model.js"
import cloudinary from "../config/cloudinary.js"
import Product from "../models/product.model.js"


// Add Category
export const addCategory = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }
        
        // Get Category Data From Formidable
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
            return responseHandler(res, 400, 'Category name is required.')
        }
        if(shortDesc && shortDesc.length > 200){
            return responseHandler(res, 400, 'Description cannot exceed 200 characters.')
        }

        // Generate Slug
        let baseSlug = generateSlug(slug || name)
        let newSlug = baseSlug

        // Check Slug Exist
        let existingSlug = await Category.findOne({slug: newSlug})
        while(existingSlug){
            newSlug = `${baseSlug}-${Date.now()}`
            existingSlug = await Category.findOne({slug: newSlug})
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

        // Create Category
        const newCategory = await Category.create({
            name,
            slug: newSlug,
            description: shortDesc,
            image: {
                url: uploadedImage ? uploadedImage.secure_url : '',
                publicId: uploadedImage ? uploadedImage.public_id : ''
            }
        })

        return responseHandler(res, 201, 'Category created successfully.', newCategory)
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}


// Get All category
export const getAllCategories = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }
        
        // Filter Data From Query
        let {search='', status='', featured='', page=1, limit=10} = req.query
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

        // Count Categories
        const totalCategories = await Category.countDocuments(filter)

        // Find All Categories
        const categories = await Category.find(filter)
        .skip((page - 1) * limit)
        .limit(limit)
        .sort({createdAt: -1})

        // Categories With Product Count
        const categoriesWithProductCount = await Promise.all(
            categories.map(async (cate)=>{
                let productCount = await Product.countDocuments({categories: {$in: [cate._id]}})
                return {
                    ...cate.toObject(),
                    productCount
                }
            })
        )

        return responseHandler(res, 200, 'Categories fetched successfully.', {
            categories: categoriesWithProductCount,
            totalCategories
        })
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}


// Update Category
export const updateCategory = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }
        
        // Get Category Data From Formidable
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
        const categoryId = fields?.categoryId?.[0] || ''
        const image = files?.image?.[0]?.filepath || null
        if(!slug || slug === 'undefined'){
            slug = ''
        }

        // Validate
        if(!name?.trim()){
            return responseHandler(res, 400, 'Category name is required.')
        }
        if(shortDesc && shortDesc.length > 200){
            return responseHandler(res, 400, 'Description cannot exceed 200 characters.')
        }
        if(!categoryId){
            return responseHandler(res, 400, 'Category id is required.')
        }

        // Find Category
        const category = await Category.findById(categoryId)
        if(!category){
            return responseHandler(res, 404, 'Category not found.')
        }

        // Generate Slug
        let baseSlug = generateSlug(slug ? slug : name)
        let newSlug = baseSlug

        // Check Slug Exist
        let existingSlug = await Category.findOne({slug: newSlug, _id: {$ne: categoryId}})
        while(existingSlug){
            newSlug = `${baseSlug}-${Date.now()}`
            existingSlug = await Category.findOne({slug: newSlug, _id: {$ne: categoryId}})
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
                await cloudinary.uploader.destroy(category.image.publicId)
            }catch(err){
                console.error("Image delete failed", err);
                // return responseHandler(res, 500, 'Image delete failed.', null, err)
            }
        }

        // Save Data
        category.name = name
        category.slug = newSlug
        category.description = shortDesc
        category.image.url = uploadedImage ? uploadedImage?.secure_url : category.image.url
        category.image.publicId = uploadedImage ? uploadedImage?.public_id : category.image.publicId
        await category.save()

        return responseHandler(res, 201, 'Category updated successfully.')
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}


// Delete Category
export const deleteCategory = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Get Category Id From Params
        let {categoryId} = req.params
        categoryId = categoryId?.toString()

        // Validate
        if(!categoryId){
            return responseHandler(res, 400, 'Category id is required.')
        }

        // Find Category
        const category = await Category.findById(categoryId)
        if(!category){
            return responseHandler(res, 404, 'Category not found.')
        }

        // Category Product Count
        const productCount = await Product.countDocuments({categories: categoryId})
        if(productCount > 0){
            return responseHandler(res, 400, 'Cannot delete category because it has associated products.')
        }

        // Delete Category Image From Cloudinary
        if(category.image && category.image.publicId){
            try{
                await cloudinary.uploader.destroy(category.image.publicId)
            }catch(err){
                console.error('Image delete failed.', err)
            }
        }

        // Delete Category
        await Category.findByIdAndDelete(categoryId)

        return responseHandler(res, 200, 'Category deleted successfully.')
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}


// Featured Category
export const featuredCategory = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Get Category Id From Params
        let {categoryId} = req.params
        if(!categoryId){
            return responseHandler(res, 400, 'Category id is required.')
        }

        // Find Category By ID
        const category = await Category.findById(categoryId)
        if(!category){
            return responseHandler(res, 404, 'Category not found.')
        }

        // Toggle Featured
        category.isFeatured = !category.isFeatured
        await category.save()

        return responseHandler(res, 200, `Category ${category.isFeatured ? 'marked as featured' : 'removed from featured'} successfully.`)
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}


// Status Category
export const toggleCategoryStatus = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Get Category Id From Params
        let {categoryId} = req.params
        if(!categoryId){
            return responseHandler(res, 400, 'Category id is required.')
        }

        // Find Category By ID
        const category = await Category.findById(categoryId)
        if(!category){
            return responseHandler(res, 404, 'Category not found.')
        }

        // Toggle Status
        category.isActive = !category.isActive
        await category.save()

        return responseHandler(res, 200, `Category ${category.isActive ? 'activated' : 'deactivated'} successfully.`)
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}