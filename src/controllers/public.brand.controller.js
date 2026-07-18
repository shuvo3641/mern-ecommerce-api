import { responseHandler } from "../utils/responseHandler.js"
import Brand from "../models/brand.model.js"
import Product from "../models/product.model.js"



// Get All brand
export const getBrands = async (req, res)=>{
    try{
        let {page= 1, limit= 10} = req.query
        page = Number(page)
        limit = Number(limit)

        // Validate
        if(isNaN(page) || page < 1){
            return responseHandler(res, 400, 'Invalid page number.')
        }
        if(isNaN(limit) || limit < 1){
            return responseHandler(res, 400, 'Invalid limit value.')
        }

        // Count Brands
        const totalBrands = await Brand.countDocuments({isActive: true})

        // Find All Brands
        const brands = await Brand.find({isActive: true})
        .skip((page - 1) * limit)
        .limit(limit)
        .sort({name: 1})

        // Brands With Product Count
        const brandsWithProductCount = await Promise.all(
            brands.map(async (brand)=>{
                let productCount = await Product.countDocuments({brands: {$in: [brand._id]}})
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


