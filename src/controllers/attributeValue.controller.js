import { responseHandler } from "../utils/responseHandler.js";
import Attribute from "../models/attribute.model.js";
import AttributeValue from "../models/attributeValue.model.js";
import Product from "../models/product.model.js"; // Optional if you want product count


// Add Attribute Value
export const addAttributeValue = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user;
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.');
        }

        // Get Attribute Value Data From Body
        const {attributeId, value, colorCode = '', type} = req.body;

        // Validation
        if(!attributeId){
            return responseHandler(res, 400, 'Attribute ID is required.');
        }
        if(!value?.trim()){
            return responseHandler(res, 400, 'Value is required.');
        }
        if(!['color', 'text'].includes(type)){
            return responseHandler(res, 400, 'Invalid type. Must be "color" or "text".');
        }
        if(type === 'color' && !colorCode?.trim()){
            return responseHandler(res, 400, 'Color code is required for color type.');
        }

        // Check if Attribute exists
        const attribute = await Attribute.findById(attributeId);
        if(!attribute){
            return responseHandler(res, 404, 'Attribute not found.');
        }

        // Check if value already exists for this attribute
        const existingValue = await AttributeValue.findOne({
            attributeId,
            value: { $regex: `^${value.trim()}$`, $options: 'i' }
        });
        if(existingValue){
            return responseHandler(res, 400, 'This value already exists for the attribute.');
        }

        // Create Attribute Value
        const newAttributeValue = await AttributeValue.create({
            attributeId,
            value,
            colorCode,
            type
        });

        return responseHandler(res, 201, 'Attribute value created successfully.', newAttributeValue);
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error);
    }
};


// Get All Attribute Values
export const getAllAttributeValues = async (req, res)=>{
    try{
        // Get Filter Data From Query
        let {attributeId} = req.query;
        if(!attributeId){
            return
        }

        // Get All Attribute Values
        const values = await AttributeValue.find({attributeId})
            .sort({createdAt: -1})
            .populate('attributeId', 'name');

        return responseHandler(res, 200, 'Attribute values fetched successfully.', values);
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error);
    }
};


// Update Attribute Value
export const updateAttributeValue = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user;
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.');
        }

        // Get Data From Body
        const {valueId, value, colorCode = '', type} = req.body;

        // Validate
        if(!valueId){
            return responseHandler(res, 400, 'Value ID is required.');
        }
        if(!value?.trim()){
            return responseHandler(res, 400, 'Value is required.');
        }
        if(!['color', 'text'].includes(type)){
            return responseHandler(res, 400, 'Invalid type. Must be "color" or "text".');
        }
        if(type === 'color' && !colorCode?.trim()){
            return responseHandler(res, 400, 'Color code is required for color type.');
        }

        // Find Attribute Value By ID
        const attributeValue = await AttributeValue.findById(valueId);
        if(!attributeValue){
            return responseHandler(res, 404, 'Attribute value not found.');
        }

        // Check duplicate value for the same attribute
        const existingValue = await AttributeValue.findOne({
            _id: { $ne: valueId },
            attributeId: attributeValue.attributeId,
            value: { $regex: `^${value.trim()}$`, $options: 'i' }
        });
        if(existingValue){
            return responseHandler(res, 400, 'This value already exists for the attribute.');
        }

        // Save Data
        attributeValue.value = value;
        attributeValue.colorCode = colorCode;
        attributeValue.type = type;
        await attributeValue.save();

        return responseHandler(res, 200, 'Attribute value updated successfully.', attributeValue);
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error);
    }
};


// Delete Attribute Value
export const deleteAttributeValue = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user;
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.');
        }

        // Get Value ID From Params
        const {valueId} = req.params;
        if(!valueId){
            return responseHandler(res, 400, 'Value ID is required.');
        }

        // Find Attribute Value By ID
        const attributeValue = await AttributeValue.findById(valueId);
        if(!attributeValue){
            return responseHandler(res, 404, 'Attribute value not found.');
        }

        // Check if value is used in any product
        const productCount = await Product.countDocuments({
            attributesValues: {$in: [valueId]}
        });
        if(productCount > 0){
            return responseHandler(res, 400, 'Cannot delete value because it is associated with products.');
        }

        // Delete Attribute Value
        await AttributeValue.findByIdAndDelete(valueId);

        return responseHandler(res, 201, 'Attribute value deleted successfully.');
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error);
    }
};