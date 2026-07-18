import mongoose from "mongoose"
import Attribute from "../models/attribute.model.js"
import AttributeValue from "../models/attributeValue.model.js"
import Brand from "../models/brand.model.js"
import Category from "../models/category.model.js"
import Product from "../models/product.model.js"
import ShippingClass from "../models/shippingClass.model.js"
import Tag from "../models/tag.model.js"
import Variation from "../models/variation.model.js"
import { generateSlug } from "../utils/generateSlug.js"
import { responseHandler } from "../utils/responseHandler.js"
import Review from "../models/review.model.js"


// Add Product
export const addProduct = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Get Product Data From Body
        let {status, name, shortDescription, description, type, regularPrice, salePrice, saleStartDate, saleEndDate, sku, quantity, lowStockThreshold, weight, width, height, length, shippingClass, relatedProducts, image, gallery, categories, tags, brand, attributes, variations} = req.body

        // Normalize
        regularPrice = Number(regularPrice)
        salePrice = salePrice ? Number(salePrice) : null
        quantity = Number(quantity)
        lowStockThreshold = Number(lowStockThreshold)
        weight = weight ? Number(weight) : null
        width = width ? Number(width) : null
        height = height ? Number(height) : null
        length = length ? Number(length) : null

        // Validate
        if(!['drafted', 'published'].includes(status)){
            status = 'drafted'; // ডিফল্ট
        }
        if(!name?.trim()){
            return responseHandler(res, 400, 'Product name is required.')
        }
        if(shortDescription?.trim() && shortDescription.trim().length > 300){
            return responseHandler(res, 400, "Short description can't exceed 300 characters.")
        }
        if(!type){
            return responseHandler(res, 400, 'Product type is required.')
        }
        if(!['simple', 'variable'].includes(type)){
            return responseHandler(res, 400, 'Invalid product type.')
        }

        if(type === "simple"){
            if(isNaN(regularPrice) || regularPrice <= 0){
                return responseHandler(res, 400, "Regular price must be a valid number greater than 0.")
            }
            if(salePrice !== null){
                if(isNaN(salePrice) || salePrice < 0){
                    return responseHandler(res, 400, "Sale price must be a valid number.")
                }
                if(salePrice >= regularPrice){
                    return responseHandler(res, 400, "Sale price must be less than regular price.")
                }
            }
            if(saleStartDate && saleEndDate){
                const start = new Date(saleStartDate)
                const end = new Date(saleEndDate)
                if(start >= end){
                    return responseHandler(res, 400, "Sale start date must be before end date.")
                }
            }
        }

        if(type === "variable"){
            if(attributes?.length === 0){
                return responseHandler(res, 400, "Please select at least one attribute.")
            }
            for(let attribute of attributes){
                if(!attribute.attribute){
                    return responseHandler(res, 400, "Attribute ID is missing.")
                }
                if(attribute?.values?.length === 0){
                    return responseHandler(res, 400, "Each attribute must have at least one value.")
                }
            }

            if(!variations || variations.length === 0){
                return responseHandler(res, 400, "No variations provided.");
            }

            for(let [idx, variation] of variations.entries()){
                const reg = Number(variation.regularPrice);
                const sale = variation.salePrice ? Number(variation.salePrice) : null;

                if(isNaN(reg) || reg <= 0){
                    return responseHandler(res, 400, `Invalid regular price for variation #${idx+1}`);
                }

                if(sale !== null){
                    if(isNaN(sale) || sale < 0){
                        return responseHandler(res, 400, `Invalid sale price for variation #${idx+1}`);
                    }
                    if(sale >= reg){
                        return responseHandler(res, 400, `Sale price must be less than regular price for variation #${idx+1}`);
                    }
                }

                if(variation.saleStartDate && variation.saleEndDate){
                    const start = new Date(variation.saleStartDate);
                    const end = new Date(variation.saleEndDate);
                    if(start >= end){
                        return responseHandler(res, 400, `Sale start date must be before end date for variation #${idx + 1}`);
                    }
                }

                if(!["in_stock", "out_of_stock"].includes(variation.stockStatus)){
                    return responseHandler(res, 400, `Invalid stock status for variation #${idx+1}`);
                }

                if(!variation?.variant || variation?.variant?.length === 0){
                    return responseHandler(res, 400, `Variant combination missing for variation #${idx+1}`)
                }

                for(let v of variation?.variant){
                    if(!v?.attribute || !v.value){
                        return responseHandler(res, 400, `Invalid variant data in variation #${idx+1}`)
                    }
                }
            }
        }

        if(!sku?.trim()){
            return responseHandler(res, 400, "SKU is required.")
        }
        if(isNaN(quantity) || quantity < 0){
            return responseHandler(res, 400, "Stock quantity must be 0 or more.")
        }
        if(isNaN(lowStockThreshold) || lowStockThreshold < 1){
            return responseHandler(res, 400, "Low stock threshold must be at least 1.")
        }
        if(lowStockThreshold > quantity){
            return responseHandler(res, 400, "Low stock threshold cannot exceed stock quantity.")
        }

        const dimensions = [weight, width, height, length]
        for(const dim of dimensions){
            if(dim !== null && (isNaN(dim) || dim < 0)){
                return responseHandler(res, 400, "Shipping values must be valid positive numbers.")
            }
        }

        if(!categories || !Array.isArray(categories) || categories.length === 0){
            return responseHandler(res, 400, "At least one category is required.")
        }
        if(tags && !Array.isArray(tags)){
            return responseHandler(res, 400, "Tags must be an array.")
        }
        if(relatedProducts && !Array.isArray(relatedProducts)){
            return responseHandler(res, 400, "Related products must be an array.")
        }

        if(image && typeof image !== "object"){
            return responseHandler(res, 400, "Invalid product image format.")
        }
        if(gallery && !Array.isArray(gallery)){
            return responseHandler(res, 400, "Gallery must be an array.")
        }

        // Find Shipping Class By ID
        if(shippingClass){
            const foundShippingClass = await ShippingClass.findById(shippingClass)
            if(!foundShippingClass){
                return responseHandler(res, 400, "Shipping class not found.")
            }
        }

        // Find Categories By ID
        const foundCategories = await Category.find({_id: {$in: categories}})
        if(foundCategories.length !== categories.length){
            return responseHandler(res, 400, "Some categories not found.")
        }

        // Find Tags By ID
        if(tags && tags.length !== 0){
            const foundTags = await Tag.find({_id: {$in: tags}})
            if(foundTags.length !== tags.length){
                return responseHandler(res, 400, "Some tags not found.")
            }
        }

        // Find Brand By ID
        if(brand?.trim()){
            const foundBrand = await Brand.findById(brand)
            if(!foundBrand){
                return responseHandler(res, 400, "Brand not found.")
            }
        }

        // Find Related Products By ID
        if(relatedProducts && relatedProducts?.length !== 0){
            const foundProducts = await Product.find({_id: {$in: relatedProducts}})
            if(foundProducts.length !== relatedProducts.length){
                return responseHandler(res, 400, "Some related products not found.")
            }
        }

        // Find Attributes By ID
        const attributeIds = attributes?.map((attr)=>attr?.attribute?.toString())
        const foundAttributes = await Attribute.find({_id: {$in: attributeIds}})
        if(foundAttributes?.length !== attributeIds?.length){
            return responseHandler(res, 400, 'Some attributes not found.')
        }

        // Find Attribute Values By ID
        const attributeValueIds = attributes?.flatMap((attr)=>attr?.values)
        const foundAttrValues = await AttributeValue.find({_id: {$in: attributeValueIds}})
        if(attributeValueIds?.length !== foundAttrValues?.length){
            return responseHandler(res, 400, 'Some attribute values not found.')
        }

        // Valid Attribute 
        for(let attribute of attributes){
            const foundValues = await AttributeValue.find({
                _id: {$in: attribute.values},
                attributeId: attribute.attribute
            })
            if(foundValues.length !== attribute.values.length){
                return responseHandler(res, 400, 'Some attribute values are invalid for the selected attribute.')
            }
        }

        // Check SKU Exist
        const existingSku = await Product.findOne({"inventory.sku": sku})
        if(existingSku){
            return responseHandler(res, 400, "SKU already exists.")
        }

        // Generate Slug
        let baseSlug = generateSlug(name)
        let slug = baseSlug
        let count = 1
        while(await Product.findOne({slug})){
            slug = `${baseSlug}-${count}`
            count++
        }

        // New Product
        const newProduct = new Product({
            name,
            slug,
            image: image || {url: '', altTag: ''},
            gallery: gallery || [],
            shortDescription: shortDescription || '',
            description: description || '',
            type,
            general: {
                regularPrice,
                salePrice,
                saleStartDate: saleStartDate ? new Date(saleStartDate) : null,
                saleEndDate: saleEndDate ? new Date(saleEndDate) : null
            },
            inventory: {
                sku,
                quantity,
                lowStockThreshold
            },
            shipping: {
                weight,
                width,
                height,
                length,
                class: shippingClass || null
            },
            categories,
            tags: tags || [],
            brand: brand || null,
            relatedProducts: relatedProducts || [],
            status,
            attributes
        });
        await newProduct.save()

        // Create Variations
        if(type === 'variable'){
            for(let item of variations){
                const newVariation = await Variation.create({
                    product: newProduct?._id?.toString(),
                    variant: item.variant,
                    image: item.image || { url: "", altTag: "" },
                    regularPrice: Number(item.regularPrice),
                    salePrice: item.salePrice ? Number(item.salePrice) : null,
                    saleStartDate: item.saleStartDate ? new Date(item.saleStartDate) : null,
                    saleEndDate: item.saleEndDate ? new Date(item.saleEndDate) : null,
                    stockStatus: item.stockStatus,
                    weight: item.weight ? Number(item.weight) : null,
                    length: item.length ? Number(item.length) : null,
                    width: item.width ? Number(item.width) : null,
                    height: item.height ? Number(item.height) : null,
                    shippingClass: item.shippingClass || null
                })
            }
        }

        return responseHandler(res, 201, `Product ${status} successfully.`)
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}



// Get Products
export const getAllProducts = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Get Filter Data From Query
        let {attribute="", category="", tag="", brand="", search="", searchBy="name", status="", featured="", stockStatus="", shippingClass="", rating="", page=1, limit=20} = req.query
        page = Number(page)
        limit = Number(limit)

        // Validate
        if(!['name', 'sku'].includes(searchBy)){
            return responseHandler(res, 400, 'Invalid searchBy value.')
        }
        if(!['', 'published', 'drafted'].includes(status)){
            return responseHandler(res, 400, 'Invalid status value.')
        }
        if(!['', 'featured', 'not_featured'].includes(featured)){
            return responseHandler(res, 400, 'Invalid featured value.')
        }
        if(!['', 'in_stock', 'low_stock', 'out_of_stock'].includes(stockStatus)){
            return responseHandler(res, 400, 'Invalid stockStatus value.')
        }
        if(!['', '1', '2', '3', '4', '5'].includes(rating)){
            return responseHandler(res, 400, 'Invalid rating value.')
        }
        if(isNaN(page) || page < 1){
            return responseHandler(res, 400, 'Page must be a valid number greater than 0.')
        }
        if(isNaN(limit) || limit < 1){
            return responseHandler(res, 400, 'Limit must be a valid number greater than 0.')
        }



        // Pipeline
        const pipeline = []

        



        // Variations
        pipeline.push({
            $lookup: {
                from: 'variations',
                localField: '_id',
                foreignField: 'product',
                as: 'variations'
            }
        })

        // Shipping Class
        pipeline.push({
            $lookup: {
                from: 'shipping_classes',
                localField: 'shipping.class',
                foreignField: '_id',
                as: 'shipping.class'
            }
        })
        pipeline.push({
            $unwind: {
                path: '$shipping.class',
                preserveNullAndEmptyArrays: true
            }
        })

        // Variation Shipping Class
        pipeline.push({
            $lookup: {
                from: "shipping_classes",
                localField: "variations.shippingClass",
                foreignField: "_id",
                as: "variationShippingClasses"
            }
        })
        pipeline.push({
            $addFields: {
                variations: {
                    $map: {
                        input: '$variations',
                        as: 'variation',
                        in: {
                            $mergeObjects: [
                                '$$variation',
                                {
                                    shippingClass: {
                                        $arrayElemAt: [
                                            {
                                                $filter: {
                                                    input: '$variationShippingClasses',
                                                    as: 'vsc',
                                                    cond: {eq: ['$$variation.shippingClass', '$$vsc._id']}
                                                }
                                            }, 0
                                        ]
                                    }
                                }
                            ]
                        }
                    }
                }
            }
        })
        pipeline.push({
            $unset: ['variationShippingClasses']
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

        // Attribute
        pipeline.push({
            $lookup: {
                from: 'attributes',
                localField: 'attributes.attribute',
                foreignField: '_id',
                as: 'attributeItems'
            }
        })
        pipeline.push({
            $lookup: {
                from: 'attribute_values',
                localField: 'attributes.values',
                foreignField: '_id',
                as: 'attributeValues'
            }
        })
        pipeline.push({
            $addFields: {
                attributes: {
                    $map: {
                        input: '$attributeItems',
                        as: 'attr',
                        in: {
                            attribute: '$$attr',
                            values: {
                                $filter: {
                                    input: '$attributeValues',
                                    as: 'val',
                                    cond: {
                                        $eq: ['$$val.attributeId', '$$attr._id']
                                    }
                                }
                            }
                        }
                    }
                }
            }
        })
        pipeline.push({
            $unset: ['attributeItems', 'attributeValues']
        })

        // Rating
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


        // Filter
        /////////

        // Attribute
        if(attribute?.trim()){
            pipeline.push({
                $match: {
                    'attributes.attribute._id': new mongoose.Types.ObjectId(attribute)
                }
            })
        }

        // Category
        if(category?.trim()){
            pipeline.push({
                $match: {
                    'categories._id': new mongoose.Types.ObjectId(category)
                }
            })
        }

        // Tag
        if(tag?.trim()){
            pipeline.push({
                $match: {
                    'tags._id': new mongoose.Types.ObjectId(tag)
                }
            })
        }

        // Brand
        if(brand?.trim()){
            pipeline.push({
                $match: {
                    'brand._id': new mongoose.Types.ObjectId(brand)
                }
            })
        }

        // Search
        if(search?.trim()){
            if(searchBy === 'name'){
                pipeline.push({
                    $match: {
                        'name': {$regex: search.trim(), $options: 'i'}
                    }
                })
            }else{
                pipeline.push({
                    $match: {
                        'inventory.sku': search.trim()
                    }
                })
            }
        }

        // Status
        if(status?.trim()){
            pipeline.push({
                $match: {
                    'status': status.trim()
                }
            })
        }

        // Featured
        if(featured?.trim()){
            if(featured === 'featured'){
                pipeline.push({
                    $match: {
                        'isFeatured': true
                    }
                })
            }else{
                pipeline.push({
                    $match: {
                        'isFeatured': false
                    }
                })
            }
        }

        // Stock Status
        if(stockStatus === 'in_stock'){
            pipeline.push({
                $match: {
                    'inventory.quantity': {$gt: 0}
                }
            })
        }
        if(stockStatus === 'low_stock'){
            pipeline.push({
                $match: {
                    $expr: {
                        $and: [
                            {$gt: ['$inventory.quantity', 0]},
                            {$lte: ['$inventory.quantity', '$inventory.lowStockThreshold']}
                        ]
                    }
                }
            })
        }
        if(stockStatus === 'out_of_stock'){
            pipeline.push({
                $match: {
                    'inventory.quantity': {$lte: 0}
                }
            })
        }

        // Shipping Class
        if(shippingClass?.trim()){
            pipeline.push({
                $match: {
                    $or: [
                        {'shipping.class._id': new mongoose.Types.ObjectId(shippingClass)},
                        {variations: {$elemMatch: {'shippingClass._id': new mongoose.Types.ObjectId(shippingClass)}}}
                    ]
                }
            })
        }

        // Rating
        if(rating){
            pipeline.push({
                $match: {
                    averageRating: {$gte: Number(rating), $lt: Number(rating) + 1}
                }
            })
        }




        // Total Products
        let totalResult = await Product.aggregate([
            ...pipeline,
            {$count: 'total'}
        ])
        let totalProducts = totalResult[0]?.total || 0






        // Sort - Filter
        pipeline.push({
            $sort: {createdAt: -1}
        })

        // Pagination - Filter
        pipeline.push(
            {$skip: (page - 1) * limit},
            {$limit: limit}
        )



        // Products
        const products = await Product.aggregate(pipeline)

        return responseHandler(res, 200, "Products fetched successfully", {
            products,
            totalProducts
        })
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}



// Single Product By ID
export const singleProductById = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Product Id From Params
        const {id=''} = req.params
        if(!id){
            return responseHandler(res, 400, 'Product ID is required.')
        }

        // Find Product By ID
        const product = await Product.findById(id)
        .populate('categories tags brand shipping.class relatedProducts attributes.attribute attributes.values')
        if(!product){
            return responseHandler(res, 404, 'Product not found.')
        }

        // Product With Variations
        const variations = await Variation.find({product: id})
        .populate('shippingClass variant.attribute variant.value')

        // Product With Variations
        const productWithVariations = {
            ...product.toObject(),
            variations
        }

        return responseHandler(res, 200, 'Product fetched successfully.', productWithVariations)
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}



// Update Product
export const updateProduct = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Get Product Data From Body
        let {id, status, name, shortDescription, description, type, regularPrice, salePrice, saleStartDate, saleEndDate, sku, quantity, lowStockThreshold, weight, width, height, length, shippingClass, relatedProducts, image, gallery, categories, tags, brand, attributes, variations} = req.body

        // Normalize
        regularPrice = Number(regularPrice)
        salePrice = salePrice ? Number(salePrice) : null
        quantity = Number(quantity)
        lowStockThreshold = Number(lowStockThreshold)
        weight = weight ? Number(weight) : null
        width = width ? Number(width) : null
        height = height ? Number(height) : null
        length = length ? Number(length) : null

        // Find Product By ID
        const existingProduct = await Product.findById(id);
        if(!existingProduct){
            return responseHandler(res, 404, "Product not found.");
        }

        // Validate
        if(!['drafted', 'published'].includes(status)){
            status = 'drafted'; // ডিফল্ট
        }
        if(!name?.trim()){
            return responseHandler(res, 400, 'Product name is required.')
        }
        if(shortDescription?.trim() && shortDescription.trim().length > 300){
            return responseHandler(res, 400, "Short description can't exceed 300 characters.")
        }
        if(!type){
            return responseHandler(res, 400, 'Product type is required.')
        }
        if(!['simple', 'variable'].includes(type)){
            return responseHandler(res, 400, 'Invalid product type.')
        }

        if(type === "simple"){
            if(isNaN(regularPrice) || regularPrice <= 0){
                return responseHandler(res, 400, "Regular price must be a valid number greater than 0.")
            }
            if(salePrice !== null){
                if(isNaN(salePrice) || salePrice < 0){
                    return responseHandler(res, 400, "Sale price must be a valid number.")
                }
                if(salePrice >= regularPrice){
                    return responseHandler(res, 400, "Sale price must be less than regular price.")
                }
            }
            if(saleStartDate && saleEndDate){
                const start = new Date(saleStartDate)
                const end = new Date(saleEndDate)
                if(start >= end){
                    return responseHandler(res, 400, "Sale start date must be before end date.")
                }
            }
        }

        if(type === "variable"){
            if(attributes?.length === 0){
                return responseHandler(res, 400, "Please select at least one attribute.")
            }
            for(let attribute of attributes){
                if(!attribute.attribute){
                    return responseHandler(res, 400, "Attribute ID is missing.")
                }
                if(attribute?.values?.length === 0){
                    return responseHandler(res, 400, "Each attribute must have at least one value.")
                }
            }

            if(!variations || variations.length === 0){
                return responseHandler(res, 400, "No variations provided.");
            }

            for(let [idx, variation] of variations.entries()){
                const reg = Number(variation.regularPrice);
                const sale = variation.salePrice ? Number(variation.salePrice) : null;

                if(isNaN(reg) || reg <= 0){
                    return responseHandler(res, 400, `Invalid regular price for variation #${idx+1}`);
                }

                if(sale !== null){
                    if(isNaN(sale) || sale < 0){
                        return responseHandler(res, 400, `Invalid sale price for variation #${idx+1}`);
                    }
                    if(sale >= reg){
                        return responseHandler(res, 400, `Sale price must be less than regular price for variation #${idx+1}`);
                    }
                }

                if(variation.saleStartDate && variation.saleEndDate){
                    const start = new Date(variation.saleStartDate);
                    const end = new Date(variation.saleEndDate);
                    if(start >= end){
                        return responseHandler(res, 400, `Sale start date must be before end date for variation #${idx + 1}`);
                    }
                }

                if(!["in_stock", "out_of_stock"].includes(variation.stockStatus)){
                    return responseHandler(res, 400, `Invalid stock status for variation #${idx+1}`);
                }

                if(!variation?.variant || variation?.variant?.length === 0){
                    return responseHandler(res, 400, `Variant combination missing for variation #${idx+1}`)
                }

                for(let v of variation?.variant){
                    if(!v?.attribute || !v.value){
                        return responseHandler(res, 400, `Invalid variant data in variation #${idx+1}`)
                    }
                }
            }
        }

        if(!sku?.trim()){
            return responseHandler(res, 400, "SKU is required.")
        }
        if(isNaN(quantity) || quantity < 0){
            return responseHandler(res, 400, "Stock quantity must be 0 or more.")
        }
        if(isNaN(lowStockThreshold) || lowStockThreshold < 1){
            return responseHandler(res, 400, "Low stock threshold must be at least 1.")
        }
        if(lowStockThreshold > quantity){
            return responseHandler(res, 400, "Low stock threshold cannot exceed stock quantity.")
        }

        const dimensions = [weight, width, height, length]
        for(const dim of dimensions){
            if(dim !== null && (isNaN(dim) || dim < 0)){
                return responseHandler(res, 400, "Shipping values must be valid positive numbers.")
            }
        }

        if(!categories || !Array.isArray(categories) || categories.length === 0){
            return responseHandler(res, 400, "At least one category is required.")
        }
        if(tags && !Array.isArray(tags)){
            return responseHandler(res, 400, "Tags must be an array.")
        }
        if(relatedProducts && !Array.isArray(relatedProducts)){
            return responseHandler(res, 400, "Related products must be an array.")
        }

        if(image && typeof image !== "object"){
            return responseHandler(res, 400, "Invalid product image format.")
        }
        if(gallery && !Array.isArray(gallery)){
            return responseHandler(res, 400, "Gallery must be an array.")
        }

        // Find Shipping Class By ID
        if(shippingClass){
            const foundShippingClass = await ShippingClass.findById(shippingClass)
            if(!foundShippingClass){
                return responseHandler(res, 400, "Shipping class not found.")
            }
        }

        // Find Categories By ID
        const foundCategories = await Category.find({_id: {$in: categories}})
        if(foundCategories.length !== categories.length){
            return responseHandler(res, 400, "Some categories not found.")
        }

        // Find Tags By ID
        if(tags && tags.length !== 0){
            const foundTags = await Tag.find({_id: {$in: tags}})
            if(foundTags.length !== tags.length){
                return responseHandler(res, 400, "Some tags not found.")
            }
        }

        // Find Brand By ID
        if(brand?.trim()){
            const foundBrand = await Brand.findById(brand)
            if(!foundBrand){
                return responseHandler(res, 400, "Brand not found.")
            }
        }

        // Find Related Products By ID
        if(relatedProducts && relatedProducts?.length !== 0){
            const foundProducts = await Product.find({_id: {$in: relatedProducts}})
            if(foundProducts.length !== relatedProducts.length){
                return responseHandler(res, 400, "Some related products not found.")
            }
        }

        // Find Attributes By ID
        const attributeIds = attributes?.map((attr)=>attr?.attribute?.toString())
        const foundAttributes = await Attribute.find({_id: {$in: attributeIds}})
        if(foundAttributes?.length !== attributeIds?.length){
            return responseHandler(res, 400, 'Some attributes not found.')
        }

        // Find Attribute Values By ID
        const attributeValueIds = attributes?.flatMap((attr)=>attr?.values)
        const foundAttrValues = await AttributeValue.find({_id: {$in: attributeValueIds}})
        if(attributeValueIds?.length !== foundAttrValues?.length){
            return responseHandler(res, 400, 'Some attribute values not found.')
        }

        // Valid Attribute 
        for(let attribute of attributes){
            const foundValues = await AttributeValue.find({
                _id: {$in: attribute.values},
                attributeId: attribute.attribute
            })
            if(foundValues.length !== attribute.values.length){
                return responseHandler(res, 400, 'Some attribute values are invalid for the selected attribute.')
            }
        }

        // Update Fields
        existingProduct.name = name;
        existingProduct.shortDescription = shortDescription || '';
        existingProduct.description = description || '';
        existingProduct.general.regularPrice = regularPrice;
        existingProduct.general.salePrice = salePrice;
        existingProduct.general.saleStartDate = saleStartDate ? new Date(saleStartDate) : null;
        existingProduct.general.saleEndDate = saleEndDate ? new Date(saleEndDate) : null;
        existingProduct.inventory.quantity = quantity;
        existingProduct.inventory.lowStockThreshold = lowStockThreshold;
        existingProduct.shipping.weight = weight;
        existingProduct.shipping.width = width;
        existingProduct.shipping.height = height;
        existingProduct.shipping.length = length;
        existingProduct.shipping.class = shippingClass || null;
        existingProduct.categories = categories;
        existingProduct.tags = tags || [];
        existingProduct.brand = brand || null;
        existingProduct.relatedProducts = relatedProducts || [];
        existingProduct.image = image || {url: '', altTag: ''};
        existingProduct.gallery = gallery || [];
        existingProduct.attributes = attributes || [];
        existingProduct.status = status;
        await existingProduct.save()


        // Update Variations
        if(type === 'variable' && variations?.length > 0){
            for(let [idx, item] of variations.entries()){
                // check if variation exists
                const existingVariation = await Variation.findById(item.id);
                if(!existingVariation){
                    return responseHandler(res, 400, `Variation #${idx+1} not found.`);
                }

                // validate prices
                const reg = Number(item.regularPrice);
                const sale = item.salePrice ? Number(item.salePrice) : null;
                if(isNaN(reg) || reg <= 0){
                    return responseHandler(res, 400, `Invalid regular price for variation #${idx+1}`);
                }
                if(sale !== null){
                    if(isNaN(sale) || sale < 0){
                        return responseHandler(res, 400, `Invalid sale price for variation #${idx+1}`);
                    }
                    if(sale >= reg){
                        return responseHandler(res, 400, `Sale price must be less than regular price for variation #${idx+1}`);
                    }
                }

                // validate stock status
                if(!["in_stock", "out_of_stock"].includes(item.stockStatus)){
                    return responseHandler(res, 400, `Invalid stock status for variation #${idx+1}`);
                }

                // validate variant
                if(!item.variant || item.variant.length === 0){
                    return responseHandler(res, 400, `Variant combination missing for variation #${idx+1}`);
                }
                for(let v of item.variant){
                    if(!v?.attribute || !v.value){
                        return responseHandler(res, 400, `Invalid variant data in variation #${idx+1}`);
                    }
                }

                // update existing variation
                existingVariation.variant = item.variant;
                existingVariation.image = item.image || {url: '', altTag: ''};
                existingVariation.regularPrice = reg;
                existingVariation.salePrice = sale;
                existingVariation.saleStartDate = item.saleStartDate ? new Date(item.saleStartDate) : null;
                existingVariation.saleEndDate = item.saleEndDate ? new Date(item.saleEndDate) : null;
                existingVariation.stockStatus = item.stockStatus;
                existingVariation.weight = item.weight ?? null;
                existingVariation.width = item.width ?? null;
                existingVariation.height = item.height ?? null;
                existingVariation.length = item.length ?? null;
                existingVariation.shippingClass = item.shippingClass || null;

                await existingVariation.save();
            }
        }

        return responseHandler(res, 201, `Product ${status} successfully.`)
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}



// Delete Product
export const deleteProduct = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Product Id From Params
        const {id} = req.params
        if(!id){
            return responseHandler(res, 400, 'Invalid product ID.')
        }

        // Find Product By ID
        const product = await Product.findById(id)
        if(!product){
            return responseHandler(res, 404, 'Product not found.')
        }

        // Delete Variations
        await Variation.deleteMany({ product: id })

        // Delete Reviews
        await Review.deleteMany({ product: id })

        // Delete Product
        await Product.findByIdAndDelete(id)

        return responseHandler(res, 200, 'Product deleted successfully.')
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}



// Toggle Featured
export const toggleFeatured = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user;
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.');
        }

        // Product Id From Params
        const {id} = req.params;
        if(!id){
            return responseHandler(res, 400, 'Invalid product ID.');
        }

        // Find Product By ID
        const product = await Product.findById(id);
        if(!product){
            return responseHandler(res, 404, 'Product not found.');
        }

        // Toggle isFeatured
        product.isFeatured = !product.isFeatured;
        await product.save();

        return responseHandler(res, 200, `Product is now ${product.isFeatured ? 'featured' : 'not featured'}.`);
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}














