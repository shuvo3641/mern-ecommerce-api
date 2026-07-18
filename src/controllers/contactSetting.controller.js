import ContactSetting from "../models/contactSetting.model.js";
import { responseHandler } from "../utils/responseHandler.js";



// GET CONTACT SETTINGS
export const getContactSettings = async (req, res)=>{
    try{
        // Find first (only one document exists)
        let settings = await ContactSetting.findOne();

        // If not exists → create default document
        if(!settings){
            settings = await ContactSetting.create({});
        }

        return responseHandler(res, 200, "Contact settings fetched successfully.", settings);
    }catch(error){
        return responseHandler(res, 500, "Internal server error.", null, error);
    }
};



// UPDATE CONTACT SETTINGS
export const updateContactSettings = async (req, res)=>{
    try{
        // Contact Data From Body
        const {phone, email, address, facebook, youtube, twitter, instagram} = req.body;

        // Find existing settings OR create if missing
        let settings = await ContactSetting.findOne();
        if(!settings){
            settings = new ContactSetting({});
        }

        // Update fields
        settings.phone = phone || "";
        settings.email = email || "";
        settings.address = address || "";
        settings.facebook = facebook || "";
        settings.youtube = youtube || "";
        settings.twitter = twitter || "";
        settings.instagram = instagram || "";

        // Save
        await settings.save();

        return responseHandler(res, 200, "Contact settings updated successfully", settings);
    }catch(error){
        return responseHandler(res, 500, "Internal server error.", null, error);
    }
};