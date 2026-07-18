import mongoose from 'mongoose'

const brandSchema = new mongoose.Schema({

    image: {

        url: {type: String},

        publicId: {type: String}

    },

    name: {type: String, required: true},

    slug: {type: String, required: true, unique: true},

    description: {type: String},

    isActive: {type: Boolean, default: true},

    isFeatured: {type: Boolean, default: false}

}, {timestamps: true})

const Brand = mongoose.model('Brand', brandSchema)
export default Brand