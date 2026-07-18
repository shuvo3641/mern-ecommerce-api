import mongoose from "mongoose";

const blogSchema = new mongoose.Schema({

    name: {type: String, required: true, trim: true},

    slug: {type: String, required: true, unique: true, lowercase: true,  trim: true},

    image: {

      url: {type: String, default: ''},

      altTag: {type: String, default: ''}

    },

    description: {type: String, default: ''},

    category: {type: mongoose.Schema.Types.ObjectId, ref: "BlogCategory"},

    status: {type: String, enum: ['drafted', 'published']}

  }, {timestamps: true});

const Blog = mongoose.model('Blog', blogSchema);
export default Blog;