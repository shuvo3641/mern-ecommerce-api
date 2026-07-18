import mongoose from 'mongoose'

const imageSchema = new mongoose.Schema({

    name: {type: String, required: true},

    url: {type: String, required: true},

    publicId: {type: String, required: true},

    altTag: {type: String, trim: true, default: ""}

  }, {timestamps: true});

const Image = mongoose.model("Image", imageSchema);
export default Image;