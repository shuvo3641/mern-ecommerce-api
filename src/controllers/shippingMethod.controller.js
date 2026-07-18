import Country from "../models/country.model.js"
import ShippingClass from "../models/shippingClass.model.js"
import ShippingMethod from "../models/shippingMethod.model.js"
import { responseHandler } from "../utils/responseHandler.js"


// Add Method
export const addShippingMethod = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Get Shipping Method Data From Body
        const {name, deliveryTime, shippingLocation, shippingType, freeShippingCondition, freeShippingMinimumOrderAmount, flatRateCost, flatRateShippingClassCosts, flatRateCalculationType} = req.body


        // Validate
        if(!name?.trim()){
            return responseHandler(res, 400, 'Shipping method name is required.')
        }
        if(!deliveryTime){
            return responseHandler(res, 400, 'Delivery time is required.')
        }
        if(!['1-3 days', '3-5 days', '5-7 days', '7-10 days', '10-15 days', '15-20 days', '20-30 days', '1-3 months', '3-5 months'].includes(deliveryTime)){
            return responseHandler(res, 400, 'Invalid delivery time.')
        }
        if(!Array.isArray(shippingLocation)){
            return responseHandler(res, 400, 'Shipping location must be an array.')
        }

        if(shippingLocation.length === 0){
            return responseHandler(res, 400, 'At least one shipping location is required.')
        }
        for(let loc of shippingLocation){
            if(!loc.country){
                return responseHandler(res, 400, 'Country is required in each shipping location.')
            }

            // cities optional, but if exists must be array
            if(loc.cities && !Array.isArray(loc.cities)){
                return responseHandler(res, 400, 'Cities must be an array.')
            }
        }
        if(!shippingType){
            return responseHandler(res, 400, 'Shipping type is required.')
        }
        if(!['free_shipping', 'flat_rate'].includes(shippingType)){
            return responseHandler(res, 400, 'Invalid shipping type.')
        }
        if(shippingType === 'free_shipping'){
            if(!freeShippingCondition){
                return responseHandler(res, 400, 'Free shipping condition is required.')
            }
            if(!['no_condition', 'minimum_order_amount'].includes(freeShippingCondition)){
                return responseHandler(res, 400, 'Invalid free shipping condition.')
            }
            if(freeShippingCondition === 'minimum_order_amount'){
                if(!freeShippingMinimumOrderAmount){
                    return responseHandler(res, 400, 'Minimum order amount is required.')
                }
                if(isNaN(freeShippingMinimumOrderAmount)){
                    return responseHandler(res, 400, 'Minimum order amount must be a valid number.')
                }
                if(freeShippingMinimumOrderAmount <= 0){
                    return responseHandler(res, 400, 'Minimum order amount must be greater than 0.')
                }
            }
        }
        if(shippingType === 'flat_rate'){
            if(flatRateCost === undefined || flatRateCost === null){
                return responseHandler(res, 400, 'Flat rate cost is required.')
            }
            if(isNaN(flatRateCost)){
                return responseHandler(res, 400, 'Flat rate cost must be a valid number.')
            }
            if(!Array.isArray(flatRateShippingClassCosts)){
                return responseHandler(res, 400, 'Flat rate shipping class costs must be an array.')
            }
            if(!flatRateCalculationType){
                return responseHandler(res, 400, 'Flat rate calculation type is required.')
            }
            if(flatRateShippingClassCosts.length > 0){
                // Find Class Ids
                const classIds = flatRateShippingClassCosts
                .map((item)=>item.shippingClass)
                .filter((id)=>id)

                // Find Classes By Ids
                const shippingClasses = await ShippingClass.find({_id: {$in: classIds}})
                if(shippingClasses.length !== classIds.length){
                    return responseHandler(res, 400, 'Some shipping classes are invalid.')
                }
            }
            if(!['per_order', 'per_class'].includes(flatRateCalculationType)){
                return responseHandler(res, 400, 'Invalid flat rate calculation type.')
            }
        }

        // Find Countries By ID
        const countryIds = shippingLocation
        .map((item)=>item.country)
        .filter((id)=>id)
        if(countryIds.length === 0){
            return responseHandler(res, 400, 'Country is required in shipping location.')
        }
        const countriesData = await Country.find({_id: {$in: countryIds}})
        if(countryIds.length !== countriesData.length){
            return responseHandler(res, 400, 'Some countries are invalid.')
        }

        // Create Shipping Method
        const newShippingMethod = new ShippingMethod({
            name: name.trim(),
            deliveryTime,
            shippingLocation,
            shippingType,
            // Free Shipping 
            freeShipping: shippingType === 'free_shipping' ? {
                condition: freeShippingCondition,
                minimumOrderAmount: freeShippingCondition === 'minimum_order_amount' ? freeShippingMinimumOrderAmount : 0
            } : {
                condition: 'no_condition',
                minimumOrderAmount: 0
            },
            // Flat Rate
            flatRate: shippingType === 'flat_rate' ? {
                cost: flatRateCost,
                shippingClassCosts: flatRateShippingClassCosts,
                calculationType: flatRateCalculationType
            } : {
                cost: 0,
                shippingClassCosts: [],
                calculationType: 'per_order'
            }
        })
        await newShippingMethod.save()

        return responseHandler(res, 201, 'Shipping method created successfully.')
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}



// Update Method
export const updateShippingMethod = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Get Shipping Method Data From Body
        const {_id, name, deliveryTime, shippingLocation, shippingType, freeShippingCondition, freeShippingMinimumOrderAmount, flatRateCost, flatRateShippingClassCosts, flatRateCalculationType} = req.body

        // Validate
        if(!_id){
            return responseHandler(res, 400, 'Shipping method id is required.')
        }
        if(!name?.trim()){
            return responseHandler(res, 400, 'Shipping method name is required.')
        }
        if(!deliveryTime){
            return responseHandler(res, 400, 'Delivery time is required.')
        }
        if(!['1-3 days', '3-5 days', '5-7 days', '7-10 days', '10-15 days', '15-20 days', '20-30 days', '1-3 months', '3-5 months'].includes(deliveryTime)){
            return responseHandler(res, 400, 'Invalid delivery time.')
        }
        if(!Array.isArray(shippingLocation)){
            return responseHandler(res, 400, 'Shipping location must be an array.')
        }

        if(shippingLocation.length === 0){
            return responseHandler(res, 400, 'At least one shipping location is required.')
        }
        for(let loc of shippingLocation){
            if(!loc.country){
                return responseHandler(res, 400, 'Country is required in each shipping location.')
            }

            if(loc.cities && !Array.isArray(loc.cities)){
                return responseHandler(res, 400, 'Cities must be an array.')
            }
        }
        if(!shippingType){
            return responseHandler(res, 400, 'Shipping type is required.')
        }
        if(!['free_shipping', 'flat_rate'].includes(shippingType)){
            return responseHandler(res, 400, 'Invalid shipping type.')
        }
        if(shippingType === 'free_shipping'){
            if(!freeShippingCondition){
                return responseHandler(res, 400, 'Free shipping condition is required.')
            }
            if(!['no_condition', 'minimum_order_amount'].includes(freeShippingCondition)){
                return responseHandler(res, 400, 'Invalid free shipping condition.')
            }
            if(freeShippingCondition === 'minimum_order_amount'){
                if(!freeShippingMinimumOrderAmount){
                    return responseHandler(res, 400, 'Minimum order amount is required.')
                }
                if(isNaN(freeShippingMinimumOrderAmount)){
                    return responseHandler(res, 400, 'Minimum order amount must be a valid number.')
                }
                if(freeShippingMinimumOrderAmount <= 0){
                    return responseHandler(res, 400, 'Minimum order amount must be greater than 0.')
                }
            }
        }
        if(shippingType === 'flat_rate'){
            if(flatRateCost === undefined || flatRateCost === null){
                return responseHandler(res, 400, 'Flat rate cost is required.')
            }
            if(isNaN(flatRateCost)){
                return responseHandler(res, 400, 'Flat rate cost must be a valid number.')
            }
            if(!Array.isArray(flatRateShippingClassCosts)){
                return responseHandler(res, 400, 'Flat rate shipping class costs must be an array.')
            }
            if(!flatRateCalculationType){
                return responseHandler(res, 400, 'Flat rate calculation type is required.')
            }
            if(flatRateShippingClassCosts.length > 0){
                // Find Class Ids
                const classIds = flatRateShippingClassCosts
                .map((item)=>item.shippingClass)
                .filter((id)=>id)

                // Find Classes By Ids
                const shippingClasses = await ShippingClass.find({_id: {$in: classIds}})
                if(shippingClasses.length !== classIds.length){
                    return responseHandler(res, 400, 'Some shipping classes are invalid.')
                }
            }
            if(!['per_order', 'per_class'].includes(flatRateCalculationType)){
                return responseHandler(res, 400, 'Invalid flat rate calculation type.')
            }
        }

        // Find Method By ID
        const method = await ShippingMethod.findById(_id)
        if(!method){
            return responseHandler(res, 404, 'Shipping method not found.')
        }


        // Validate Countries
        const countryIds = shippingLocation
            .map(item=>item.country)
            .filter(id=>id)
        if(countryIds.length === 0){
            return responseHandler(res, 400, 'Country is required in shipping location.')
        }
        const countriesData = await Country.find({
            _id: { $in: countryIds }
        })
        if(countriesData.length !== countryIds.length){
            return responseHandler(res, 400, 'Some countries are invalid.')
        }


        // Update Shipping Method
        method.name = name.trim()
        method.deliveryTime = deliveryTime
        method.shippingLocation = shippingLocation
        method.shippingType = shippingType
        // Free Shipping
        if(shippingType === 'free_shipping'){
            //method.freeShipping.condition = freeShippingCondition
            // method.freeShipping.minimumOrderAmount = freeShippingCondition === 'minimum_order_amount' ? method.method.method.freeShippingMinimumOrderAmount : 0

            method.freeShipping = {
                condition: freeShippingCondition,
                minimumOrderAmount: freeShippingCondition === 'minimum_order_amount' ? freeShippingMinimumOrderAmount : 0
            }

            // reset flat rate
            method.flatRate = {
                cost: 0,
                shippingClassCosts: [],
                calculationType: 'per_order'
            }

        }
        // Flat Rate
        if(shippingType === 'flat_rate'){
            // method.flatRate.cost = flatRateCost
            // method.flatRate.shippingClassCosts = flatRateShippingClassCosts || []
            // method.flatRate.calculationType = flatRateCalculationType

            method.flatRate = {
                cost: flatRateCost,
                shippingClassCosts: flatRateShippingClassCosts || [],
                calculationType: flatRateCalculationType
            }

            // reset free shipping
            method.freeShipping = {
                condition: 'no_condition',
                minimumOrderAmount: 0
            }

        }
        await method.save()

        return responseHandler(res, 200, 'Shipping method updated successfully.')
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}



// Get Methods
export const getShippingMethods = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Get Methods
        const methods = await ShippingMethod.find()
        .sort({createdAt: -1})
        .populate('shippingLocation.country')
        .populate('flatRate.shippingClassCosts.shippingClass')
        .lean()

        return responseHandler(res, 200, 'Shipping methods fetched successfully.', methods)
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}



// Delete Method
export const deleteShippingMethod = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Get Shipping Method Id From Params
        const {shippingMethodId} = req.params
        if(!shippingMethodId){
            return responseHandler(res, 400, 'Shipping method ID is required.')
        }

        // Restrict Method Delete

        // Find And Delete Method By ID
        const deleted = await ShippingMethod.findByIdAndDelete(shippingMethodId)
        if(!deleted){
            return responseHandler(res, 404, 'Shipping method not found.')
        }

        return responseHandler(res, 200, 'Shipping method deleted successfully.')
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}



// Toggle Status
export const toggleShippingMethodStatus = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Get Shipping Method Id From Params
        const {shippingMethodId} = req.params
        if(!shippingMethodId){
            return responseHandler(res, 400, 'Shipping method ID is required.')
        }

        // Find Shipping Method By ID
        const shippingMethod = await ShippingMethod.findById(shippingMethodId)
        if(!shippingMethod){
            return responseHandler(res, 404, 'Shipping method not found.')
        }

        // Toggle Method Status
        shippingMethod.isEnabled = !shippingMethod.isEnabled
        await shippingMethod.save()

        return responseHandler(res, 200, `Shipping method is now ${shippingMethod.isEnabled ? 'enabled' : 'disabled'}.`)
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}