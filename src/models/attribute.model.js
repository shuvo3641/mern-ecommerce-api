import mongoose from "mongoose";

const attributeSchema = new mongoose.Schema({

    name: {type: String, required: true, trim: true},

    description: {type: String, default: ''},

    isActive: {type: Boolean, default: true}

}, {timestamps: true});

const Attribute = mongoose.model('Attribute', attributeSchema);
export default Attribute;