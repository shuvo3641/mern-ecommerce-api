import User from "../models/user.model.js"
import { responseHandler } from "../utils/responseHandler.js"
import bcrypt from "bcryptjs"
import path from 'path'
import fs from 'fs'
import { sendMail, sendOtpMail } from "../config/nodemailer.js"
import jwt from 'jsonwebtoken'
import UserAuthData from "../models/userAuthData.model.js"
import formidable from "formidable"
import cloudinary from "../config/cloudinary.js"
import Order from "../models/order.model.js"
import { paymentRefund } from "../services/paymentRefund.service.js"
import StoreSettings from "../models/storeSetting.model.js"
import { generateProductsHTML } from "../utils/generateProductsHTML.js"
import Product from "../models/product.model.js"


// Register User
export const registerUser = async (req, res)=>{
    try{
        // Get User Data From Body
        let {name, email, password, confirmPassword} = req.body
        email = email?.toLowerCase()

        // Validate
        if(!name || name.trim() === ""){
            return responseHandler(res, 400, "Please enter your name.");
        }
        if(name.length > 90){
            return responseHandler(res, 400, "Name cannot exceed 90 characters.");
        }
        if(!email || email.trim() === ""){
            return responseHandler(res, 400, "Please enter your email address.");
        }
        const emailRegex = /^\S+@\S+\.\S+$/;
        if(!emailRegex.test(email)){
            return responseHandler(res, 400, "Please enter a valid email address.");
        }
        if(!password){
            return responseHandler(res, 400, "Please enter a password.");
        }
        if(password.length < 8){
            return responseHandler(res, 400, "Password must be at least 8 characters long.");
        }
        const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
        if(!passwordRegex.test(password)){
            return responseHandler(res, 400, "Password must contain at least 1 uppercase, 1 lowercase, 1 number, and 1 special character."
            );
        }
        if(!confirmPassword){
            return responseHandler(res, 400, "Please confirm your password.");
        }
        if(password !== confirmPassword){
            return responseHandler(res, 400, "Confirm password does not match password.");
        }

        // Existing User
        const existingUser = await User.findOne({email})
        if(existingUser){
            return responseHandler(res, 400, 'User already registered.')
        }

        // Generate Verify Token & Set To Cookie
        const verifyToken = jwt.sign({email, type: 'register'}, process.env.VERIFY_TOKEN_SECRET, {expiresIn: '30m'})
        res.cookie('verify_token', verifyToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
            maxAge: 30 * 60 * 1000
        })

        // Generate OTP
        const otp = String(Math.floor(100000 + Math.random() * 900000))
        const hashedOtp = await bcrypt.hash(otp, 10)

        // Save User Data To DB
        const hashedPassword = await bcrypt.hash(password, 10)
        const newUser = await User.create({
            name,
            email,
            password: hashedPassword
        })

        // Save User Auth Data To DB
        const userAuthData = await UserAuthData.findOne({user: newUser._id})
        if(userAuthData){
            userAuthData.otp = hashedOtp,
            userAuthData.otpExpires = new Date(Date.now() + 5 * 60 * 1000)
            await userAuthData.save()
        }else{
            await UserAuthData.create({
                user: newUser._id,
                otp: hashedOtp,
                otpExpires: new Date(Date.now() + 5 * 60 * 1000)
            })
        }

        // Ready OTP Email Template
        const websiteName = process.env.WEBSITE_NAME
        const subject = `Your ${websiteName} OTP Code – Valid for 5 Minutes`
        const text = `
            Hello,

            Use the following OTP to complete your verification on ${websiteName}:

            ${otp}

            This OTP is valid for 5 minutes.

            If you did not request this OTP, please ignore this email.

            Thank you,
            ${websiteName} Team`
        let html = path.join(process.cwd(), 'templates', 'otpEmail.html')
        html = fs.readFileSync(html, 'utf8')
        html = html.replace(/{{WEBSITE_NAME}}/g, websiteName)
        html = html.replace('{{OTP}}', otp)

        // Send OTP Email
        await sendOtpMail(email, subject, text, html)

        return responseHandler(res, 200, "OTP sent successfully. Please check your email.");
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}


// Login User
export const loginUserByEmail = async (req, res)=>{
    try{
        // Get Data From Body
        let {email, password, remember=false} = req.body
        email = email?.toLowerCase()

        // Validate
        if(!email || email.trim() === ""){
            return responseHandler(res, 400, "Please enter your email address.");
        }
        const emailRegex = /^\S+@\S+\.\S+$/;
        if(!emailRegex.test(email)){
            return responseHandler(res, 400, "Please enter a valid email address.");
        }
        if(!password){
            return responseHandler(res, 400, "Please enter a password.");
        }
        if(password.length < 8){
            return responseHandler(res, 400, "Password must be at least 8 characters long.");
        }
        if(typeof remember !== "boolean"){
            return responseHandler(res, 400, "Remember Me value is invalid.");
        }

        // Find User
        const existingUser = await User.findOne({email}).select('+password')
        if(!existingUser){
            return responseHandler(res, 401, 'Email or password is incorrect.')
        }

        // Check Provider
        if(existingUser && existingUser.provider === 'google'){
            return responseHandler(res, 400, 'This account was created using Google. Please login with Google.')
        }

        // Match Password
        const isMatchedPassword = await bcrypt.compare(password, existingUser.password)
        if(!isMatchedPassword){
            return responseHandler(res, 401, 'Email or password is incorrect.')
        }

        // Generate Verify Token & Set To Cookie
        const verifyToken = jwt.sign({email, type: 'login', remember}, process.env.VERIFY_TOKEN_SECRET, {expiresIn: '30m'})
        res.cookie('verify_token', verifyToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
            maxAge: 30 * 60 * 1000
        })

        // Generate OTP
        const otp = String(Math.floor(100000 + Math.random() * 900000))
        const hashedOtp = await bcrypt.hash(otp, 10)

        // Save User Auth Data To DB
        const userAuthData = await UserAuthData.findOne({user: existingUser._id})
        if(userAuthData){
            userAuthData.otp = hashedOtp,
            userAuthData.otpExpires = new Date(Date.now() + 5 * 60 * 1000)
            await userAuthData.save()
        }else{
            await UserAuthData.create({
                user: existingUser._id,
                otp: hashedOtp,
                otpExpires: new Date(Date.now() + 5 * 60 * 1000)
            })
        }

        // Ready OTP Email Template
        const websiteName = process.env.WEBSITE_NAME
        const subject = `Your ${websiteName} OTP Code – Valid for 5 Minutes`
        const text = `
            Hello,

            Use the following OTP to complete your verification on ${websiteName}:

            ${otp}

            This OTP is valid for 5 minutes.

            If you did not request this OTP, please ignore this email.

            Thank you,
            ${websiteName} Team`
        let html = path.join(process.cwd(), 'templates', 'otpEmail.html')
        html = fs.readFileSync(html, 'utf8')
        html = html.replace(/{{WEBSITE_NAME}}/g, websiteName)
        html = html.replace('{{OTP}}', otp)

        // Send OTP Email
        await sendOtpMail(email, subject, text, html)

        return responseHandler(res, 200, "OTP sent successfully. Please check your email.");
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}


// Forgot Password
export const forgotPassword = async (req, res)=>{
    try{
        // Get Data From Body
        let {email} = req.body
        email = email?.toLowerCase()

        // Validate
        if(!email || email.trim() === ""){
            return responseHandler(res, 400, "Please enter your email address.");
        }
        const emailRegex = /^\S+@\S+\.\S+$/;
        if(!emailRegex.test(email)){
            return responseHandler(res, 400, "Please enter a valid email address.");
        }

        // Existing User
        const existingUser = await User.findOne({email})
        if(!existingUser){
            return responseHandler(res, 401, 'Invalid or incorrect email address')
        }

        // Check Provider
        if(existingUser && existingUser.provider === 'google'){
            return responseHandler(res, 400, 'This account was created using Google. Please login with Google.')
        }

        // Generate Verify Token & Set To Cookie
        const verifyToken = jwt.sign({email, type: 'forgot_password'}, process.env.VERIFY_TOKEN_SECRET, {expiresIn: '30m'})
        res.cookie('verify_token', verifyToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
            maxAge: 30 * 60 * 1000
        })

        // Generate OTP
        const otp = String(Math.floor(100000 + Math.random() * 900000))
        const hashedOtp = await bcrypt.hash(otp, 10)

        // Save User Auth Data To DB
        const userAuthData = await UserAuthData.findOne({user: existingUser._id})
        if(userAuthData){
            userAuthData.otp = hashedOtp,
            userAuthData.otpExpires = new Date(Date.now() + 5 * 60 * 1000)
            await userAuthData.save()
        }else{
            await UserAuthData.create({
                user: existingUser._id,
                otp: hashedOtp,
                otpExpires: new Date(Date.now() + 5 * 60 * 1000)
            })
        }

        // Ready OTP Email Template
        const websiteName = process.env.WEBSITE_NAME
        const subject = `Your ${websiteName} OTP Code – Valid for 5 Minutes`
        const text = `
            Hello,

            Use the following OTP to complete your verification on ${websiteName}:

            ${otp}

            This OTP is valid for 5 minutes.

            If you did not request this OTP, please ignore this email.

            Thank you,
            ${websiteName} Team`
        let html = path.join(process.cwd(), 'templates', 'otpEmail.html')
        html = fs.readFileSync(html, 'utf8')
        html = html.replace(/{{WEBSITE_NAME}}/g, websiteName)
        html = html.replace('{{OTP}}', otp)

        // Send OTP Email
        await sendOtpMail(email, subject, text, html)

        return responseHandler(res, 200, "OTP sent. Check your email.");
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}


// Verify OTP
export const verifyOtp = async (req, res)=>{
    try{
        // Get Data From Body
        let {otp} = req.body
        otp = otp?.toString()
        let email = null
        let type = null

        // Get Token
        const token = req.cookies.verify_token || null
        if(!token){
            return responseHandler(res, 403, 'Verification token missing or expired.')
        }
        let decoded = null
        try{
            decoded = jwt.verify(token, process.env.VERIFY_TOKEN_SECRET)
            email = decoded?.email?.toLowerCase()
            type = decoded.type
        }catch(err){
            return responseHandler(res, 403, 'Invalid or expired token.', null, err)
        }

        // Validate
        if(!otp?.trim()){
            return responseHandler(res, 400, "Please enter the OTP.")
        }
        if(otp?.trim()?.length !== 6 ){
            return responseHandler(res, 400, "OTP must be 6 digits.")
        }
        if(!/^\d+$/.test(otp)){
            return responseHandler(res, 400, "OTP must contain only numbers.")
        }
        if(!email){
            return responseHandler(res, 400, "Email not found.")
        }
        if(!type){
            return responseHandler(res, 400, 'Invalid request type.')
        }
        if(type && !['forgot_password', 'login', 'register'].includes(type)){
            return responseHandler(res, 400, 'Invalid request type.')
        }

        // Check User Exist On DB
        const existingUser = await User.findOne({email})
        if(!existingUser){
            return responseHandler(res, 404, 'User not found.')
        }
        
        // Check Provider
        if(existingUser && existingUser.provider === 'google'){
            return responseHandler(res, 400, 'This account was created using Google. Please login with Google.')
        }

        // Get User Auth Data
        const userAuthData = await UserAuthData.findOne({user: existingUser._id})
        if(!userAuthData){
            return responseHandler(res, 400, 'OTP not found or expired.')
        }
        
        // OTP Expiry Check
        const now = new Date()
        if(now >= userAuthData.otpExpires){
            return responseHandler(res, 400, 'OTP has expired. Please request a new one.')
        }

        // Check OTP Is Valid
        const isValidOtp = await bcrypt.compare(otp, userAuthData.otp)
        if(!isValidOtp){
            return responseHandler(res, 400, 'Invalid OTP. Please try again.')
        }

        // Register
        if(type === 'register'){
            // Update Verified
            existingUser.isVerified = true
            await existingUser.save()

            // Clear Verify Token
            res.clearCookie('verify_token', {
                httpOnly: true,
                secure: process.env.NODE_ENV === 'production',
                sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
            })

            // Reset User Auth Data
            await UserAuthData.deleteOne({user: existingUser._id})

            return responseHandler(res, 201, 'Registration successful. You can now login.', {
                user: existingUser,
                type: 'register'
            })
        }

        // Login
        if(type === 'login'){
            // Generate Refresh Token & Save To Cookie
            const refreshToken = jwt.sign({_id: existingUser._id.toString()}, process.env.REFRESH_TOKEN_SECRET, {expiresIn: '30d'})
            res.cookie('JWT_REFRESH_TOKEN', refreshToken, {
                httpOnly: true,
                secure: process.env.NODE_ENV === 'production',
                sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
                maxAge: decoded?.remember ?  30 * 24 * 60 * 60 * 1000 : undefined
            })

            // Generate Access Token & Save To Cookie
            const accessToken = jwt.sign({_id: existingUser._id.toString(), role: existingUser.role}, process.env.ACCESS_TOKEN_SECRET, {expiresIn: '30m'})
            res.cookie('JWT_ACCESS_TOKEN', accessToken, {
                httpOnly: true,
                secure: process.env.NODE_ENV === 'production',
                sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
                maxAge: decoded?.remember ? 30 * 60 * 1000 : undefined
            })

            // Clear Verify Token
            res.clearCookie('verify_token', {
                httpOnly: true,
                secure: process.env.NODE_ENV === 'production',
                sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
            })

            // Reset User Auth Data
            await UserAuthData.deleteOne({user: existingUser._id})

            return responseHandler(res, 200, 'Login successful.', {
                user: existingUser,
                type: 'login'
            })
        }

        // Forgot Password
        if(type === 'forgot_password'){
            // Generate Reset Password Token And Set
            const resetPasswordToken = jwt.sign({email: existingUser.email}, process.env.RESET_PASSWORD_TOKEN, {expiresIn: '30m'})
            res.cookie('reset_password_token', resetPasswordToken, {
                httpOnly: true,
                secure: process.env.NODE_ENV === 'production',
                sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
                maxAge: 30 * 60 * 1000
            })

            // Clear Verify Token
            res.clearCookie('verify_token', {
                httpOnly: true,
                secure: process.env.NODE_ENV === 'production',
                sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
            })

            // Reset User Auth Data
            await UserAuthData.deleteOne({user: existingUser._id})

            return responseHandler(res, 200, 'OTP verified. You can now reset your password.', {
                user: existingUser,
                type: 'forgot_password'
            })
        }
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}


// Update Password
export const resetPassword = async (req, res)=>{
    try{
        // Get Passwords From Body
        let {newPassword, confirmNewPassword} = req.body
        let email = null

        // Get Token From Cookie
        const token = req.cookies.reset_password_token || null
        if(!token){
            return responseHandler(res, 403, 'Reset token missing or expired.')
        }

        // Decode Token
        let decode = null
        try{
            decode = jwt.verify(token, process.env.RESET_PASSWORD_TOKEN)
            email = decode?.email?.toLowerCase()
        }catch(err){
            return responseHandler(res, 403, 'Invalid or expired reset token.', null, err)
        }

        // Validate
        if(!email || email.trim() === ""){
            return responseHandler(res, 400, "Email is required.");
        }
        if(!newPassword){
            return responseHandler(res, 400, "Password is required.");
        }
        if(newPassword.length < 8){
            return responseHandler(res, 400, "Password must be at least 8 characters.");
        }
        const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/;
        if(!passwordRegex.test(newPassword)){
            return responseHandler(res, 400, "Password must include uppercase, lowercase, number, and special character.");
        }
        if(!confirmNewPassword){
            return responseHandler(res, 400, "Please confirm your password.");
        }
        if(newPassword !== confirmNewPassword){
            return responseHandler(res, 400, "Passwords do not match.");
        }

        // Find User From DB
        const user = await User.findOne({email}).select('+password')
        if(!user){
            return responseHandler(res, 404, "User not found. Please register.");
        }

        // Compare New And Old Password
        const isSame = await bcrypt.compare(newPassword, user.password);
        if(isSame){
            return responseHandler(res, 400, 'New password cannot be same as old password.');
        }

        // Check Provider
        if(user && user.provider === 'google'){
            return responseHandler(res, 400, 'This account was created using Google. Please login with Google.')
        }

        // Hashed Password
        const hashedPassword = await bcrypt.hash(newPassword, 10)

        // Update Password
        user.password = hashedPassword
        await user.save()

        // Remove Token From Cookie
        res.clearCookie('reset_password_token', {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
        })

        return responseHandler(res, 200, 'Your password has been reset successfully. You can now login.')
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}


// Resend OTP
export const resendOtp = async (req, res)=>{
    try{
        // Get Token From Cookie
        const token = req.cookies.verify_token || null
        if(!token){
            return responseHandler(res, 403, 'Verification token missing or expired.')
        }

        // Decode Token
        let decoded = null
        try{
            decoded = jwt.verify(token, process.env.VERIFY_TOKEN_SECRET)
        }catch(err){
            return responseHandler(res, 403, 'Invalid or expired token.', null, err)
        }

        // Validate
        if(!decoded?.email?.trim()){
            return responseHandler(res, 400, 'Email is required.')
        }
        
        // Find User From DB
        const email = decoded.email?.toLowerCase()
        const user = await User.findOne({email})
        if(!user){
            return responseHandler(res, 404, 'User not found.')
        }

        // User Provider Check
        if(user && user.provider === 'google'){
            return responseHandler(res, 400, 'This account was created using Google. Please login with Google.')
        }

        // Get User Auth Data
        const userAuthData = await UserAuthData.findOne({user: user._id})
        if(!userAuthData || !userAuthData.otp || !userAuthData.otpExpires){
            return responseHandler(res, 400, 'OTP not found or expired.')
        }

        // OTP Expiry Check
        const now = new Date()
        if(userAuthData.otpExpires > now){
            return responseHandler(res, 400, 'OTP already sent. Please wait until it expires.')
        }

        // Generate New OTP
        const otp = String(Math.floor(100000 + Math.random() * 900000))
        const hashedOtp = await bcrypt.hash(otp, 10)

        // Save New OTP To DB
        userAuthData.otp = hashedOtp
        userAuthData.otpExpires = new Date(Date.now() + 5 * 60 * 1000)
        await userAuthData.save()

        // Ready OTP Email Template
        const websiteName = process.env.WEBSITE_NAME
        const subject = `Your ${websiteName} OTP Code – Valid for 5 Minutes`
        const text = `
            Hello,

            Use the following OTP to complete your verification on ${websiteName}:

            ${otp}

            This OTP is valid for 5 minutes.

            If you did not request this OTP, please ignore this email.

            Thank you,
            ${websiteName} Team`
        let html = path.join(process.cwd(), 'templates', 'otpEmail.html')
        html = fs.readFileSync(html, 'utf8')
        html = html.replace(/{{WEBSITE_NAME}}/g, websiteName)
        html = html.replace('{{OTP}}', otp)

        // Send OTP Email
        await sendOtpMail(email, subject, text, html)

        return responseHandler(res, 200, "OTP sent successfully. Please check your email.");
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}


// Login By Google
export const loginByGoogle = async (req, res)=>{
    try{
        // Get Access Token From Body
        const {access_token} = req.body
        if(!access_token){
            return responseHandler(res, 400, 'Access token is required.')
        }

        // Get User Info From Google
        const response = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', {
            headers: {Authorization: `Bearer ${access_token}`}
        })
        if(!response?.ok){
            return responseHandler(res, 400, 'Failed to fetch user info from Google.')
        }

        // User Email Data
        const {email, name} = await response.json()

        // Find Existing User
        let user = await User.findOne({email})
        if(user && user.provider === 'email'){
            return responseHandler(res, 400, 'Email already registered with email/password login.')
        }

        // Verify True
        if(user && user.isVerified === false){
            user.isVerified = true
            await user.save()
        }

        // Create New User
        if(!user){
            user = await User.create({
                name,
                email,
                provider: 'google',
                isVerified: true
            })
        }

        // Generate Refresh Token & Set To Cookies
        const refreshToken = jwt.sign({_id: user._id.toString()}, process.env.REFRESH_TOKEN_SECRET, {expiresIn: '30d'})
        res.cookie('JWT_REFRESH_TOKEN', refreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
            maxAge: 30 * 24 * 60 * 60 * 1000
        })

        // Access Token
        const accessToken = jwt.sign({_id: user._id.toString(), role: user.role}, process.env.ACCESS_TOKEN_SECRET, {expiresIn: '30m'})
        res.cookie('JWT_ACCESS_TOKEN', accessToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
            maxAge: 30 * 60 * 1000
        })

        // User Data
        const userData = {
            _id: user._id.toString(),
            name: user.name,
            email: user.email,
            role: user.role
        }

        return responseHandler(res, 200, 'Login successful.', userData)
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}











// Get Me
export const getMe = async (req, res)=>{
    try{
        // Get User From Middleware
        const user = req.user

        return responseHandler(res, 200, 'User fetched successfully.', user)
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
} 


// Logout User
export const logoutUser = async (req, res)=>{
    try{
        // Remove Access Token
        res.clearCookie('JWT_ACCESS_TOKEN', {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
        })

        // Remove Refresh Token
        res.clearCookie('JWT_REFRESH_TOKEN', {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
        })

        return responseHandler(res, 200, 'Logged out successfully.')
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}


// Update Profile
export const updateProfile = async (req, res)=>{
    try{
        // Current User
        const currentUser = req.user;

        // Parse Form Data
        const form = formidable({});
        let fields;
        let files;
        try{
            [fields, files] = await form.parse(req);
        }catch(err){
            return responseHandler(res, 500, "Form parse failed.", null, err);
        }

        // Extract Data
        const name = fields?.name?.[0] || "";
        const image = files?.image?.[0]?.filepath || null;

        // Validation
        if(!name.trim()){
            return responseHandler(res, 400, "Name is required.");
        }

        // Find User
        const user = await User.findById(currentUser._id);
        if(!user){
            return responseHandler(res, 404, "User not found.");
        }

        // Upload Image
        let uploadedImage;
        if(image){
            // Upload New Image
            try{
                uploadedImage = await cloudinary.uploader.upload(image,{
                    folder: "users"
                });
            }catch(err){
                return responseHandler(res, 500, "Image upload failed.", null, err);
            }

            // Delete Previous Image
            if(user?.profileImage?.publicId){
                try{
                    await cloudinary.uploader.destroy(user.profileImage.publicId);
                }catch(err){
                    console.log("Old image delete failed", err);
                }
            }
        }

        // Save
        user.name = name;
        if(uploadedImage){
            user.profileImage = {
                url: uploadedImage.secure_url,
                publicId: uploadedImage.public_id
            }
        }
        await user.save();

        return responseHandler(res, 200, "Profile updated successfully.");
    }catch(error){
        return responseHandler(res, 500, "Internal server error.", null, error);
    }
}


// Get Order By User ID
export const getOrdersByUserId = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user

        // Filter Data From Query
        let {page=1, limit=10} = req.query
        page = Number(page)
        limit = Number(limit)
        
        // Validate
        if(isNaN(page) || page < 1){
            return responseHandler(res, 400, 'Invalid page number.')
        }
        if(isNaN(limit) || limit < 1){
            return responseHandler(res, 400, 'Invalid limit value.')
        }
        
        
        // Total Orders
        const totalOrders = await Order.countDocuments({user: currentUser?._id})
        
        // Orders
        const orders = await Order.find({user: currentUser?._id})
        .populate('user')
        .populate('orderItems.product')
        .populate({
            path: 'orderItems.variant',
            populate: [
                {path: 'variant.attribute'},
                {path: 'variant.value'}
            ]
        })
        .skip((page - 1) * limit)
        .limit(limit)
        .sort({createdAt: -1})
        
        return responseHandler(res, 200, 'Orders fetched successfully.', {
            orders,
            totalOrders
        })
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}


// Cancel Order
export const cancelOrder = async (req, res)=>{
    try{
        // Current User From Middleware
        const currentUser = req.user;
        const {id} = req.params;

        // Find order belongs to user
        const order = await Order.findOne({
            _id: id,
            user: currentUser._id
        }).populate("orderItems.product")
        if(!order){
            return responseHandler(res, 404, "Order not found.");
        }

        // Only pending & Processing order can cancel
        if(!["pending", "processing"].includes(order.orderStatus)){
            return responseHandler(res, 400, "Only pending or processing orders can be cancelled.");
        }

        // Restore Inventory Quantity
        if(order.payment.method === 'cod' || (["paypal", "stripe", "sslcommerz", "razorpay"].includes(order.payment.method) && order.payment.status === 'paid')){
            for(let item of order.orderItems){
                await Product.updateOne(
                    {_id: item.product._id},
                    {
                        $inc: {
                            "inventory.quantity": item.quantity,
                        },
                    }
                );
            }
        }

        // Update status
        order.orderStatus = "cancelled";

        // Refund Logic
        if(order.payment.status === "paid"){
            // Refund
            const refundResult = await paymentRefund(order)
            if(!refundResult.success){
                return responseHandler(res, 400, 'Refund failed. Order not cancelled.');
            }

            order.payment.status = "refunded";
        }

        // Save
        await order.save();

        // Send Cancel Email
        if(order.orderStatus === 'cancelled'){
        
            // Populated Order
            const populatedOrder = await Order.findById(order._id)
                .populate("orderItems.product");
        
            if(!populatedOrder) return;
        
            // Currency
            const currency = await StoreSettings.findOne().populate('currencyId');
            const currencySymbol = currency?.currencyId?.symbol || "$";
        
            // Product HTML
            const productHtml = generateProductsHTML(populatedOrder.orderItems, currencySymbol);
        
            // Load Template
            let template = fs.readFileSync(path.join(process.cwd(), 'templates', 'orderCancelled.html'), 'utf-8');
        
            // Email receiver
            const receiver = populatedOrder.shippingAddress.email;
        
            // Subject
            const subject = `❌ Your Order #${populatedOrder._id} has been cancelled`;
        
            // Plain text email
            const text = `
                Hi ${populatedOrder.shippingAddress.fullName},
        
                ❌ Unfortunately your order has been cancelled.
        
                Order ID: ${populatedOrder._id}
                Date: ${new Date(populatedOrder.updatedAt).toLocaleDateString()}
                Payment Method: ${populatedOrder.payment.method}
                Payment Status: ${populatedOrder.payment.status}
        
                Total Amount: ${currencySymbol}${populatedOrder.pricing.total}
        
                ${populatedOrder.payment.status === "refunded" ? "💰 Your payment has been refunded successfully." : "⚠️ Refund (if applicable) will be processed soon."}
        
                If you have any questions, please contact our support team.
        
                Thank you ❤️
            `;
        
            // HTML email
            const html = template
                .replace(/{{currency}}/g, currencySymbol)
                .replace('{{name}}', populatedOrder.shippingAddress.fullName)
                .replace('{{orderId}}', populatedOrder._id.toString())
                .replace('{{date}}', new Date(populatedOrder.updatedAt).toLocaleDateString())
                .replace('{{paymentMethod}}', populatedOrder.payment.method)
                .replace('{{paymentStatus}}', populatedOrder.payment.status)
                .replace('{{products}}', productHtml)
                .replace('{{total}}', populatedOrder.pricing.total)
                .replace('{{address}}', `${populatedOrder.shippingAddress.streetAddress}, ${populatedOrder.shippingAddress.city}`)
                .replace('{{year}}', new Date().getFullYear())
                .replace('{{site_name}}', process.env.WEBSITE_NAME);
        
            // Send email
            await sendMail(receiver, subject, text, html);
        
        
        
            // REFUND EMAIL (WITH TEMPLATE)
            if(populatedOrder.payment.status === "refunded"){
        
                // Html Template
                const refundTemplate = fs.readFileSync(path.join(process.cwd(), 'templates', 'orderRefunded.html'), 'utf-8');
        
                // Email Data
                const refundSubject = `💰 Refund Completed - Order #${populatedOrder._id}`;
                const refundText = `
                    Hi ${populatedOrder.shippingAddress.fullName},
        
                    💰 Your refund has been completed successfully.
        
                    Order ID: ${populatedOrder._id}
                    Refund Amount: ${currencySymbol}${populatedOrder.pricing.total}
                    Status: Completed
        
                    It will appear in your account within 3–7 days.
        
                    Thank you ❤️
                `;
                const refundHtml = refundTemplate
                    .replace(/{{currency}}/g, currencySymbol)
                    .replace('{{name}}', populatedOrder.shippingAddress.fullName)
                    .replace('{{orderId}}', populatedOrder._id.toString())
                    .replace('{{date}}', new Date(populatedOrder.updatedAt).toLocaleDateString())
                    .replace('{{paymentMethod}}', populatedOrder.payment.method)
                    .replace('{{products}}', productHtml)
                    .replace('{{total}}', populatedOrder.pricing.total)
                    .replace('{{year}}', new Date().getFullYear())
                    .replace('{{site_name}}', process.env.WEBSITE_NAME);
        
                await sendMail(populatedOrder.shippingAddress.email, refundSubject, refundText, refundHtml);
            }
        }

        return responseHandler(res, 200, "Order cancelled successfully.");
    }catch(error){
        return responseHandler(res, 500, "Internal server error.", null, error);
    }
};


// Pay Now
export const payNow = async (req, res)=>{
    try{
        // Order Id From Params
        const {id} = req.params

        // Validate
        if(!id?.trim()){
            return responseHandler(res, 400, 'Order ID is required.')
        }

        // Find Order By ID
        const order = await Order.findById(id)
        if(!order){
            return responseHandler(res, 404, 'Order not found.')
        }

        return responseHandler(res, 200, 'Order fetched successfully.', order)
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}


// Update Password
export const updatePassword = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Passwords From Body
        const {currentPassword, newPassword, confirmNewPassword} = req.body;

        // Validate required fields
        if(!currentPassword){
            return responseHandler(res, 400, "Current password is required.");
        }
        if(!newPassword){
            return responseHandler(res, 400, "New password is required.");
        }
        if(newPassword.length < 8){
            return responseHandler(res, 400, "Password must be at least 8 characters.");
        }
        const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])/;
        if(!passwordRegex.test(newPassword)){
            return responseHandler(res, 400, "Password must include uppercase, lowercase, number, and special character.");
        }
        if(!confirmNewPassword){
            return responseHandler(res, 400, "Please confirm your password.");
        }
        if(newPassword !== confirmNewPassword){
            return responseHandler(res, 400, "Passwords do not match.");
        }

        // Get user
        const user = await User.findById(currentUser._id).select("+password");
        if(!user){
            return responseHandler(res, 404, "User not found.");
        }

        // Google account check
        if(user.provider === "google"){
            return responseHandler(res, 400, "This account was created using Google. Please login with Google.");
        }

        // Check current password
        const isMatch = await bcrypt.compare(currentPassword, user.password);
        if(!isMatch){
            return responseHandler(res, 400, "Current password is incorrect.");
        }

        // Prevent same password reuse
        const isSame = await bcrypt.compare(newPassword, user.password);
        if(isSame){
            return responseHandler(res, 400, "New password cannot be same as old password.");
        }

        // Hash new password
        const hashedPassword = await bcrypt.hash(newPassword, 10);

        // Save
        user.password = hashedPassword;
        await user.save();


        return responseHandler(res, 200, "Password updated successfully.");
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}