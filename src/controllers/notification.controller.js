import Notification from "../models/notification.model.js"
import { responseHandler } from "../utils/responseHandler.js"


// Get Notifications
export const getNotifications = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Get Filter Data From Query
        let {page=1, limit=10} = req.query
        page = Number(page)
        limit = Number(limit)

        // Validate
        if(isNaN(page) || page < 1){
            return responseHandler(res, 400, 'Invalid page number.')
        }
        if(isNaN(limit) || limit < 1 || limit > 100){
            return responseHandler(res, 400, 'Invalid limit value.')
        }

        // Notifications
        const notifications = await Notification.find()
        .populate('user')
        .sort({createdAt: -1})
        .limit(limit)
        .skip((page - 1) * limit)

        // Unread | Read
        const unread = notifications?.filter((item)=>item?.status === 'unread') || []
        const read = notifications?.filter((item)=>item?.status === 'read') || []
        const finalNotifications = [...unread, ...read]


        // Total Notifications
        const totalNotifications = await Notification.countDocuments()

        // Unread Count
        const unreadNotifications = await Notification.countDocuments({
            status: 'unread'
        })


        return responseHandler(res, 200, 'Notifications fetched successfully.', {
            notifications: finalNotifications,
            totalNotifications,
            unreadNotifications
        })
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}




// Mark As Read
export const markAsRead = async (req, res)=>{
    try{    
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Notification ID from params
        const {id} = req.params;
        if(!id?.trim()){
            return responseHandler(res, 400, 'Notification ID is required.');
        }

        // Find notification
        const notification = await Notification.findById(id);
        if(!notification){
            return responseHandler(res, 404, 'Notification not found.');
        }

        // Already read check (optional)
        if(notification.status === 'read'){
            return responseHandler(res, 200, 'Already marked as read.');
        }

        // Update
        notification.status = 'read';
        await notification.save();

        return responseHandler(res, 200, 'Notification marked as read.', notification);
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}




// Delete Notification
export const deleteNotification = async (req, res)=>{
    try{
        // Current User
        const currentUser = req.user;
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.');
        }

        // Notification ID from params
        const {id} = req.params;
        if(!id?.trim()){
            return responseHandler(res, 400, 'Notification ID is required.');
        }

        // Find notification
        const notification = await Notification.findById(id);
        if(!notification){
            return responseHandler(res, 404, 'Notification not found.');
        }

        // Delete
        await Notification.findByIdAndDelete(id);

        return responseHandler(res, 200, 'Notification deleted successfully.');
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error);
    }
};

