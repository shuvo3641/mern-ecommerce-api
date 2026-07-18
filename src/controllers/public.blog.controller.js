import Blog from "../models/blog.model.js";
import BlogCategory from "../models/blogCategory.model.js";
import { responseHandler } from "../utils/responseHandler.js"


// Get Blogs
export const getBlogs = async (req, res)=>{
    try{
        // Filter Data From Query
        let {search, category, page=1, limit=10} = req.query;
        page = Number(page);
        limit = Number(limit);

        // Validation
        if(isNaN(page) || page < 1){
            return responseHandler(res, 400, "Invalid page number.");
        }
        if(isNaN(limit) || limit < 1){
            return responseHandler(res, 400, "Invalid limit value.");
        }

        // Query object
        const query = {
            status: 'published'
        };

        // Category filter
        let categoryId
        if(category?.trim()){
            const cat = await BlogCategory.findOne({slug: category.trim()});
            if(!cat){
                return responseHandler(res, 404, "Category not found.");
            }
            categoryId = cat._id;
        }
        if(category?.trim()){
            query.category = categoryId;
        }
        
        // Search filter
        if(search?.trim()){
            query.name = {$regex: search.trim(), $options: "i"};
        }

        // Count total blogs
        const totalBlogs = await Blog.countDocuments(query);

        // Get blogs
        const blogs = await Blog.find(query)
            .populate("category", "name slug")
            .sort({createdAt: -1})
            .skip((page - 1) * limit)
            .limit(limit);

        // Total pages
        const totalPages = Math.ceil(totalBlogs / limit);

        return responseHandler(res, 200, "Blogs fetched successfully.", {
            blogs,
            totalBlogs,
            totalPages
        });
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}



// Get Blog Details By Slug
export const getBlogDetailsBySlug = async (req, res)=>{
    try{
        // Get Slug From Params
        const {slug} = req.params

        // Validate
        if(!slug?.trim()){
            return responseHandler(res, 400, 'Slug is required.')
        }

        // Find Blog
        const blog = await Blog.findOne({
            slug,
            status: 'published'
        })
        .populate('category')
        if(!blog){
            return responseHandler(res, 404, 'Blog not found.')
        }

        return responseHandler(res, 200, 'Blog details fetched successfully.', blog)
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}