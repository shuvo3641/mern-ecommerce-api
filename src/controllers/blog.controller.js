import Blog from "../models/blog.model.js";
import BlogCategory from "../models/blogCategory.model.js";
import { generateSlug } from "../utils/generateSlug.js";
import { responseHandler } from "../utils/responseHandler.js"



// Create Blog
export const createBlog = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Get Blog Data From Body
        const {title, content, status, image, category} = req.body;

        // Validation
        if(!title || !title.trim()){
            return responseHandler(res, 400, "Blog title is required.");
        }
        if(!content || !content.trim()){
            return responseHandler(res, 400, "Blog content is required.");
        }
        if(!["drafted", "published"].includes(status)){
            return responseHandler(res, 400, "Invalid status.");
        }
        if(!category){
            return responseHandler(res, 400, "Blog category is required.");
        }
        if(!image || !image.url){
            return responseHandler(res, 400, "Blog image is required.");
        }

        // Check category exists in DB
        const categoryExists = await BlogCategory.findById(category);
        if(!categoryExists){
            return responseHandler(res, 404, "Category not found.");
        }

        // Generate Slug
        let slug = generateSlug(title)

        // Check Duplicate Slug
        const existingBlog = await Blog.findOne({slug});
        if(existingBlog){
            slug = slug + "-" + Date.now();
        }

        // Create Blog
        const newBlog = await Blog.create({
            name: title,
            slug,
            description: content,
            status,
            category,
            image: {
                url: image.url,
                altTag: image.altTag || title,
            },
        });

        return responseHandler(res, 201, "Blog created successfully.");
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}



// Get All Blogs
export const getAllBlogs = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Filter data From Query
        let {search="", status="", category="", page=1, limit=10} = req.query;
        page = parseInt(page);
        limit = parseInt(limit);

        // Filter Object
        let filter = {};

        // Search (name + description)
        if(search){
            filter.name = {$regex: search, $options: "i"}
        }
        if(status && ['drafted', 'published'].includes(status)){
            filter.status = status;
        }
        if(category){
            filter.category = category;
        }

        // Total Count
        const totalBlogs = await Blog.countDocuments(filter);

        // Get Blogs
        const blogs = await Blog.find(filter)
            .populate("category", "name slug")
            .sort({createdAt: -1})
            .skip((page - 1) * limit)
            .limit(limit);

        return responseHandler(res, 200, "Blogs fetched successfully.", {
            blogs,
            totalBlogs
        });
    }catch(error){
        return responseHandler(res, 500, "Internal server error.", null, error);
    }
};



// Delete Blog
export const deleteBlog = async (req, res)=>{
    try{
        // Get Current User
        const currentUser = req.user;
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, "Access denied. You don’t have permission.");
        }

        // Blog ID from params
        const {id} = req.params;
        if(!id){
            return responseHandler(res, 400, "Blog ID is required.");
        }

        // Find blog
        const blog = await Blog.findById(id);
        if(!blog){
            return responseHandler(res, 404, "Blog not found.");
        }

        // Delete blog
        await Blog.findByIdAndDelete(id);

        return responseHandler(res, 200, "Blog deleted successfully.");
    }catch(error){
        return responseHandler(res, 500, "Internal server error.", null, error);
    }
};



export const getSingleBlog = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user;
        if(!["superadmin", "admin"].includes(currentUser.role)){
            return responseHandler(res, 401, "Access denied. You don’t have permission.");
        }

        // Get ID From Params
        const {id} = req.params;
        if(!id){
            return responseHandler(res, 400, "Blog ID is required.");
        }

        // Find Blog By ID
        const blog = await Blog.findById(id)
            .populate("category")
            .lean();
        if(!blog){
            return responseHandler(res, 404, "Blog not found.");
        }

        return responseHandler(res, 200, "Blog fetched successfully.", blog);
    }catch(error){
        return responseHandler(res, 500, "Internal server error.", null, error);
    }
};



// Update Blog
export const updateBlog = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Get Blog Data From Body
        const {id, title, content, status, image, category} = req.body;

        // Validation
        if(!id){
            return responseHandler(res, 400, 'Blog ID is required.')
        }
        if(!title || !title.trim()){
            return responseHandler(res, 400, "Blog title is required.");
        }
        if(!content || !content.trim()){
            return responseHandler(res, 400, "Blog content is required.");
        }
        if(!["drafted", "published"].includes(status)){
            return responseHandler(res, 400, "Invalid status.");
        }
        if(!category){
            return responseHandler(res, 400, "Blog category is required.");
        }
        if(!image || !image.url){
            return responseHandler(res, 400, "Blog image is required.");
        }

        // Check Blog Exist
        const blog = await Blog.findById(id)
        if(!blog){
            return responseHandler(res, 404, 'Blog not found.')
        }

        // Check category exists in DB
        const categoryExists = await BlogCategory.findById(category);
        if(!categoryExists){
            return responseHandler(res, 404, "Category not found.");
        }

        // Update
        blog.name = title;
        blog.description = content;
        blog.status = status;
        blog.image = image;
        blog.category = category;
        await blog.save();

        return responseHandler(res, 200, "Blog updated successfully.");
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}
