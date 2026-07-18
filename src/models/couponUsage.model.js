import mongoose from "mongoose";

const couponUsageSchema = new mongoose.Schema({

    coupon: {type: mongoose.Schema.Types.ObjectId, ref: "Coupon", required: true},

    user: {type: mongoose.Schema.Types.ObjectId, ref: "User", required: true},

    usedCount: {type: Number, default: 0}

}, {timestamps: true});


const CouponUsage = mongoose.model('CouponUsage', couponUsageSchema, 'coupon_usages')
export default CouponUsage;