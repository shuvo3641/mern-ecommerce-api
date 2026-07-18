import mongoose from 'mongoose'


const cartSchema = new mongoose.Schema({

    userId: {type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true},

    products: [{

        product: {type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true},

        variant: {type: mongoose.Schema.Types.ObjectId, ref: 'Variation', default: null},

        quantity: {type: Number, default: 1, min: 1}

    }]

}, {timestamps: true})


const Cart = mongoose.model('Cart', cartSchema)
export default Cart