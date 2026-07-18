import Blog from "../models/blog.model.js"
import BlogCategory from "../models/blogCategory.model.js"
import { responseHandler } from "../utils/responseHandler.js"


// Get Categories
export const getBlogCategories = async (req, res)=>{
    try{
        // Get Filter Data From Query
        let {limit=10, page=1} = req.query
        limit = Number(limit)
        page = Number(page)

        // Validation
        if(isNaN(page) || page < 1){
            return responseHandler(res, 400, "Invalid page number.");
        }
        if(isNaN(limit) || limit < 1){
            return responseHandler(res, 400, "Invalid limit value.");
        }

        // Skip calculation
        const skip = (page - 1) * limit;

        // Get total count
        const totalCategories = await BlogCategory.countDocuments();

        // Get categories
        const categories = await BlogCategory.find({isActive: true})
            .sort({createdAt: -1})
            .skip(skip)
            .limit(limit);

        // Get Categories With Blog Count
        const categoriesWithBlogCount = await Promise.all(
            categories?.map(async (c)=>{

                const count = await Blog.countDocuments({
                    status: 'published',
                    category: c._id
                })

                return {
                    ...c.toObject(),
                    blogsCount: count
                }

            })
        )

        // Total Blogs
        const totalBlogs = await Blog.countDocuments({status: 'published'})

        return responseHandler(res, 200, "Blog categories fetched successfully", {
            categories: categoriesWithBlogCount,
            totalCategories,
            totalBlogs
        });
    }catch(error){
        responseHandler(res, 500, 'Internal server error.', null, error)
    }
}