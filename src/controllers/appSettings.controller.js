import cloudinary from "../config/cloudinary.js";
import AppSettings from "../models/appSettings.model.js";
import { responseHandler } from "../utils/responseHandler.js";
import formidable from 'formidable'


// GET SETTINGS
export const getAppSettings = async (req, res)=>{
    try{
        // Get App Settings
        let settings = await AppSettings.findOne();

        // if not exists
        if(!settings){
            settings = await AppSettings.create({});
        }

        return responseHandler(res, 200, 'App settings data fetched successfully.', settings)
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
};



// UPDATE SETTINGS
export const updateAppSettings = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user;
        if(!["superadmin", "admin"].includes(currentUser.role)){
            return responseHandler(res, 401, "Access denied.");
        }

        // Parse form-data
        const form = formidable({});
        let fields, files;
        try{
            [fields, files] = await form.parse(req);
        }catch(err){
            return responseHandler(res, 500, "Form parse failed", null, err);
        }

        // Extract fields
        const siteTitle = fields?.siteTitle?.[0] || "";
        const tagline = fields?.tagline?.[0] || "";
        const description = fields?.description?.[0] || "";
        const topBarText = fields?.topBarText?.[0] || "";

        // Find existing settings
        let settings = await AppSettings.findOne();
        if(!settings){
            settings = new AppSettings({});
        }

        settings.siteTitle = siteTitle;
        settings.tagline = tagline;
        settings.description = description;
        settings.topBarText = topBarText;

        // Helper upload function
        const uploadImage = async (filePath)=>{
            if (!filePath) return null;

            const result = await cloudinary.uploader.upload(filePath, {
                folder: "app_settings",
            });

            return {
                url: result.secure_url,
                publicId: result.public_id,
            };
        };

        // MAIN LOGO
        const mainLogoFile = files?.mainLogo?.[0]?.filepath;
        if(mainLogoFile){
            // delete old
            if(settings.mainLogo?.publicId){
                await cloudinary.uploader.destroy(settings.mainLogo.publicId);
            }

            settings.mainLogo = await uploadImage(mainLogoFile);
        }

        // FOOTER LOGO
        const footerLogoFile = files?.footerLogo?.[0]?.filepath;
        if(footerLogoFile){
            if(settings.footerLogo?.publicId){
                await cloudinary.uploader.destroy(settings.footerLogo.publicId);
            }

            settings.footerLogo = await uploadImage(footerLogoFile);
        }

        // FAVICON
        const faviconFile = files?.favicon?.[0]?.filepath;
        if(faviconFile){
            if(settings.favicon?.publicId){
                await cloudinary.uploader.destroy(settings.favicon.publicId);
            }

            settings.favicon = await uploadImage(faviconFile);
        }

        // Save Data
        await settings.save();

        return responseHandler(res, 200, "App settings updated successfully.");
    }catch(error){
        return responseHandler(res, 500, "Internal server error", null, error);
    }
};