// models/Coupon.js
import mongoose from "mongoose";


const couponSchema = new mongoose.Schema({

    code: {type: String, required: true, unique: true, uppercase: true},

    discountType: {type: String, enum: ["fixed", "percentage"], default: "fixed"},

    amount: {type: Number, required: true},

    maxDiscount: {type: Number},

    startDate: {type: Date, default: null},

    expiryDate: {type: Date, default: null},

    minimumSpend: {type: Number, default: 0},

    maximumSpend: {type: Number},

    usesLimitPerUser: {type: Number, default: 1},

    totalUsesLimit: {type: Number, default: 0},

    products: [{type: mongoose.Schema.Types.ObjectId, ref: "Product"}],

    categories: [{type: mongoose.Schema.Types.ObjectId, ref: "Category"}],

    tags: [{type: mongoose.Schema.Types.ObjectId, ref: "Tag"}],

    brands: [{type: mongoose.Schema.Types.ObjectId, ref: "Brand"}],

    description: {type: String},

    status: {type: String, enum: ["active", "inactive"], default: "active"},

}, {timestamps: true});


const Coupon = mongoose.model("Coupon", couponSchema);
export default Coupon;