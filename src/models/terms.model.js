import mongoose from "mongoose";

const termsSchema = new mongoose.Schema({

    content: {type: String, default: ""},

}, {timestamps: true,});

const Terms = mongoose.model("Terms", termsSchema);
export default Terms;