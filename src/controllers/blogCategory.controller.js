import { responseHandler } from "../utils/responseHandler.js"
import { generateSlug } from "../utils/generateSlug.js"
import BlogCategory from "../models/blogCategory.model.js"
import Blog from "../models/blog.model.js"


// Add Blog Category
export const addBlogCategory = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Get data from JSON body
        const {name, slug: slugInput='', shortDesc=''} = req.body

        // Validate
        if(!name?.trim()){
            return responseHandler(res, 400, 'Blog category name is required.')
        }
        if(shortDesc && shortDesc.length > 200){
            return responseHandler(res, 400, 'Description cannot exceed 200 characters.')
        }

        // Generate Slug
        let baseSlug = generateSlug(slugInput || name)
        let newSlug = baseSlug

        // Check slug uniqueness
        let existingSlug = await BlogCategory.findOne({slug: newSlug})
        while(existingSlug){
            newSlug = `${baseSlug}-${Date.now()}`
            existingSlug = await BlogCategory.findOne({ slug: newSlug })
        }

        // Create Blog Category
        await BlogCategory.create({
            name,
            slug: newSlug,
            description: shortDesc
        })

        return responseHandler(res, 201, 'Blog category created successfully.')
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}


// Get All Blog Categories
export const getAllBlogCategories = async (req, res)=>{
    try{
        // Get Tag Filter Data From Query
        let {search='', status='', page=1, limit=10} = req.query
        page = Number(page)
        limit = Number(limit)

        // Validate
        if(status && !['active', 'inactive'].includes(status)){
            return responseHandler(res, 400, 'Invalid status value.')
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

        // Count Tags
        const totalBlogCategories = await BlogCategory.countDocuments(filter)

        // Find Tags
        const blogCategories = await BlogCategory.find(filter)
            .skip((page - 1) * limit)
            .limit(limit)
            .sort({createdAt: -1})

        // Blog Categories With Blog Count
        const blogCategoriesWithBlogCount = await Promise.all(
            blogCategories.map(async (blogCategory)=>{
                const blogCount = await Blog.countDocuments({category: blogCategory._id})
                return {
                    ...blogCategory.toObject(),
                    blogCount
                }
            })
        )

        return responseHandler(res, 200, 'Blog categories fetched successfully.', {
            blogCategories: blogCategoriesWithBlogCount,
            totalBlogCategories
        })
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}


// Update Blog Category
export const updateBlogCategory = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Get data from JSON body
        const {blogCategoryId, name, slug: slugInput = '', shortDesc = ''} = req.body

        // Validate
        if(!blogCategoryId){
            return responseHandler(res, 400, 'Blog category ID is required.')
        }
        if(!name?.trim()){
            return responseHandler(res, 400, 'Blog category name is required.')
        }

        // Find existing tag
        const blogCategory = await BlogCategory.findById(blogCategoryId)
        if(!blogCategory){
            return responseHandler(res, 404, 'Blog category not found.')
        }

        // Generate Slug
        let baseSlug = generateSlug(slugInput || name)
        let newSlug = baseSlug
        let existingSlug = await BlogCategory.findOne({slug: newSlug, _id: {$ne: blogCategoryId}})
        while (existingSlug) {
            newSlug = `${baseSlug}-${Date.now()}`
            existingSlug = await BlogCategory.findOne({slug: newSlug, _id: {$ne: blogCategoryId}})
        }

        // Update Tag
        blogCategory.name = name
        blogCategory.slug = newSlug
        blogCategory.description = shortDesc
        await blogCategory.save()

        return responseHandler(res, 200, 'Blog category updated successfully.')
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}


// Delete Blog Category
export const deleteBlogCategory = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Get Blog Category Id from Params
        let {blogCategoryId} = req.params
        blogCategoryId = blogCategoryId?.toString()
        if(!blogCategoryId){
            return responseHandler(res, 400, 'Blog category ID is required.')
        }

        // Find Blog Category By ID
        const blogCategory = await BlogCategory.findById(blogCategoryId)
        if(!blogCategory){
            return responseHandler(res, 404, 'Blog category not found.')
        }

        // CHECK: If category used in blogs
        const blogCount = await Blog.countDocuments({category: blogCategoryId})
        if(blogCount > 0){
            return responseHandler(res, 400, 'Cannot delete this category because it is used in blogs.')
        }

        // Delete Tag
        await BlogCategory.findByIdAndDelete(blogCategoryId)

        return responseHandler(res, 200, 'Blog category deleted successfully.')
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}


// Toggle Blog Category Status
export const toggleBlogCategoryStatus = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Get Blog Category Id From Params
        let {blogCategoryId} = req.params
        if(!blogCategoryId){
            return responseHandler(res, 400, 'Blog category id is required.')
        }

        // Find Blog Category By ID
        const blogCategory = await BlogCategory.findById(blogCategoryId)
        if(!blogCategory){
            return responseHandler(res, 404, 'Blog category not found.')
        }

        // Toggle Status
        blogCategory.isActive = !blogCategory.isActive
        await blogCategory.save()

        return responseHandler(res, 200, `Blog category ${blogCategory.isActive ? 'activated' : 'deactivated'} successfully.`)
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}