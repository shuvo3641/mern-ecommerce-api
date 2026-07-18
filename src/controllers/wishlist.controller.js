import Product from "../models/product.model.js";
import Variation from "../models/variation.model.js";
import Wishlist from "../models/wishlist.model.js";
import {responseHandler} from "../utils/responseHandler.js";



// GET Wishlist
export const getWishlist = async (req, res)=>{
    try{
        // Current User From Middleware
        const userId = req.user._id;

        // Find wishlist and populate products
        let wishlist = await Wishlist.findOne({userId})
        .populate({
            path: 'products',
            select: '-description -shortDescription',
            populate: {
                path: 'categories'
            }
        })

        // Create New
        if(!wishlist){
            wishlist = await Wishlist.create({
                userId,
                products: [],
            });
        }

        // Products With Variations
        let products = wishlist?.products || []
        if(products.length > 0){
            products = await Promise.all(
                products.map(async (p)=>{
                    const variations = await Variation.find({product: p._id.toString()})
                    return {
                        ...p.toObject(),
                        variations
                    }
                })
            )
        }

        // Total Products
        const totalProducts = products?.length || 0


        return responseHandler(res, 200, "Wishlist fetched successfully.", {
            products,
            totalProducts
        });
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error);
    }
};




// Toggle Wishlist
export const toggleWishlist = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const userId = req.user._id;

        // Product Id From Params
        const {productId} = req.params;
        if(!productId){
            return responseHandler(res, 400, "Product ID is required.");
        }

        // Find Product By ID
        const product = await Product.findById({_id: productId})
        if(!product){
            return responseHandler(res, 404, 'Product not found.')
        }

        // Find wishlist
        let wishlist = await Wishlist.findOne({userId});

        // If no wishlist → create one
        if(!wishlist){
            wishlist = await Wishlist.create({
                userId,
                products: [productId],
            });

            return responseHandler(res, 201, "Added to wishlist.");
        }

        // Check if product exists
        const exists = wishlist.products.some((p)=>p.toString() === productId);
        if(exists){
            // REMOVE from wishlist
            wishlist.products = wishlist.products.filter((p)=>p.toString() !== productId);

            // Save
            await wishlist.save();

            return responseHandler(res, 200, "Removed from wishlist.");
        }

        // If Drafted
        if(product?.status === 'drafted'){
            return responseHandler(res, 400, 'This product is currently unavailable.')
        }

        // Add product
        wishlist.products.push(productId);
        await wishlist.save();

        return responseHandler(res, 200, "Added to wishlist.");
    }catch(error){
        return responseHandler(res, 500, "Internal server error.", null, error);
    }
};

