import Product from "../models/product.model.js";
import ShippingClass from "../models/shippingClass.model.js";
import ShippingMethod from "../models/shippingMethod.model.js";
import { responseHandler } from "../utils/responseHandler.js";


// Get All Shipping Classes
export const getAllShippingClasses = async (req, res)=>{
  try{
    // Get Current User From Middleware
    const currentUser = req.user
    if(!['superadmin', 'admin', 'moderator'].includes(currentUser.role)){
        return responseHandler(res, 401, 'Access denied. You don’t have permission.')
    }
    
    // Find Classes
    const classes = await ShippingClass.find().sort({createdAt: -1});

    // Classes With Product
    const classesWithProduct = await Promise.all(
        classes.map(async (item)=>{
            const productCount = await Product.countDocuments({shippingClass: item._id})
            return {
                ...item.toObject(),
                productCount
            }
        })
    )

    return responseHandler(res, 200, 'Shipping classes fetched successfully.', classesWithProduct)
  }catch(error){
    return responseHandler(res, 500, 'Internal server error.', null, error)
  }
};


// Add New Shipping Class
export const addShippingClass = async (req, res)=>{
  try{
    // Get Current User From Middleware
    const currentUser = req.user
    if(!['superadmin', 'admin'].includes(currentUser.role)){
        return responseHandler(res, 401, 'Access denied. You don’t have permission.')
    }

    // Get Class Data From Body
    const {name, description} = req.body;

    // Validate
    if(!name){
      return responseHandler(res, 400, 'Name is required.');
    }
    if(description?.trim() && description.trim().length > 200){
        return responseHandler(res, 400, 'Description cannot exceed 200 characters.')
    }

    // Check if name already exists
    const existingClass = await ShippingClass.findOne({
        name: {$regex: `^${name}$`, $options: 'i'}
    });
    if(existingClass){
      return responseHandler(res, 400, 'Shipping class already exists.');
    }

    // Create Class
    const newClass = new ShippingClass({name, description});
    await newClass.save();

    return responseHandler(res, 201, 'Shipping class created successfully.')
  }catch(error){
    return responseHandler(res, 500, 'Internal server error.', null, error)
  }
};


// Update Shipping Class by ID
export const updateShippingClass = async (req, res)=>{
  try{
    // Get Current User From Middleware
    const currentUser = req.user
    if(!['superadmin', 'admin'].includes(currentUser.role)){
        return responseHandler(res, 401, 'Access denied. You don’t have permission.')
    }

    // Get Class Data From Body
    const {id, name, description} = req.body;

    // Validate
    if(!id){
        return responseHandler(res, 400, 'Class ID is required.')
    }
    if(!name){
      return responseHandler(res, 400, 'Name is required.');
    }
    if(description?.trim() && description.trim().length > 200){
        return responseHandler(res, 400, 'Description cannot exceed 200 characters.')
    }

    // Existing Class
    const existingClass = await ShippingClass.findOne({
        _id: {$ne: id},
        name: {$regex: `^${name}$`, $options: 'i'}
    })
    if(existingClass){
        return responseHandler(res, 400, 'Shipping class already exists.');
    }

    // Update Class
    const updatedClass = await ShippingClass.findByIdAndUpdate(
      id,
      {name, description},
      {new: true, runValidators: true}
    );
    if(!updatedClass){
      return responseHandler(res, 404, 'Shipping class not found');
    }

    return responseHandler(res, 200, 'Shipping class updated successfully.')
  }catch(error){
    return responseHandler(res, 500, 'Internal server error.', null, error)
  }
};


// Delete Shipping Class by ID
export const deleteShippingClass = async (req, res)=>{
  try{
    // Get Current User From Middleware
    const currentUser = req.user
    if(!['superadmin', 'admin'].includes(currentUser.role)){
        return responseHandler(res, 401, 'Access denied. You don’t have permission.')
    }

    // Get Class ID From Params
    const {id} = req.params;

    // Find Class By ID
    const shippingClass = await ShippingClass.findById(id)
    if(!shippingClass){
        return responseHandler(res, 404, 'Shipping class not found.')
    }

    // Exist Product
    const productCount = await Product.countDocuments({shippingClass: id});
    if(productCount > 0){
        return responseHandler(res, 400, 'Cannot delete. Some products are using this shipping class.')
    }

    // Exist Shipping Method
    const methodUsingClass = await ShippingMethod.findOne({'flatRate.shippingClassCosts.shippingClass': id})
    if(methodUsingClass){
      return responseHandler(res, 400, 'Cannot delete. Some shipping methods are using this class.')
    }

    // Delete Class
    await ShippingClass.findByIdAndDelete(id);

    return responseHandler(res, 200, 'Shipping class deleted successfully.')
  }catch(error){
    return responseHandler(res, 500, 'Internal server error.', null, error)
  }
};