import mongoose from "mongoose"
import Attribute from "../models/attribute.model.js"
import AttributeValue from "../models/attributeValue.model.js"
import Brand from "../models/brand.model.js"
import Category from "../models/category.model.js"
import Product from "../models/product.model.js"
import ShippingClass from "../models/shippingClass.model.js"
import Tag from "../models/tag.model.js"
import Variation from "../models/variation.model.js"
import { responseHandler } from "../utils/responseHandler.js"
import Review from "../models/review.model.js"



// Get Products
export const getProducts = async (req, res)=>{
    const now = new Date()
    try{
        // Get Filter Data From Query
        let {search, categories, priceMin, priceMax, brands, ratings, availability, tags, sortBy="newest", page=1, limit=24} = req.query

        priceMin = Number(priceMin)
        priceMax = Number(priceMax)
        page = Number(page)
        limit = Number(limit)

        
        /* ==========
        Validate Data
        ========== */

        if(priceMin !== undefined && isNaN(priceMin)){
            return responseHandler(res, 400, "priceMin must be a number.");
        }
        if(priceMax !== undefined && isNaN(priceMax)){
            return responseHandler(res, 400, "priceMax must be a number.");
        }
        if(isNaN(page) || page < 1){
            return responseHandler(res, 400, "page must be a valid number.");
        }
        if(isNaN(limit) || limit < 1){
            return responseHandler(res, 400, "limit must be a valid number.");
        }




        // Pipeline
        const pipeline = []



        /* ==============
        Find Product Data
        ============== */

        // Variations
        pipeline.push({
            $lookup: {
                from: 'variations',
                localField: '_id',
                foreignField: 'product',
                as: 'variations'
            }
        })

        // Category
        pipeline.push({
            $lookup: {
                from: 'categories',
                localField: 'categories',
                foreignField: '_id',
                as: 'categories'
            }
        })

        // Price - Simple Product
        pipeline.push({
            $addFields: {
                finalPrice: {
                    $cond: [
                        // Condition
                        {$eq: ['$type', 'simple']},

                        // Matched
                        {
                            $cond: [

                                // Condition
                                {$ifNull: ['$general.salePrice', false]},

                                // Matched
                                {
                                    $cond: [

                                        // Condition
                                        {
                                            $or: [
                                                // No Start Nad End Date
                                                {
                                                    $and: [
                                                        {$eq: ['$general.saleStartDate', null]},
                                                        {$eq: ['$general.saleEndDate', null]}
                                                    ]
                                                },

                                                // Start And End Date Exist And Valid
                                                {
                                                    $and: [
                                                        {$lt: ['$general.saleStartDate', now]},
                                                        {$gt: ['$general.saleEndDate', now]}
                                                    ]
                                                },

                                                // Only Start Exist And Valid
                                                {
                                                    $and: [
                                                        {$lt: ['$general.saleStartDate', now]},
                                                        {$eq: ['$general.saleEndDate', null]}
                                                    ]
                                                },

                                                // Only End Date Exist And Valid
                                                {
                                                    $and: [
                                                        {$eq: ['$general.saleStartDate', null]},
                                                        {$gt: ['$general.saleEndDate', now]}
                                                    ]
                                                }
                                            ]
                                        },

                                        // Matched
                                        '$general.salePrice',

                                        // Else
                                        '$general.regularPrice'

                                    ]
                                },

                                // Else
                                '$general.regularPrice'

                            ]
                        },

                        // Else
                        null
                    ]
                }
            }
        })
        pipeline.push({
            $addFields: {
                finalPrice: {
                    $ifNull: ['$finalPrice', 0]
                }
            }
        })

        // Price - Variable Product
        pipeline.push({
            $addFields: {
                variations: {
                    $map: {
                        input: '$variations',
                        as: 'v',
                        in: {
                            $mergeObjects: [
                                '$$v',
                                {
                                    price: {
                                        $cond: [

                                            // Condition
                                            {$ifNull: ['$$v.salePrice', false]},

                                            // Matched
                                            {
                                                $cond: [

                                                    // Condition
                                                    {
                                                        $or: [

                                                            // No Start and No End Date
                                                            {
                                                                $and: [
                                                                    {$eq: ['$$v.saleStartDate', null]},
                                                                    {$eq: ['$$v.saleEndDate', null]}
                                                                ]
                                                            },

                                                            // Start And End Both Exist
                                                            {
                                                                $and: [
                                                                    {$lt: ['$$v.saleStartDate', now]},
                                                                    {$gt: ['$$v.saleEndDate', now]}
                                                                ]
                                                            },

                                                            // Only Start Exist
                                                            {
                                                                $and: [
                                                                    {$lt: ['$$v.saleStartDate', now]},
                                                                    {$eq: ['$$v.saleEndDate', null]}
                                                                ]
                                                            },

                                                            // Only End Date
                                                            {
                                                                $and: [
                                                                    {$eq: ['$$v.saleStartDate', null]},
                                                                    {$gt: ['$$v.saleEndDate', now]}
                                                                ]
                                                            }
                                                                
                                                        ],
                                                    },

                                                    // Matched
                                                    '$$v.salePrice',

                                                    // Else
                                                    '$$v.regularPrice'

                                                ]
                                            },

                                            // Else
                                            '$$v.regularPrice'

                                        ]
                                    }
                                }
                            ]
                        }
                    }
                },
            }
        })
        pipeline.push({
            $addFields: {
                finalPrice: {
                    $cond: [

                        // Condition
                        {$eq: ['$type', 'variable']},

                        // Matched
                        {$min: '$variations.price'},

                        // Else
                        '$finalPrice'

                    ]
                }
            }
        })

        // Brand
        pipeline.push({
            $lookup: {
                from:'brands',
                localField: 'brand',
                foreignField: '_id',
                as: 'brand'
            }
        })
        pipeline.push({
            $unwind: {
                path: '$brand',
                preserveNullAndEmptyArrays: true
            }
        })

        // Ratings
        pipeline.push({
            $lookup: {
                from: 'reviews',
                let: {productId: '$_id'},
                pipeline: [
                    {
                        $match: {
                            $expr: {
                                $and: [
                                    {$eq: ['$product', '$$productId']},
                                    {$eq: ['$status', 'approved']}
                                ]
                            }
                        }
                    }
                ],
                as: 'reviews'
            }
        })
        pipeline.push({
            $addFields: {
                averageRating: {
                    $ifNull: [{$avg: '$reviews.rating'}, 0]
                },
                totalReviews: {$size: '$reviews'}
            }
        })
        pipeline.push({
            $unset: ['reviews']
        })

        // Tags
        pipeline.push({
            $lookup: {
                from: 'tags',
                localField: 'tags',
                foreignField: '_id',
                as: 'tags'
            }
        })




        /* ===========
        Filter Product
        =========== */
        
        // Published Products Only
        pipeline.push({
            $match: {
                status: 'published'
            }
        })

        // Search
        if(search?.trim()){
            pipeline.push({
                $match: {name: {$regex: search?.trim(), $options: 'i'}}
            })
        }

        // Categories
        if(categories?.trim()){
            const cate = categories.split(",")
            pipeline.push({
                $match: {
                    'categories.slug': {$in: cate}
                }
            })
        }

        // Price Range
        if(priceMin || priceMax){
            pipeline.push({
                $match: {
                    $or: [
                        {
                            finalPrice: {
                                ...(priceMin ? {$gte: priceMin} : {}),
                                ...(priceMax ? {$lte: priceMax} : {})
                            }
                        },
                        {finalPrice: null}
                    ]
                }
            })
        }

        // Brands
        if(brands?.trim()){
            const b = brands.split(',')
            pipeline.push({
                $match: {
                    'brand.slug': {$in: b}
                }
            })
        }

        // Ratings
        if(ratings){
            const rt = ratings.split(',')
            pipeline.push({
                $match: {
                    $or: rt.map((r)=>({
                        averageRating: {
                            $gte: Number(r),
                            $lte: Number(r) + 1
                        }
                    })
                )}
            })
        }

        // Availability
        if(availability?.trim() && ['in-stock', 'out-of-stock'].includes(availability)){

            // In Stock
            if(availability === 'in-stock'){
                pipeline.push({
                    $match: {
                        'inventory.quantity': {$gt: 0}
                    }
                })
            }

            // Out Of Stock
            if(availability === 'out-of-stock'){
                pipeline.push({
                    $match: {
                        'inventory.quantity': {$lte: 0}
                    }
                })
            }
        }

        // Tags
        if(tags?.trim()){
            const t = tags.split(',')
            pipeline.push({
                $match: {
                    'tags.slug': {$in: t}
                }
            })
        }

        // Sort By
        if(sortBy?.trim() && ["newest", "oldest", "price_asc", "price_desc", "name_asc", "name_desc", "rating"].includes(sortBy)){

            // Newest
            if(sortBy === 'newest'){
                pipeline.push({
                    $sort: {'createdAt': -1}
                })
            }

            // Oldest
            if(sortBy === 'oldest'){
                pipeline.push({
                    $sort: {'createdAt': 1}
                })
            }

            // Price ASC
            if(sortBy === 'price_asc'){
                pipeline.push({
                    $sort: {'finalPrice': 1}
                })
            }

            // Price Desc
            if(sortBy === 'price_desc'){
                pipeline.push({
                    $sort: {'finalPrice': -1}
                })
            }

            // Name ASC
            if(sortBy === 'name_asc'){
                pipeline.push({
                    $sort: {'name': 1}
                })
            }

            // Name DESC
            if(sortBy === 'name_desc'){
                pipeline.push({
                    $sort: {'name': -1}
                })
            }

            // Rating
            if(sortBy === 'rating'){
                pipeline.push({
                    $sort: {'averageRating': -1}
                })
            }

        }




        /* ==========
        Product Count
        ========== */

        // Product Count
        const totalResult = await Product.aggregate([
            ...pipeline,
            {$count: 'totalProduct'}
        ])
        const totalProducts = totalResult[0]?.totalProduct || 0




        /* ===============
        Product Pagination
        =============== */

        // Skip
        pipeline.push({
            $skip: (page - 1) * limit
        })

        // Limit
        pipeline.push({
            $limit: limit
        })




        /* =======================
        Product Items & Page Count
        ======================= */

        // Find Products
        const products = await Product.aggregate(pipeline)
        // console.log(products)

        // Total Page
        const totalPages = Math.ceil(totalProducts / limit)



        return responseHandler(res, 200, 'Products fetched successfully.', {
            products,
            totalProducts,
            totalPages
        })
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}



// Get More Products
export const getMoreProducts = async (req, res)=>{
    const now = new Date()
    try{
        // Get Filter Data From Query
        let {categories, brands, tags, page=1, limit=24} = req.query

        page = Number(page)
        limit = Number(limit)

        
        /* ==========
        Validate Data
        ========== */

        if(isNaN(page) || page < 1){
            return responseHandler(res, 400, "page must be a valid number.");
        }
        if(isNaN(limit) || limit < 1){
            return responseHandler(res, 400, "limit must be a valid number.");
        }




        // Pipeline
        const pipeline = []



        /* ==============
        Find Product Data
        ============== */

        // Variations
        pipeline.push({
            $lookup: {
                from: 'variations',
                localField: '_id',
                foreignField: 'product',
                as: 'variations'
            }
        })

        // Category
        pipeline.push({
            $lookup: {
                from: 'categories',
                localField: 'categories',
                foreignField: '_id',
                as: 'categories'
            }
        })

        // Brand
        pipeline.push({
            $lookup: {
                from:'brands',
                localField: 'brand',
                foreignField: '_id',
                as: 'brand'
            }
        })
        pipeline.push({
            $unwind: {
                path: '$brand',
                preserveNullAndEmptyArrays: true
            }
        })

        // Ratings
        pipeline.push({
            $lookup: {
                from: 'reviews',
                let: {productId: '$_id'},
                pipeline: [
                    {
                        $match: {
                            $expr: {
                                $and: [
                                    {$eq: ['$product', '$$productId']},
                                    {$eq: ['$status', 'approved']}
                                ]
                            }
                        }
                    }
                ],
                as: 'reviews'
            }
        })
        pipeline.push({
            $addFields: {
                averageRating: {
                    $ifNull: [{$avg: '$reviews.rating'}, 0]
                },
                totalReviews: {$size: '$reviews'}
            }
        })
        pipeline.push({
            $unset: ['reviews']
        })

        // Tags
        pipeline.push({
            $lookup: {
                from: 'tags',
                localField: 'tags',
                foreignField: '_id',
                as: 'tags'
            }
        })




        /* ===========
        Filter Product
        =========== */
        
        // Published Products Only
        pipeline.push({
            $match: {
                status: 'published'
            }
        })

        // Categories
        if(categories?.trim()){
            const cate = categories.split(",")
            pipeline.push({
                $match: {
                    'categories.slug': {$in: cate}
                }
            })
        }

        // Brands
        if(brands?.trim()){
            const b = brands.split(',')
            pipeline.push({
                $match: {
                    'brand.slug': {$in: b}
                }
            })
        }

        // Tags
        if(tags?.trim()){
            const t = tags.split(',')
            pipeline.push({
                $match: {
                    'tags.slug': {$in: t}
                }
            })
        }

        // Sort By
        pipeline.push({
            $sort: {'createdAt': -1}
        })




        /* ==========
        Product Count
        ========== */

        // Product Count
        const totalResult = await Product.aggregate([
            ...pipeline,
            {$count: 'totalProduct'}
        ])
        const totalProducts = totalResult[0]?.totalProduct || 0




        /* ===============
        Product Pagination
        =============== */

        // Skip
        pipeline.push({
            $skip: (page - 1) * limit
        })

        // Limit
        pipeline.push({
            $limit: limit
        })




        /* =======================
        Product Items & Page Count
        ======================= */

        // Find Products
        const products = await Product.aggregate(pipeline)

        // Total Page
        const totalPages = Math.ceil(totalProducts / limit)



        return responseHandler(res, 200, 'Products fetched successfully.', {
            products,
            totalProducts,
            totalPages
        })
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}



// Get Product Details
export const getProductDetails = async (req, res)=>{
    try{
        // Slug From Params
        const {slug} = req.params
        if(!slug?.trim()){
            return responseHandler(res, 400, 'Product slug is required.')
        }

        // Pipeline
        const pipeline = []

        // Find Single Product
        pipeline.push({
            $match: {
                slug: slug?.trim()
            }
        })

        // Find All Reviews
        pipeline.push({
            $lookup: {
                from: 'reviews',
                let: {productId: '$_id'},
                pipeline: [
                    {
                        $match: {
                            $expr: {
                                $and: [
                                    {$eq: ['$product', '$$productId']},
                                    {$eq: ['$status', 'approved']}
                                ]
                            }
                        }
                    }
                ],
                as: 'reviews'
            }
        })
        // Total Reviews
        pipeline.push({
            $addFields: {
                totalReviews: {
                    $size: '$reviews'
                }
            }
        })
        // Average Ratings
        pipeline.push({
            $addFields: {
                averageRatings: {
                    $avg: '$reviews.rating'
                }
            }
        })
        // Delete All Reviews
        pipeline.push({
            $unset: ['reviews']
        })

        // Variations
        pipeline.push({
            $lookup: {
                from: 'variations',
                localField: '_id',
                foreignField: 'product',
                as: 'variations'
            }
        })

        // Categories
        pipeline.push({
            $lookup: {
                from: 'categories',
                localField: 'categories',
                foreignField: '_id',
                as: 'categories'
            }
        })

        // Tags
        pipeline.push({
            $lookup: {
                from: 'tags',
                localField: 'tags',
                foreignField: '_id',
                as: 'tags'
            }
        })

        // Brand
        pipeline.push({
            $lookup: {
                from: 'brands',
                localField: 'brand',
                foreignField: '_id',
                as: 'brand'
            }
        })
        pipeline.push({
            $unwind: {
                path: '$brand',
                preserveNullAndEmptyArrays: true
            }
        })

        // Attributes
        pipeline.push({
            $lookup: {
                from: 'attributes',
                localField: 'attributes.attribute',
                foreignField: '_id',
                as: 'productAttributes'
            }
        })
        pipeline.push({
            $lookup: {
                from: 'attribute_values',
                localField: 'attributes.values',
                foreignField: '_id',
                as: 'productAttributeValues'
            }
        })
        pipeline.push({
            $addFields: {
                newAttributes: {
                    $map: {
                        input: '$attributes',
                        as: 'attr',
                        in: {
                            // Attribute
                            attribute: {
                                $arrayElemAt: [
                                    {
                                        $filter: {
                                            input: '$productAttributes',
                                            as: 'pa',
                                            cond: {
                                                $eq: ['$$pa._id', '$$attr.attribute']
                                            }
                                        }
                                    }, 0
                                ]
                            },

                            // Values
                            values: {
                                $filter: {
                                    input: '$productAttributeValues',
                                    as: 'val',
                                    cond: {
                                        $in: ['$$val._id', '$$attr.values']
                                    }
                                }
                            }
                        }
                    }
                }
            }
        })
        pipeline.push({
            $addFields: {
                attributes: '$newAttributes'
            }
        })
        pipeline.push({
            $unset: ['productAttributeValues', 'productAttributes', 'newAttributes']
        })


        // Find Product
        const product = await Product.aggregate(pipeline)

        return responseHandler(res, 200, 'Product details fetched successfully.', product[0])
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}



// Get Recommended Products
export const getRecommendedProducts = async (req, res)=>{
    try{
        // Get Slug From Params
        const {slug} = req.params
        if(!slug?.trim()){
            return responseHandler(res, 400, "Product slug is required.");
        }

        // Get current product
        const product = await Product.findOne({slug: slug.trim()})
        .select("relatedProducts")
        if(!product){
            return responseHandler(res, 404, "Product not found.");
        }

        // If no related products
        if(!product.relatedProducts || product.relatedProducts.length === 0){
            return responseHandler(res, 200, "No recommended products found.", []);
        }

        // Pipeline
        const pipeline = [];

        // Match related products
        pipeline.push({
            $match: {
                _id: {$in: product.relatedProducts},
                status: "published"
            }
        });

        // Categories
        pipeline.push({
            $lookup: {
                from: "categories",
                localField: "categories",
                foreignField: "_id",
                as: "categories"
            }
        });

        // Ratings
        pipeline.push({
            $lookup: {
                from: "reviews",
                let: {productId: "$_id"},
                pipeline: [
                    {
                        $match: {
                            $expr: {
                                $and: [
                                    { $eq: ["$product", "$$productId"] },
                                    { $eq: ["$status", "approved"] }
                                ]
                            }
                        }
                    }
                ],
                as: "reviews"
            }
        });
        pipeline.push({
            $addFields: {
                averageRating: {$ifNull: [{ $avg: "$reviews.rating" }, 0]},
                totalReviews: {$size: "$reviews"}
            }
        });
        pipeline.push({
            $unset: "reviews"
        });

        // Order
        pipeline.push({
            $sort: {name: 1}
        });

        // Products
        const products = await Product.aggregate(pipeline);

        return responseHandler(res, 200, "Recommended products fetched successfully.", products);
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}



// Price Range
export const getPriceRange = async (req, res)=>{
    const now = new Date()
    try{
        // Products
        const products = await Product.aggregate([
            {
                $lookup: {
                    from: 'variations',
                    localField: '_id',
                    foreignField: 'product',
                    as: 'variations'
                }
            },
            {$match: {status: 'published'}}
        ])

        // All Product Prices
        let prices = []
        for(let product of products){
            if(product?.type === 'simple'){
                if(!product?.general?.salePrice){
                    prices.push(product?.general?.regularPrice)
                }else if(product?.general?.salePrice && !product?.general?.saleStartDate && !product?.general?.saleEndDate){
                    prices.push(product?.general?.salePrice)
                }else if(product?.general?.salePrice && product?.general?.saleStartDate && product?.general?.saleEndDate){
                    if(now > new Date(product?.general?.saleStartDate) && now < new Date(product?.general?.saleEndDate)){
                        prices.push(product?.general?.salePrice)
                    }else{
                        prices.push(product?.general?.regularPrice)
                    }
                }else if(product?.general?.salePrice && product?.general?.saleStartDate && !product?.general?.saleEndDate){
                    if(now > new Date(product?.general?.saleStartDate)){
                        prices.push(product?.general?.salePrice)
                    }else{
                        prices.push(product?.general?.regularPrice)
                    }
                }else if(product?.general?.salePrice && !product?.general?.saleStartDate && product?.general?.saleEndDate){
                    if(now < new Date(product?.general?.saleEndDate)){
                        prices.push(product?.general?.salePrice)
                    }else{
                        prices.push(product?.general?.regularPrice)
                    }
                }
            }else{
                for(let v of product?.variations){
                    if(!v?.salePrice){
                        prices.push(v?.regularPrice)
                    }else if(v?.salePrice && !v?.saleStartDate && !v?.saleEndDate){
                        prices.push(v?.salePrice)
                    }else if(v?.salePrice && v?.saleStartDate && v?.saleEndDate){
                        if(now > new Date(v?.saleStartDate) && now < new Date(v?.saleEndDate)){
                            prices.push(v?.salePrice)
                        }else{
                            prices.push(v?.regularPrice)
                        }
                    }else if(v?.salePrice && v?.saleStartDate && !v?.saleEndDate){
                        if(now > new Date(v?.saleStartDate)){
                            prices.push(v?.salePrice)
                        }else{
                            prices.push(v?.regularPrice)
                        }
                    }else if(v?.salePrice && !v?.saleStartDate && v?.saleEndDate){
                        if(now < new Date(v?.saleEndDate)){
                            prices.push(v?.salePrice)
                        }else{
                            prices.push(v?.regularPrice)
                        }
                    }
                }
            }
        }

        // If No Prices
        if(prices.length === 0){
            return responseHandler(res, 200, 'No prices found.', {
                min: 0,
                max: 0
            })
        }

        // Find Min & Max
        const min = Math.min(...prices)
        const max = Math.max(...prices)

        return responseHandler(res, 200, 'Price range fetched successfully.', {min, max})
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}
























