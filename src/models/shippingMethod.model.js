import mongoose from 'mongoose'

const shippingMethodSchema = new mongoose.Schema({

    isEnabled: {type: Boolean, default: true},

    name: {type: String, required: true, trim: true},

    deliveryTime: {type: String, enum: ['1-3 days', '3-5 days', '5-7 days', '7-10 days', '10-15 days', '15-20 days', '20-30 days', '1-3 months', '3-5 months'], default: '1-3 days'},

    shippingLocation: [{

        country: {type: mongoose.Schema.Types.ObjectId, ref: 'Country', required: true},

        // country: {type: String, default: ''},

        // states: [{type: String, default: []}],

        cities: [{type: String, default: []}]

    }],

    shippingType: {type: String, enum: ['free_shipping', 'flat_rate'], default: 'flat_rate'},


    // Free Shipping
    freeShipping: {

        condition: {type: String, enum: ['no_condition', 'minimum_order_amount'], default: 'no_condition'},

        minimumOrderAmount: {type: Number, default: 0},

    },


    // Flat Rate
    flatRate: {

        cost: {type: Number, default: 0},

        shippingClassCosts: [{

            shippingClass: {type: mongoose.Schema.Types.ObjectId, ref: 'ShippingClass', default: null},

            classCost: {type: Number, default: 0}

        }],

        calculationType: {type: String, enum: ['per_order', 'per_class'], default: 'per_order'}

    },

}, {timestamps: true})

const ShippingMethod = mongoose.model('ShippingMethod', shippingMethodSchema, 'shipping_methods')
export default ShippingMethod;

