import mongoose from 'mongoose';

const reviewSchema = new mongoose.Schema({

    product: {type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true},

    user: {type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true},

    // order: {type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true},

    rating: {type: Number, min: 1, max: 5, required: true},

    review: {type: String, default: ''},

    status: {type: String, enum: ['approved', 'pending'], default: 'pending'}

}, {timestamps: true});

const Review = mongoose.model('Review', reviewSchema);
export default Review;