import mongoose from "mongoose";

const shippingClassSchema = new mongoose.Schema({

    name: {type: String, required: true, trim: true, unique: true},

    description: {type: String, trim: true, default: ""}

  }, {timestamps: true});


const ShippingClass = mongoose.model("ShippingClass", shippingClassSchema, "shipping_classes");
export default ShippingClass;