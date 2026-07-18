import Country from "../models/country.model.js";
import { responseHandler } from "../utils/responseHandler.js";


// Get All Countries
export const getAllCountries = async (req, res)=>{
    try{
        // Get Current User From Middleware
        // const currentUser = req.user
        // if(!['superadmin', 'admin'].includes(currentUser.role)){
        //     return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        // }

        // Filter Data From Query
        const {search=""} = req.query

        // Filter
        const filter = {}
        if(search?.trim()){
            filter.name = {$regex: search.trim(), $options: 'i'}
        }

        // Find Countries
        const countries = await Country.find(filter).sort({name: 1})

        return responseHandler(res, 200, 'Countries fetched successfully.', countries)
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
};