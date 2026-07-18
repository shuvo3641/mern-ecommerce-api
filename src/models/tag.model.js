import mongoose from "mongoose";

const tagSchema = new mongoose.Schema({

    name: {type: String, required: true, trim: true},

    slug: {type: String, required: true, unique: true, lowercase: true, trim: true},

    description: {type: String, default: ''},

    isFeatured: {type: Boolean, default: false},

    isActive: {type: Boolean, default: true}

}, {timestamps: true});

const Tag = mongoose.model('Tag', tagSchema);
export default Tag;