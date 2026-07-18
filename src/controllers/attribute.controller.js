import { responseHandler } from "../utils/responseHandler.js";
import Attribute from "../models/attribute.model.js";
import Product from "../models/product.model.js"; // Optional if you want product count
import AttributeValue from "../models/attributeValue.model.js";


// Add Attribute
export const addAttribute = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user;
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.');
        }

        // Get Attribute Data From Body
        const {name, shortDesc=''} = req.body;
        const newName = name?.toLowerCase()

        // Validation
        if(!name?.trim()){
            return responseHandler(res, 400, 'Attribute name is required.');
        }
        if(shortDesc && shortDesc.length > 200){
            return responseHandler(res, 400, 'Description cannot exceed 200 characters.');
        }

        // Check is Exist
        const existingAttribute = await Attribute.findOne({name: {$regex: `^${name?.trim()}$`, $options: 'i'}})
        if(existingAttribute){
            return responseHandler(res, 400, 'An attribute with this name already exists.')
        }

        // Create New Attribute
        const newAttribute = await Attribute.create({
            name,
            description: shortDesc
        });

        return responseHandler(res, 201, 'Attribute created successfully.', newAttribute);
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error);
    }
};


// Get All Attributes
export const getAllAttributes = async (req, res)=>{
    try{
        // Get Attribute Filter Data From Query
        let { search='', status='', page=1, limit=10 } = req.query;
        page = Number(page);
        limit = Number(limit);

        // Validate
        if(status && !['active', 'inactive'].includes(status)){
            return responseHandler(res, 400, 'Invalid status value.');
        }
        if(isNaN(page) || page < 1){
            return responseHandler(res, 400, 'Invalid page number.');
        }
        if(isNaN(limit) || limit < 1){
            return responseHandler(res, 400, 'Invalid limit value.');
        }

        // Filter
        let filter = {};
        if(search?.trim()){
            filter.name = { $regex: search, $options: 'i' };
        }
        if(status){
            filter.isActive = status === 'active';
        }

        // Get All Attributes
        const totalAttributes = await Attribute.countDocuments(filter);
        const attributes = await Attribute.find(filter)
            .skip((page - 1) * limit)
            .limit(limit)
            .sort({ createdAt: -1 });

        // attribute with product count
        const attributesWithProductCount = await Promise.all(
            attributes.map(async (attr)=>{
                const productCount = await Product.countDocuments({attributes: { $in: [attr._id]}});
                return { ...attr.toObject(), productCount };
            })
        );

        return responseHandler(res, 200, 'Attributes fetched successfully.', {
            attributes: attributesWithProductCount,
            totalAttributes
        });
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error);
    }
};


// Update Attribute
export const updateAttribute = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user;
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.');
        }

        // Get Attribute Data From Body
        const {attributeId, name, shortDesc=''} = req.body;
        
        // Validate
        if(!attributeId){
            return responseHandler(res, 400, 'Attribute ID is required.');
        }
        if(!name?.trim()){
            return responseHandler(res, 400, 'Attribute name is required.');
        }

        // Check is Exist
        const existingAttribute = await Attribute.findOne({
            _id: {$ne: attributeId},
            name: {$regex: `^${name?.trim()}$`, $options: 'i'}
        })
        if(existingAttribute){
            return responseHandler(res, 400, 'An attribute with this name already exists.')
        }

        // Find Attribute By ID
        const attribute = await Attribute.findById(attributeId);
        if(!attribute){
            return responseHandler(res, 404, 'Attribute not found.');
        }

        // Save Data
        attribute.name = name;
        attribute.description = shortDesc;
        await attribute.save();

        return responseHandler(res, 200, 'Attribute updated successfully.', attribute);
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error);
    }
};


// Delete Attribute
export const deleteAttribute = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user;
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.');
        }

        // Get Attribute Id From Params
        let {attributeId} = req.params;
        if(!attributeId){
            return responseHandler(res, 400, 'Attribute ID is required.');
        }

        // Find Attribute By ID
        const attribute = await Attribute.findById(attributeId);
        if(!attribute){
            return responseHandler(res, 404, 'Attribute not found.');
        }

        // Check if attribute is used in any product
        // const productCount = await Product.countDocuments({attributes: {$in: [attributeId]}});
        // if(productCount > 0){
        //     return responseHandler(res, 400, 'Cannot delete attribute because it is associated with products.');
        // }

        // Check if attribute has any values
        const valueCount = await AttributeValue.countDocuments({attributeId});
        if(valueCount > 0){
            return responseHandler(res, 400, 'Cannot delete attribute because it has associated values.');
        }

        // Delete Attribute
        await Attribute.findByIdAndDelete(attributeId);

        return responseHandler(res, 201, 'Attribute deleted successfully.');
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error);
    }
};


// Toggle Attribute Status
export const toggleAttributeStatus = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user;
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.');
        }

        // Get Attribute ID From Params
        let {attributeId} = req.params;
        if(!attributeId){
            return responseHandler(res, 400, 'Attribute ID is required.');
        }

        // Find Attribute By ID
        const attribute = await Attribute.findById(attributeId);
        if(!attribute){
            return responseHandler(res, 404, 'Attribute not found.');
        }

        // Toggle Attribute Status
        attribute.isActive = !attribute.isActive;
        await attribute.save();

        return responseHandler(res, 200, `Attribute ${attribute.isActive ? 'activated' : 'deactivated'} successfully.`);
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error);
    }
};