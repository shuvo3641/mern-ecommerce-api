import mongoose from "mongoose";

const contactSettingSchema = new mongoose.Schema({

    phone: {type: String, default: "", trim: true},

    email: {type: String, default: "", trim: true, lowercase: true},

    address: {type: String, default: "", trim: true},

    facebook: {type: String, default: "", trim: true},

    youtube: {type: String, default: "", trim: true},

    twitter: {type: String, default: "", trim: true},

    instagram: {type: String, default: "", trim: true},

},{timestamps: true});


const ContactSetting = mongoose.model("ContactSetting", contactSettingSchema, "contact_settings");
export default ContactSetting;