import mongoose from "mongoose";

const heroCarouselSchema = new mongoose.Schema({

    image: {

      url: {type: String, required: true},

      public_id: {type: String, required: true}

    },

    linkType: {type: String, enum: ["Category", "Product", "Brand", "Tag"], required: true},

    linkId: {type: mongoose.Schema.Types.ObjectId, required: true, refPath: "linkType"},

    subtitle: {type: String, trim: true, default: ""},

    title: {type: String, required: true, trim: true},

    discountText: {type: String, trim: true, default: ""},

    buttonText: {type: String, trim: true, default: ""},

    status: {type: String, enum: ["active", "inactive"], default: "active"}

}, {timestamps: true});


const HeroCarousel = mongoose.model("HeroCarousel", heroCarouselSchema, "hero_carousels");
export default HeroCarousel