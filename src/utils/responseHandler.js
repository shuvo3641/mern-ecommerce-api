export const responseHandler = async (res, statusCode, message, data=null, error=null)=>{
    if(statusCode > 399){
        if(error){
            console.error(error)
        }
        return res.status(statusCode).json({
            success: false,
            statusCode,
            message,
            error
        })
    }
    return res.status(statusCode).json({
        success: true,
        statusCode,
        message,
        data
    })
}