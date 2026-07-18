import mongoose from 'mongoose'


const variationSchema = new mongoose.Schema({

    product: {type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true},

    variant: [{

        attribute: {type: mongoose.Schema.Types.ObjectId, ref: 'Attribute'},

        value: {type: mongoose.Schema.Types.ObjectId, ref: 'AttributeValue'}

    }],

    image: {

        url: {type: String},

        altTag: {type: String}

    },

    regularPrice: {type: Number},

    salePrice: {type: Number},

    saleStartDate: {type: Date},

    saleEndDate: {type: Date},

    stockStatus: {type: String, enum: ['in_stock', 'out_of_stock'], default: 'in_stock'},

    weight: {type: Number},

    length: {type: Number},

    width: {type: Number},

    height: {type: Number},

    shippingClass: {type: mongoose.Schema.Types.ObjectId, ref: 'ShippingClass'}

})

const Variation = mongoose.model('Variation', variationSchema);
export default Variation;