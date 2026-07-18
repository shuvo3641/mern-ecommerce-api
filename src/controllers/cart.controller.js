import Cart from "../models/cart.model.js";
import Product from "../models/product.model.js";
import Variation from "../models/variation.model.js";
import { responseHandler } from "../utils/responseHandler.js";



// GET Cart
export const getCart = async (req, res)=>{
    const now = new Date()
    try{
        // Current User ID From Middleware
        const userId = req.user._id;

        // Find Cart
        let cart = await Cart.findOne({userId})
        .populate({
            path: "products.product"
        })
        .populate({
            path: "products.variant",
            populate: [
                {path: "variant.attribute"},
                {path: "variant.value"}
            ]
        })

        // Create If Not Exist
        if(!cart){
            cart = await Cart.create({
                userId,
                products: []
            });
        }

        // Products & Total Products
        let products = cart?.products || []

        // Products With Price
        products = products?.map((item)=>{
            if(item?.product?.type === 'simple' && !item?.variant){
                
                const reg = item?.product?.general?.regularPrice ? item?.product?.general?.regularPrice : 0
                const sale = item?.product?.general?.salePrice ? item?.product?.general?.salePrice : null
                const start = item?.product?.general?.saleStartDate ? new Date(item?.product?.general?.saleStartDate) : null
                const end = item?.product?.general?.saleEndDate ? new Date(item?.product?.general?.saleEndDate) : null

                let price = reg

                if(!sale){
                    price = reg
                }else if(sale && !start && !end){
                    price = sale
                }else if(sale && start && end && start < now && end > now){
                    price = sale
                }else if(sale && start && !end && start < now){
                    price = sale
                }else if(sale && !start && end && end > now){
                    price = sale
                }else{
                    price = reg
                }

                return {
                    ...item?.toObject(),
                    price: price,
                    total: item?.quantity * price
                }
            }else if(item?.product?.type === "variable" && item?.variant){

                const reg = item?.variant?.regularPrice ? item?.variant?.regularPrice : 0
                const sale = item?.variant?.salePrice ? item?.variant?.salePrice : null
                const start = item?.variant?.saleStartDate ? new Date(item?.variant?.saleStartDate) : null
                const end = item?.variant?.saleEndDate ? new Date(item?.variant?.saleEndDate) : null

                let price = reg

                if(!sale){
                    price = reg
                }else if(sale && !start && !end){
                    price = sale
                }else if(sale && start && end && start < now && end > now){
                    price = sale
                }else if(sale && start && !end && start < now){
                    price = sale
                }else if(sale && !start && end && end > now){
                    price = sale
                }else{
                    price = reg
                }

                return {
                    ...item?.toObject(),
                    price: price,
                    total: item?.quantity * price
                }
            }
        })

        // Total Products
        const totalProducts = cart?.products?.length || 0

        return responseHandler(res, 200, "Cart fetched successfully.", {
            products,
            totalProducts
        });
    }catch(error){
        return responseHandler(res, 500, "Internal server error.", null, error);
    }
};




// Add To Cart
export const addToCart = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const userId = req.user._id

        // Get Data From Body
        let {product: productId, quantity, variation: variationId} = req.body
        quantity = Number(quantity)

        // Validate
        if(!productId){
            return responseHandler(res, 400, 'Product ID is required.')
        }
        if(!quantity){
            return responseHandler(res, 400, 'Quantity is required.')
        }
        if(isNaN(quantity)){
            return responseHandler(res, 400, 'Quantity must be a valid number.')
        }
        if(quantity < 1){
            return responseHandler(res, 400, 'Quantity must be at least 1.')
        }

        // Find Product By ID
        const product = await Product.findById(productId)
        if(!product){
            return responseHandler(res, 404, 'Product not found.')
        }

        // If Drafted
        if(product?.status === 'drafted'){
            return responseHandler(res, 400, 'This product is currently unavailable.')
        }

        // Validate Stock
        if(product?.inventory?.quantity === 0){
            return responseHandler(res, 400, 'This product is out of stock.')
        }
        if(product?.inventory?.quantity < quantity){
            return responseHandler(res, 400, 'Not enough stock available.')
        }

        // Variable Product
        if(product.type === 'variable'){
            // Validate
            if(!variationId){
                return responseHandler(res, 400, 'Please select product options.');
            }

            // Find Variation By ID
            const variation = await Variation.findOne({
                _id: variationId,
                product: productId
            })
            if(!variation){
                return responseHandler(res, 400, 'Invalid product variation.')
            }
            
            // Validate Stock
            if(variation?.stockStatus === 'out_of_stock'){
                return responseHandler(res, 400, 'This variation is out of stock.')
            }

            // Already In Cart
            const cart = await Cart.findOne({userId})
            if(!cart){
                // Create
                await Cart.create({
                    userId,
                    products: [{
                        product: productId,
                        variant: variationId,
                        quantity
                    }]
                })

                return responseHandler(res, 200, 'Product added to cart.')
            }else{
                const isExist = cart?.products?.some((item)=>item?.product?.toString() === productId?.toString() && item?.variant?.toString() === variationId?.toString())
                if(isExist){
                    return responseHandler(res, 400, 'This product is already in your cart.')
                }else{
                    // Add To Cart
                    cart.products.push({
                        product: productId,
                        variant: variationId,
                        quantity
                    })
                    await cart.save()

                    return responseHandler(res, 200, 'Product added to cart.')
                }
            }
        }

        // Simple Product
        if(product.type === 'simple'){
            // Already Exist
            const cart = await Cart.findOne({userId})
            if(!cart){
                // Create
                await Cart.create({
                    userId,
                    products: [{
                        product: productId,
                        variant: null,
                        quantity
                    }]
                })

                return responseHandler(res, 200, 'Product added to cart.')
            }else{
                const isExist = cart?.products?.some((item)=>item?.product?.toString() === productId?.toString())
                if(isExist){
                    return responseHandler(res, 400, 'This product is already in your cart.')
                }else{
                    // Add To Cart
                    cart.products.push({
                        product: productId,
                        variant: null,
                        quantity
                    })
                    await cart.save()

                    return responseHandler(res, 200, 'Product added to cart.')
                }
            }
        }
    }catch(error){
        return responseHandler(res, 500, 'Internal server error', null, error)
    }
}




// TOGGLE CART
export const toggleCart = async (req, res)=>{
    try{
        // Get Current User ID From Middleware
        const userId = req.user._id;

        // Product ID From Params
        const {productId} = req.params;
        if(!productId){
            return responseHandler(res, 400, "Product ID is required.");
        }

        // Find product
        const product = await Product.findById(productId);
        if(!product){
            return responseHandler(res, 404, "Product not found.");
        }

        // If Variable product
        if(product.type === "variable"){
            return responseHandler(res, 400, "Please select options from product page.");
        }

        // Find cart
        let cart = await Cart.findOne({userId});
        if(!cart){
            cart = await Cart.create({
                userId,
                products: []
            });
        }

        // Check existing item index
        const isExist = cart.products.some((item)=>item?.product?.toString() === productId.toString());

        if(isExist){
            // REMOVE
            const filtered = cart.products.filter((item)=>item?.product?.toString() !== productId?.toString())

            // Add & Save
            cart.products = filtered
            await cart.save()

            return responseHandler(res, 200, 'Product removed from cart.')
        }else{
            // If Drafted
            if(product?.status === 'drafted'){
                return responseHandler(res, 400, 'This product is currently unavailable.')
            }
            
            // ADD
            cart.products.push({
                product: productId,
                variant: null,
                quantity: 1
            });
        }

        // Save
        await cart.save();

        return responseHandler(res, 200, "Product added to cart.", cart);
    }catch(error){
        return responseHandler(res, 500, "Internal server error.", null, error);
    }
};




// Remove From Cart
export const removeFromCart = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const userId = req.user._id

        // Product ID From Params
        const {productId=null, variantId=null} = req.body

        // Validate
        if(!productId){
            return responseHandler(res, 400, 'Product ID is required.')
        }

        // Find Product By ID
        const product = await Product.findById(productId)
        if(!product){
            return responseHandler(res, 404, 'Product not found.')
        }
        if(product.type === 'variable' && !variantId){
            return responseHandler(res, 400, 'Variant ID is required for variable product.')
        }

        // Find Variation
        if(product.type === 'variable' && variantId){
            const variation = await Variation.findOne({
                _id: variantId,
                product: productId
            })
            if(!variation){
                return responseHandler(res, 400, 'Invalid variant or variant not found.')
            }
        }

        // Find Cart
        const cart = await Cart.findOne({userId})
        if(!cart){
            // Create
            await Cart.create({
                userId,
                products: []
            })

            return responseHandler(res, 400, 'Cart is empty.')
        }else{
            // Check In Cart
            let isExist = null
            if(variantId){
                isExist = cart?.products?.some((item)=>item?.product?.toString() === productId?.toString() && item?.variant?.toString() === variantId?.toString())
            }else{
                isExist = cart?.products?.some((item)=>item?.product?.toString() === productId?.toString())
            }

            if(isExist){
                // Remove
                let filtered = []
                if(variantId){
                    filtered = cart?.products?.filter((item)=>!(item?.product?.toString() === productId?.toString() && item?.variant?.toString() === variantId?.toString()))
                }else{
                    filtered = cart?.products?.filter((item)=>item?.product?.toString() !== productId?.toString())
                }
                cart.products = filtered
                await cart.save()

                return responseHandler(res, 200, 'Product removed from cart.')
            }else{
                return responseHandler(res, 400, 'This product is not in your cart.')
            }
        }
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}



// Update Cart
export const updateCart = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const userId = req.user._id

        // Product ID From Params
        let {productId=null, variantId=null, quantity=1} = req.body
        quantity = Number(quantity)

        // Validate
        if(!productId){
            return responseHandler(res, 400, 'Product ID is required.')
        }
        // Find Product By ID
        const product = await Product.findById(productId)
        if(!product){
            return responseHandler(res, 404, 'Product not found.')
        }
        if(product.type === 'variable' && !variantId){
            return responseHandler(res, 400, 'Variant ID is required for variable product.')
        }
        // Find Variation
        let variation = null
        if(product.type === 'variable' && variantId){
            variation = await Variation.findOne({
                _id: variantId,
                product: productId
            })
            if(!variation){
                return responseHandler(res, 400, 'Invalid variant or variant not found.')
            }
        }
        // Quantity
        if(quantity && isNaN(quantity)){
            return responseHandler(res, 400, 'Invalid product quantity.')
        }

        // Find Cart By User ID
        const cart = await Cart.findOne({userId})
        if(!cart){
            // Create
            await Cart.create({
                userId,
                products: []
            })

            return responseHandler(res, 400, 'Cart is empty.')
        }else{
            // Check Exist
            let isExist = null
            if(variantId){
                isExist = cart?.products?.some((item)=>item?.product?.toString() === productId?.toString() && item?.variant?.toString() === variantId?.toString())
            }else{
                isExist = cart?.products?.some((item)=>item?.product?.toString() === productId?.toString())
            }

            // Update
            if(isExist){
                // Check Stock 0
                if(product?.inventory?.quantity === 0){
                    return responseHandler(res, 400, 'This product is currently out of stock.')
                }

                // Check Not Enough Stock
                if(product?.inventory?.quantity < quantity){
                    // Find The Cart Item
                    let cartItem = null
                    if(variantId){
                        cartItem = cart?.products?.find((item)=>item?.product?.toString() === productId?.toString() && item?.variant?.toString() === variantId?.toString())
                    }else{
                        cartItem = cart?.products?.find((item)=>item?.product?.toString() === productId?.toString())
                    }

                    // Increase
                    if(quantity > cartItem?.quantity){
                        return responseHandler(res, 400, 'Requested quantity is not available in stock.')
                    }

                    // Decrease
                    if(quantity < cartItem?.quantity){
                        if(quantity > 0){
                            if(product?.type === "variable"){
                                const updated = cart?.products?.map((p)=>(p?.product?.toString() === productId?.toString() && p.variant?.toString() === variantId?.toString()) ? {...p, quantity} : p)
                                cart.products = updated
                                await cart.save()
                            }else{
                                const updated = cart?.products?.map((p)=>(p?.product?.toString() === productId?.toString()) ? {...p, quantity} : p)
                                cart.products = updated
                                await cart.save()
                            }
                        }else{
                            return responseHandler(res, 400, 'Quantity must be at least 1.')
                        }
                    }

                    return responseHandler(res, 400, 'Requested quantity is not available in stock.')
                }

                // Check Stock Status
                if(product.type === 'variable' && variantId){
                    if(variation?.stockStatus === 'out_of_stock'){
                        return responseHandler(res, 400, 'This variant is out of stock.')
                    }
                }

                // Update
                if(quantity > 0){
                    if(product?.type === "variable"){
                        const updated = cart?.products?.map((p)=>(p?.product?.toString() === productId?.toString() && p.variant?.toString() === variantId?.toString()) ? {...p, quantity} : p)
                        cart.products = updated
                        await cart.save()
                    }else{
                        const updated = cart?.products?.map((p)=>(p?.product?.toString() === productId?.toString()) ? {...p, quantity} : p)
                        cart.products = updated
                        await cart.save()
                    }
                }else{
                    return responseHandler(res, 400, 'Quantity must be at least 1.')
                }

                return responseHandler(res, 200, 'Cart updated.')
            }else{
                return responseHandler(res, 400, 'This product is not in your cart.')
            }
        }
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}