import mongoose from "mongoose";

const attributeValueSchema = new mongoose.Schema({

  attributeId: {type: mongoose.Schema.Types.ObjectId, ref: "Attribute", required: true},

  value: {type: String, required: true},

  colorCode: {type: String},

  type: {type: String, enum: ["color", "text"], required: true}

}, {timestamps: true});

const AttributeValue = mongoose.model("AttributeValue", attributeValueSchema, 'attribute_values');
export default AttributeValue; 