import mongoose from 'mongoose'

const userAuthDataSchema = new mongoose.Schema({

    user: {type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true},

    otp: {type: String},

    otpExpires: {type: Date}

}, {timestamps: true})

const UserAuthData = mongoose.model('UserAuthData', userAuthDataSchema, 'user_auth_data');
export default UserAuthData;