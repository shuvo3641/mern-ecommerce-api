import cloudinary from "../config/cloudinary.js"
import Image from "../models/image.model.js"
import { responseHandler } from "../utils/responseHandler.js"
import formidable from 'formidable'


// Upload Images
export const uploadImages = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Get Images From From
        const form = formidable()
        let fields = null
        let files = null
        try{
            [fields, files] = await form.parse(req)
        }catch(err){
            return responseHandler(res, 400, 'Failed to parse form data.', null, err)
        }

        // Validate
        if(!files.images || files.images.length === 0){
            return responseHandler(res, 400, "No images uploaded.")
        }
        for(let i=0; i<files.images.length; i++){
            if(!files.images[i].mimetype.startsWith('image')){
                return responseHandler(res, 400, 'Invalid file type. Only images are allowed.')
            }
        }
        
        // Process Images
        for(const item of files.images){
            // Uploaded
            let uploaded = null

            // Upload Image To Cloudinary
            try{
                uploaded = await cloudinary.uploader.upload(item.filepath)
            }catch(err){
                return responseHandler(res, 400, 'Failed to upload image.', null, err)
            }

            // Save To DB
            if(uploaded){
                const imageDoc = new Image({
                    name: item.originalFilename,
                    altTag: item.originalFilename,
                    url: uploaded.secure_url,
                    publicId: uploaded.public_id
                })
                await imageDoc.save()
            }
        }

        return responseHandler(res, 201, 'Images uploaded successfully.')
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}



// Get Images
export const getImages = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Filter Data From Query
        let {search='', page=1, limit=20} = req.query

        // Validate
        if(isNaN(Number(page))){
            return responseHandler(res, 400, '')
        }
        if(isNaN(Number(limit))){
            return responseHandler(res, 400, '')
        }

        // Filter
        const filter = {}
        if(search?.trim()){
            filter.name = {$regex: search.trim(), $options: 'i'}
        }

        // Get Images
        const images = await Image.find(filter)
        .sort({createdAt: -1})
        .limit(Number(limit))
        .skip((Number(page)-1) * Number(limit))

        // Total Images
        const totalImages = await Image.countDocuments(filter)

        return responseHandler(res, 200, '', {
            images,
            totalImages
        })
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}



// Update Image
export const updateImage = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Get Image Data From Body
        const {id, name, altTag} = req.body
        
        // Validate
        if(!id){
            return responseHandler(res, 400, 'Image ID is required.');
        }
        if(!name?.trim()){
            return responseHandler(res, 400, 'Image name is required.')
        }
        if(!altTag?.trim()){
            return responseHandler(res, 400, 'Image alt tag is required.')
        }

        // Find Image By ID
        const image = await Image.findById(id);
        if(!image){
            return responseHandler(res, 404, 'Image not found.');
        }
        
        // Update Image
        image.name = name?.trim();
        image.altTag = altTag?.trim();
        await image.save()

        return responseHandler(res, 200, 'Image updated successfully.')
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}



// Delete Image
export const deleteImage = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Get Image Id From Params
        const {id} = req.params
        if(!id){
            return responseHandler(res, 400, 'Image ID is required.')
        }

        // Find Image By ID
        const image = await Image.findById(id)
        if(!image){
            return responseHandler(res, 404, 'Image file not found.')
        }

        // Delete Image From Cloudinary
        try{
            await cloudinary.uploader.destroy(image?.publicId)
        }catch(err){
            console.error('Failed to delete image.', err)
        }

        // Delete Image Data From DB
        await Image.findByIdAndDelete(id)

        return responseHandler(res, 200, 'Image deleted successfully.')
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}