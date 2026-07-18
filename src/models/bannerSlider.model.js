import mongoose from "mongoose";

const bannerSliderSchema = new mongoose.Schema({

    image: {

      url: {type: String, required: true},

      public_id: {type: String, required: true},

    },

    linkType: {type: String, enum: ["Category", "Product", "Brand", "Tag"], required: true},

    linkId: {type: mongoose.Schema.Types.ObjectId, required: true, refPath: "linkType"},

    status: {type: String, enum: ["active", "inactive"], default: "active"}

}, {timestamps: true});


const BannerSlider = mongoose.model("BannerSlider", bannerSliderSchema,"banner_sliders");
export default BannerSlider;