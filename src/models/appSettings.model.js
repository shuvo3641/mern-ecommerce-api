import mongoose from "mongoose";

const appSettingsSchema = new mongoose.Schema({

        siteTitle: {type: String},

        tagline: {type: String},

        description: {type: String},

        topBarText: {type: String},

        mainLogo: {

            url: {type: String},

            publicId: {type: String}

        },

        footerLogo: {

            url: {type: String},

            publicId: {type: String}

        },

        favicon: {

            url: {type: String},

            publicId: {type: String}

        },

},{timestamps: true});


const AppSettings = mongoose.model("AppSettings", appSettingsSchema, "app_settings");
export default AppSettings;