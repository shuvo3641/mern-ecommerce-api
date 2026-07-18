import { responseHandler } from "../utils/responseHandler.js"
import Category from "../models/category.model.js"
import Product from "../models/product.model.js"


// Get All category
export const getCategories = async (req, res)=>{
    try{
        // Filter Data
        let {page=1, limit=10} = req.query
        page = Number(page)
        limit = Number(limit)

        // Validate
        if(isNaN(page) || page < 1){
            return responseHandler(res, 400, 'Invalid page number.')
        }
        if(isNaN(limit) || limit < 1){
            return responseHandler(res, 400, 'Invalid limit value.')
        }

        // Count Categories
        const totalCategories = await Category.countDocuments({isActive: true})

        // Find Categories
        const categories = await Category.find({isActive: true})
        .skip((page - 1) * limit)
        .limit(limit)
        .sort({name: 1})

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



// Get Category By Slug
export const getCategoryBySlug = async (req, res)=>{
    try{
        // Slug From Params
        const {slug=''} = req.params

        // Validate
        if(!slug?.trim()){
            return responseHandler(res, 400, 'Category slug is required.')
        }

        // Find Category By Slug
        const category = await Category.findOne({
            slug: slug.trim(),
            isActive: true
        })
        if(!category){
            return responseHandler(res, 404, 'Category not found.')
        }

        return responseHandler(res, 200, 'Category fetched successfully.', category)
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}


