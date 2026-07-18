import { responseHandler } from "../utils/responseHandler.js"
import { generateSlug } from "../utils/generateSlug.js"
import Tag from "../models/tag.model.js"
import Product from "../models/product.model.js"


// Add Tag
export const addTag = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Get data from JSON body
        const { name, slug: slugInput='', shortDesc='' } = req.body

        // Validate
        if(!name?.trim()){
            return responseHandler(res, 400, 'Tag name is required.')
        }
        if(shortDesc && shortDesc.length > 200){
            return responseHandler(res, 400, 'Description cannot exceed 200 characters.')
        }

        // Generate Slug
        let baseSlug = generateSlug(slugInput || name)
        let newSlug = baseSlug

        // Check slug uniqueness
        let existingSlug = await Tag.findOne({slug: newSlug})
        while(existingSlug){
            newSlug = `${baseSlug}-${Date.now()}`
            existingSlug = await Tag.findOne({ slug: newSlug })
        }

        // Create Tag
        const newTag = await Tag.create({
            name,
            slug: newSlug,
            description: shortDesc
        })

        return responseHandler(res, 201, 'Tag created successfully.', newTag)
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}


// Get All Tags
export const getAllTags = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }
        

        // Get Tag Filter Data From Query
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
            filter.name = { $regex: search, $options: 'i' }
        }
        if(status){
            filter.isActive = status === 'active'
        }
        if(featured){
            filter.isFeatured = featured === 'featured'
        }

        // Count Tags
        const totalTags = await Tag.countDocuments(filter)

        // Find Tags
        const tags = await Tag.find(filter)
            .skip((page - 1) * limit)
            .limit(limit)
            .sort({ createdAt: -1 })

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


// Update Tag
export const updateTag = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Get data from JSON body
        const {tagId, name, slug: slugInput = '', shortDesc = ''} = req.body

        // Validate
        if(!tagId){
            return responseHandler(res, 400, 'Tag ID is required.')
        }
        if(!name?.trim()){
            return responseHandler(res, 400, 'Tag name is required.')
        }

        // Find existing tag
        const tag = await Tag.findById(tagId)
        if(!tag){
            return responseHandler(res, 404, 'Tag not found.')
        }

        // Generate Slug
        let baseSlug = generateSlug(slugInput || name)
        let newSlug = baseSlug
        let existingSlug = await Tag.findOne({slug: newSlug, _id: {$ne: tagId}})
        while (existingSlug) {
            newSlug = `${baseSlug}-${Date.now()}`
            existingSlug = await Tag.findOne({ slug: newSlug, _id: { $ne: tagId } })
        }

        // Update Tag
        tag.name = name
        tag.slug = newSlug
        tag.description = shortDesc
        await tag.save()

        return responseHandler(res, 200, 'Tag updated successfully.', tag)
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}


// Delete Tag
export const deleteTag = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Get Tag Id from Params
        let {tagId} = req.params
        tagId = tagId?.toString()
        if(!tagId){
            return responseHandler(res, 400, 'Tag id is required.')
        }

        // Find Tag By ID
        const tag = await Tag.findById(tagId)
        if(!tag){
            return responseHandler(res, 404, 'Tag not found.')
        }

        // Check if tag is used in any product
        const productCount = await Product.countDocuments({tags: {$in: [tagId]}})
        if(productCount > 0){
            return responseHandler(res, 400, 'Cannot delete tag because it is associated with products.')
        }

        // Delete Tag
        await Tag.findByIdAndDelete(tagId)

        return responseHandler(res, 201, 'Tag deleted successfully.')
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}


// Featured Tag
export const featuredTag = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Get tag ID From Params
        let {tagId} = req.params
        if(!tagId){
            return responseHandler(res, 400, 'Tag id is required.')
        }

        // Find Tag By ID
        const tag = await Tag.findById(tagId)
        if(!tag){
            return responseHandler(res, 404, 'Tag not found.')
        }

        // Toggle Featured
        tag.isFeatured = !tag.isFeatured
        await tag.save()

        return responseHandler(res, 200, `Tag ${tag.isFeatured ? 'marked as featured' : 'removed from featured'} successfully.`)
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}


// Toggle Tag Status
export const toggleTagStatus = async (req, res)=>{
    try {
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Get Tag ID From Params
        let {tagId} = req.params
        if(!tagId){
            return responseHandler(res, 400, 'Tag id is required.')
        }

        // Find Tag By ID
        const tag = await Tag.findById(tagId)
        if(!tag){
            return responseHandler(res, 404, 'Tag not found.')
        }

        // Toggle Status
        tag.isActive = !tag.isActive
        await tag.save()

        return responseHandler(res, 200, `Tag ${tag.isActive ? 'activated' : 'deactivated'} successfully.`)
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}