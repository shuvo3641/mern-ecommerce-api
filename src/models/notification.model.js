import mongoose from "mongoose";



const notificationSchema = new mongoose.Schema({

    // Notification Type
    type: {type: String, enum: ["new_order", "order_cancelled", "new_review", "review_updated", "low_stock", "out_of_stock"], required: true},

    // Related User
    user: {type: mongoose.Schema.Types.ObjectId, ref: "User"},

    // Notification Message
    message: {type: String,required: true,trim: true},

    // Read Status
    status: {type: String, enum: ["unread", "read"], default: "unread"},

    // Related Order
    order: {type: mongoose.Schema.Types.ObjectId, ref: "Order", default: null},

    // Related Review
    review: {type: mongoose.Schema.Types.ObjectId, ref: "Review", default: null},

    // Related Product
    product: {type: mongoose.Schema.Types.ObjectId, ref: "Product", default: null},

}, {timestamps: true});



const Notification = mongoose.model("Notification", notificationSchema);
export default Notification;