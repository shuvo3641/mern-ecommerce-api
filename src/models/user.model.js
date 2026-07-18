import mongoose from 'mongoose'

const userSchema = new mongoose.Schema({

    name: {type: String, required: true, maxlength: 90},

    email: {type: String, required: true, unique: true},

    password: {type: String, minlength: 8, select: false},

    provider: {type: String, enum: ['email', 'google'], default: 'email'},

    role: {type: String, enum: ['superadmin', 'admin', 'customer'], default: 'customer'},

    profileImage: {

        url: {type: String, default: ''},

        publicId: {type: String, default: ''}

    },

    isVerified: {type: Boolean, default: false}

}, {timestamps: true})

const User = mongoose.model('User', userSchema);
export default User;