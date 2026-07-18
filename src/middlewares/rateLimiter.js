import rateLimit from 'express-rate-limit'

export const rateLimiter = ({
    windowMs=1 * 60 * 1000,
    max=200,
    message="Too many requests. Please try again later."
} = {})=>{
    return rateLimit({
        windowMs,
        max,
        standardHeaders: true,
        legacyHeaders: false,
        message: {
            success: false,
            message
        }
    })
}