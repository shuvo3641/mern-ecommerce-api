import User from "../models/user.model.js"
import { responseHandler } from "../utils/responseHandler.js"
import jwt from 'jsonwebtoken'


export const verifyLogin = async (req, res, next)=>{
    try{
        // Get Tokens From Cookies
        const refreshToken = req.cookies.JWT_REFRESH_TOKEN || null
        const accessToken = req.cookies.JWT_ACCESS_TOKEN || null
        
        // No Refresh Token
        if(!refreshToken){
            return responseHandler(res, 401, 'Session expired. Please log in again.')
        }

        // If Acees Token Exist
        if(accessToken){
            // Decode Access Token
            let decodedAccessToken = null
            let decodedRefreshToken = null
            try{
                decodedAccessToken = jwt.verify(accessToken, process.env.ACCESS_TOKEN_SECRET)

                // Send User
                const user = await User.findById(decodedAccessToken._id).select('name email role profileImage')
                if(!user){
                    return responseHandler(res, 401, 'Session expired. Please log in again.')
                }
                req.user = {
                    _id: user._id.toString(),
                    name: user.name,
                    email: user.email,
                    role: user.role,
                    profileImage: user.profileImage?.url || ''
                }

                return next()
            }catch(err){
                try{
                    // Decode Refresh Token
                    decodedRefreshToken = jwt.verify(refreshToken, process.env.REFRESH_TOKEN_SECRET)
                    
                    // Find User
                    const user = await User.findById(decodedRefreshToken._id).select('name email role profileImage')
                    if(!user){
                        return responseHandler(res, 401, 'Session expired. Please log in again.')
                    }

                    // Generate New Access Token & Set To Cookie
                    const newAccessToken = jwt.sign({_id: decodedRefreshToken._id, role: user.role}, process.env.ACCESS_TOKEN_SECRET, {expiresIn: '30m'})
                    res.cookie('JWT_ACCESS_TOKEN', newAccessToken, {
                        httpOnly: true,
                        secure: process.env.NODE_ENV === 'production',
                        sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
                        maxAge: 30 * 60 * 1000
                    })

                    // Send user
                    req.user = {
                        _id: user._id.toString(),
                        name: user.name,
                        email: user.email,
                        role: user.role,
                        profileImage: user.profileImage?.url || ''
                    }

                    return next()
                }catch(er){
                    return responseHandler(res, 401, 'Session expired. Please log in again.', null, er)
                }
            }
        }

        // If Access Token Does Not Exist
        if(!accessToken){
            let decodedRefreshToken = null
            try{
                // Decode Refresh Token
                decodedRefreshToken = jwt.verify(refreshToken, process.env.REFRESH_TOKEN_SECRET)

                // Find User
                const user = await User.findById(decodedRefreshToken._id).select('name email role profileImage')
                if(!user){
                    return responseHandler(res, 401, 'Session expired. Please log in again.')
                }

                // Generate New Access Token Abd Set To Cookies
                const newAccessToken = jwt.sign({_id: decodedRefreshToken._id, role: user.role}, process.env.ACCESS_TOKEN_SECRET, {expiresIn: '30m'})
                res.cookie('JWT_ACCESS_TOKEN', newAccessToken, {
                    httpOnly: true,
                    secure: process.env.NODE_ENV === 'production',
                    sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
                    maxAge: 30 * 60 * 1000
                })

                // Send User
                req.user = {
                    _id: user._id.toString(),
                    name: user.name,
                    email: user.email,
                    role: user.role,
                    profileImage: user.profileImage?.url || ''
                }

                return next()
            }catch(err){
                return responseHandler(res, 401, 'Session expired. Please log in again.', null, err)
            }
        }
    }catch(error){
        return responseHandler(res, 500, 'Internal server error', null, error)
    }
}