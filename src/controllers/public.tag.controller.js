import { responseHandler } from "../utils/responseHandler.js"
import Tag from "../models/tag.model.js"
import Product from "../models/product.model.js"


// Get All Tags
export const getTags = async (req, res)=>{
    try{
        // Get Tag Filter Data From Query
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

        // Count Tags
        const totalTags = await Tag.countDocuments({isActive: true})

        // Find Tags
        const tags = await Tag.find({isActive: true})
            .skip((page - 1) * limit)
            .limit(limit)
            .sort({name: 1})

        // Tags with Product Count
        const tagsWithProductCount = await Promise.all(
            tags.map(async (tag)=>{
                const productCount = await Product.countDocuments({ tags: {$in: [tag._id]}})
                return {
                    ...tag.toObject(),
                    productCount
                }
            })
        )

        return responseHandler(res, 200, 'Tags fetched successfully.', {
            tags: tagsWithProductCount,
            totalTags
        })
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}


