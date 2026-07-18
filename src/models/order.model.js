import mongoose from "mongoose";

const orderSchema = new mongoose.Schema({

    user: {type: mongoose.Schema.Types.ObjectId, ref: "User", required: true},

    orderItems: [{

        product: {type: mongoose.Schema.Types.ObjectId, ref: "Product", required: true},

        variant: {type: mongoose.Schema.Types.ObjectId, ref: "Variation", default: null},

        quantity: {type: Number, required: true},

        price: {type: Number, required: true},

        priceWithQty: {type: Number,required: true}

    }],

    tax: {

        percent: {type: Number},

        amount: {type: Number}

    },

    shipping: {

        method: {type: String},

        cost: {type: Number},

        classes: [{name: String, classCost: Number}],

        totalCost: {type: Number},

        estimateDeliveryDays: {type: String}

    },

    coupon: {

        code: {type: String},

        // discountType: {type: String, enum: ["fixed", "percentage"]},

        discountAmount: {type: Number}

    },

    pricing: {

        subtotal: {type: Number, required: true},

        tax: {type: Number, default: 0},

        shipping: {type: Number, default: 0},
       
        discount: {type: Number, default: 0},

        total: {type: Number, required: true}

    },

    shippingAddress: {

        fullName: {type: String},

        country: {type: String},

        streetAddress: {type: String},

        apartment: {type: String},

        city: {type: String},

        state: {type: String},

        postalCode: {type: String},

        phone: {type: String},

        email: {type: String}

    },

    payment: {

        method: {type: String, enum: ["cod", "paypal", "stripe", "sslcommerz", "razorpay"], default: "cod"},

        status: {type: String, enum: ["pending", "unpaid", "paid", "failed", "cancelled", "refunded"], default: "pending"},

        transactionId: {type: String}

    },

    orderNote: {type: String},

    orderStatus: {type: String, enum: ["pending", "processing", "shipped", "delivered", "cancelled"], default: "pending"}

}, {timestamps: true});


const Order = mongoose.model("Order", orderSchema);
export default Order;