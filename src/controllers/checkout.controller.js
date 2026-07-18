import Cart from "../models/cart.model.js"
import Coupon from "../models/coupon.model.js"
import CouponUsage from "../models/couponUsage.model.js"
import ShippingClass from "../models/shippingClass.model.js"
import ShippingMethod from "../models/shippingMethod.model.js"
import StoreSettings from "../models/storeSetting.model.js"
import { responseHandler } from "../utils/responseHandler.js"


// Get Order Summary
export const getOrderSummary = async (req, res)=>{
    const now = new Date()
    try{
        // Filter Data From Query
        let {country="", city="", coupon=""} = req.query

        // Get Current User From Middleware
        const userId = req.user._id
    
        // Find Cart By Current User ID
        let cart = await Cart.findOne({userId})
        .populate('products.product')
        .populate({
            path: 'products.variant',
            populate: [
                {path: 'variant.attribute'},
                {path: 'variant.value'}
            ]
        })

        // Create If No Cart
        if(!cart){
            cart = await Cart.create({
                userId,
                products: []
            })
        }

        // Products
        const products = cart.products || []

        // Product With Prices
        const productsWithPrices = []
        for(let p of products){

            if(p?.product?.type === 'simple'){

                const reg = p?.product?.general?.regularPrice ? p?.product?.general?.regularPrice : null
                const sale = p?.product?.general?.salePrice ? p?.product?.general?.salePrice : null
                const start = p?.product?.general?.saleStartDate ? new Date(p?.product?.general?.saleStartDate) : null
                const end = p?.product?.general?.saleEndDate ? new Date(p?.product?.general?.saleEndDate) : null
                const qty = p?.quantity ? p?.quantity : 1

                let price = null
                let priceWithQty = null

                if(!sale){
                    price = reg
                    priceWithQty = reg * qty
                }else if(sale && !start && !end){
                    price = sale
                    priceWithQty = sale * qty
                }else if(sale && start && end && start < now && end > now){
                    price = sale
                    priceWithQty = sale * qty
                }else if(sale && start && !end && start < now){
                    price = sale
                    priceWithQty = sale * qty
                }else if(sale && !start && end && end > now){
                    price = sale
                    priceWithQty = sale * qty
                }else{
                    price = reg
                    priceWithQty = reg * qty
                }

                productsWithPrices.push({
                    ...p.toObject(),
                    price,
                    priceWithQty
                })

            }else{

                const reg = p?.variant?.regularPrice ? p?.variant?.regularPrice : null
                const sale = p?.variant?.salePrice ? p?.variant?.salePrice : null
                const start = p?.variant?.saleStartDate ? new Date(p?.variant?.saleStartDate) : null
                const end = p?.variant?.saleEndDate ? new Date(p?.variant?.saleEndDate) : null
                const qty = p?.quantity ? p?.quantity : 1

                let price = null
                let priceWithQty = null

                if(!sale){
                    price = reg
                    priceWithQty = reg * qty
                }else if(sale && !start && !end){
                    price = sale
                    priceWithQty = sale * qty
                }else if(sale && start && end && start < now && end > now){
                    price = sale
                    priceWithQty = sale * qty
                }else if(sale && start && !end && start < now){
                    price = sale
                    priceWithQty = sale * qty
                }else if(sale && !start && end && end > now){
                    price = sale
                    priceWithQty = sale * qty
                }else{
                    price = reg
                    priceWithQty = reg * qty
                }

                productsWithPrices.push({
                    ...p.toObject(),
                    price,
                    priceWithQty
                })

            }

        }

        // Products With Tax
        const storeSetting = await StoreSettings.findOne()
        const applyTax = storeSetting?.tax || 0
        const totalPrice = productsWithPrices.reduce((sum, item)=>sum + item?.priceWithQty, 0)
        const taxCost = applyTax > 0 ? (totalPrice * applyTax) / 100 : 0



        /* =============
            SHIPPING
        ============= */

        const finalShipping = {}

        // Match Shipping Method
        if(country?.trim() && city?.trim()){

            const matchedShipping = null

            let crrMethod = null

            // Shipping Method By Country & City
            crrMethod = await ShippingMethod.find({
                isEnabled: true,
                shippingLocation: {
                    $elemMatch: {
                        country: country,
                        cities: city?.toLowerCase()
                    }
                }
            }).sort({createdAt: -1})

            // Shipping Method By Country
            if(!crrMethod || crrMethod?.length === 0){
                crrMethod = await ShippingMethod.find({
                    isEnabled: true,
                    shippingLocation: {
                        $elemMatch: {
                            country: country,
                            cities: []
                        }
                    }
                }).sort({createdAt: -1})
            }

            // Cart Products Classes
            let cartClasses = productsWithPrices?.map((item)=>{
                if(item?.product?.type === 'simple'){
                    if(item?.product?.shipping?.class){
                        return item?.product?.shipping?.class?.toString()
                    }else{
                        return null
                    }
                }else{
                    if(item?.variant?.shippingClass){
                        return item?.variant?.shippingClass?.toString()
                    }else if(item?.product?.shipping?.class){
                        return item?.product?.shipping?.class?.toString()
                    }else{
                        return null
                    }
                }
            })
            cartClasses = cartClasses?.filter((item)=>item !== null)




            // Match Final One Method
            let lastMethod = null
            
            if(cartClasses?.length > 0){
                for(let m of crrMethod){

                    let mClasses = m?.flatRate?.shippingClassCosts
                    ?.map((item)=>item?.shippingClass?.toString())
                    ?.filter(Boolean) || []

                    let isMatchedWithProductsClasses = cartClasses?.some((item)=>mClasses?.includes(item))

                    if(m?.shippingType !== 'free_shipping' && isMatchedWithProductsClasses){
                        lastMethod = m
                        break
                    }else{
                        lastMethod = null
                    }

                }
            }else{
                for(let m of crrMethod){

                    if(m?.shippingType === 'free_shipping'){

                        if(m?.freeShipping?.condition === 'minimum_order_amount'){

                            if(totalPrice >= m?.freeShipping?.minimumOrderAmount){
                                lastMethod = m
                                break
                            }else{
                                lastMethod = null
                            }

                        }else{
                            lastMethod = m
                            break
                        }

                    }else{
                        lastMethod = m
                        break
                    }

                }
            }



            // Shipping Methods Data | Free Shipping
            if(lastMethod?.shippingType === 'free_shipping'){
                finalShipping.method = 'free_shipping',
                finalShipping.cost = 0,
                finalShipping.classes = []
            }
            
            // Shipping Methods Data | Flat Rate Shipping
            if(lastMethod?.shippingType === 'flat_rate'){

                // Shipping Classes With Price
                const classesWithPrice = []
                const mClasses = lastMethod?.flatRate?.shippingClassCosts
                for(let c of cartClasses){
                    const match = mClasses?.find((item)=>item?.shippingClass?.toString() === c?.toString())
                    if(match){
                        classesWithPrice.push(match)
                    }
                }

                // Shipping Classes With Price And Name
                const classesWithClassNameAndPrice = await Promise.all(
                    classesWithPrice?.map(async (item)=>{

                        const c = await ShippingClass.findById(item?.shippingClass).select('name')

                        return {
                            ...c?.toObject(),
                            ...item?.toObject()
                        }

                    })
                )


                finalShipping.method = 'flat_rate',
                finalShipping.cost = lastMethod?.flatRate?.cost,
                finalShipping.classes = []


                // Final Classes
                if(lastMethod?.flatRate?.calculationType === 'per_class'){
                    finalShipping.classes = classesWithClassNameAndPrice
                }else{
                    let maxCostClass = null

                    for(let item of classesWithClassNameAndPrice){
                        if(!maxCostClass || item?.classCost > maxCostClass?.classCost){
                            maxCostClass = item
                        }
                    }

                    finalShipping.classes = [maxCostClass]
                }

                // console.log("++++++++++++++++++++++++++++++++++++++")
                // console.log("++++++++++++++++++++++++++++++++++++++")
                // console.log("Product Classes: ", classesWithClassNameAndPrice)
                // console.log("++++++++++++++++++++++++++++++++++++++")
                // console.log("Last Method: ", lastMethod)
                // console.log("++++++++++++++++++++++++++++++++++++++")
                // console.log("Final Slipping", finalShipping)
                // console.log("++++++++++++++++++++++++++++++++++++++")
                // console.log("++++++++++++++++++++++++++++++++++++++")

            }

        }

        // Total Shipping Cost
        const shippingBaseCost = (finalShipping && finalShipping?.method) ? finalShipping?.cost : 0
        const totalShippingClassCost = (finalShipping && finalShipping?.classes && Array.isArray(finalShipping?.classes) && finalShipping?.classes?.length > 0 ? finalShipping?.classes?.reduce((sum, item)=>sum + item?.classCost, 0) : 0)
        const totalShippingCost = shippingBaseCost + (totalShippingClassCost || 0)



        /* ===========
            COUPON
        =========== */

        const finalCoupon = {
            isExist: false,
            message: "No coupon applied.",
            code: "",
            discount: 0
        }

        // Coupon Filter
        const couponFilter = {}
        if(coupon?.trim()){
            // Filter
            couponFilter.code = {$regex: `^${coupon?.trim()}$`}
            couponFilter.status = 'active'


            // Match Coupon
            const matchedCoupon = await Coupon.findOne(couponFilter)
            if(!matchedCoupon){
                finalCoupon.isExist = false
                finalCoupon.message = 'Invalid coupon.'
                finalCoupon.code = ''
                finalCoupon.discount = 0
            }

            // Validate Coupon
            if(matchedCoupon){

                // Validate Data
                const start = matchedCoupon?.startDate ? new Date(matchedCoupon?.startDate) : null
                const end = matchedCoupon?.expiryDate ? new Date(matchedCoupon?.expiryDate) : null

                const min = matchedCoupon?.minimumSpend ? matchedCoupon?.minimumSpend : null
                const max = matchedCoupon?.maximumSpend ? matchedCoupon?.maximumSpend : null

                const userLimit = (matchedCoupon?.usesLimitPerUser && matchedCoupon?.usesLimitPerUser > 0) ? matchedCoupon?.usesLimitPerUser : null
                const useLimit = matchedCoupon?.totalUsesLimit > 0 ? matchedCoupon?.totalUsesLimit : null

                let userCouponUsed = await CouponUsage.findOne({
                    coupon: matchedCoupon?._id,
                    user: userId
                })
                if(!userCouponUsed){
                    userCouponUsed = await CouponUsage.create({
                        coupon: matchedCoupon?._id,
                        user: userId,
                        usedCount: 0
                    })
                }
                const userCouponUsedCount = userCouponUsed?.usedCount

                const eligibleProducts = productsWithPrices?.filter((item)=>{

                    const product = item.product

                    if(!matchedCoupon?.products?.length && !matchedCoupon?.categories?.length && !matchedCoupon?.brands?.length && !matchedCoupon?.tags?.length){
                        return true
                    }

                    let isMatched = false

                    // Product
                    if(matchedCoupon?.products?.some((id)=>id?.toString() === product?._id?.toString())){
                        isMatched = true
                    }

                    // Category
                    if(product?.categories?.some((cat)=>matchedCoupon?.categories?.some((id)=>id?.toString() === cat?.toString()))){
                        isMatched = true
                    }

                    // Tags
                    if(product?.tags?.some((tag)=>matchedCoupon?.tags?.some((id)=>id?.toString() === tag?.toString()))){
                        isMatched = true
                    }

                    // Brands
                    if(matchedCoupon?.brands?.some((id)=>id?.toString() === product?.brand?.toString())){
                        isMatched = true
                    }

                    return isMatched
                })



                // Validate Date
                let isDateOk = false

                if(!start && !end){
                    isDateOk = true
                }else if(start && end && start < now && end > now){
                    isDateOk = true
                }else if(start && !end && start < now){
                    isDateOk = true
                }else if(!start && end && end > now){
                    isDateOk = true
                }else{
                    isDateOk = false
                }

                // Validate Range
                let isRangeOk = false

                if(eligibleProducts?.length > 0){
                    const eProductsTotal = eligibleProducts?.reduce((sum, item)=>sum + item?.priceWithQty, 0)

                    if(!min && !max){
                        isRangeOk = true
                    }else if(min && max && min <= eProductsTotal && max >= eProductsTotal){
                        isRangeOk = true
                    }else if(min && !max && min <= eProductsTotal){
                        isRangeOk = true
                    }else if(!min && max && max >= eProductsTotal){
                        isRangeOk = true
                    }else{
                        isRangeOk = false
                    }
                }else{
                    if(!min && !max){
                        isRangeOk = true
                    }else if(min && max && min <= totalPrice && max >= totalPrice){
                        isRangeOk = true
                    }else if(min && !max && min <= totalPrice){
                        isRangeOk = true
                    }else if(!min && max && max >= totalPrice){
                        isRangeOk = true
                    }else{
                        isRangeOk = false
                    }
                }

                // Validate Limit
                let isLimitOk = false

                if(!useLimit && !userLimit){
                    isLimitOk = true
                }else if(useLimit && userLimit && useLimit > 0 && userLimit > userCouponUsedCount){
                    isLimitOk = true
                }else if(useLimit && !userLimit && useLimit > 0){
                    isLimitOk = true
                }else if(!useLimit && userLimit && userLimit > userCouponUsedCount){
                    isLimitOk = true
                }else{
                    isLimitOk = false
                }

                // Now Count Discount
                if(isDateOk && isRangeOk && isLimitOk){

                    let calculateTotalPrice = 0
                    let calculateDiscount = 0

                    if(eligibleProducts?.length > 0){
                        calculateTotalPrice = eligibleProducts?.reduce((sum, item)=>sum + item?.priceWithQty, 0)
                    }else{
                        calculateTotalPrice = totalPrice
                    }


                    const dType = matchedCoupon?.discountType ? matchedCoupon?.discountType : null
                    const dAmount = matchedCoupon?.amount ? matchedCoupon?.amount : null
                    const dMax = matchedCoupon?.maxDiscount ? matchedCoupon?.maxDiscount : null

                    if(dType && dType === 'percentage'){
                        let pAmount = (calculateTotalPrice * dAmount) / 100
                        if(dMax && pAmount > dMax){
                            pAmount = dMax
                        }

                        if(pAmount <= calculateTotalPrice){
                            finalCoupon.isExist = true
                            finalCoupon.message = 'Coupon applied.'
                            finalCoupon.code = matchedCoupon?.code
                            finalCoupon.discount = pAmount
                        }else{
                            finalCoupon.isExist = false
                            finalCoupon.message = 'Invalid coupon.'
                            finalCoupon.code = ''
                            finalCoupon.discount = 0
                        }
                    }else if(dType && dType === 'fixed'){
                        if(dAmount <= calculateTotalPrice){
                            finalCoupon.isExist = true
                            finalCoupon.message = 'Coupon applied.'
                            finalCoupon.code = matchedCoupon?.code
                            finalCoupon.discount = dAmount
                        }else{
                            finalCoupon.isExist = false
                            finalCoupon.message = 'Invalid coupon.'
                            finalCoupon.code = ''
                            finalCoupon.discount = 0
                        }
                    }
                }else{
                    finalCoupon.isExist = false
                    finalCoupon.message = 'Invalid coupon.'
                    finalCoupon.code = ''
                    finalCoupon.discount = 0
                }

            }
        }




        // Final Price
        const finalPrice = ((totalPrice + taxCost) - finalCoupon?.discount) + (totalShippingCost || 0)

        return responseHandler(res, 200, 'Order summary fetched successfully.', {
            products: productsWithPrices,
            subtotal: totalPrice,
            tax: taxCost,
            shipping: {
                totalCost: totalShippingCost,
                method: finalShipping
            },
            coupon: finalCoupon,
            total: finalPrice
        })
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}