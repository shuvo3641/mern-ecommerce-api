import User from "../models/user.model.js"
import { responseHandler } from "../utils/responseHandler.js"
import bcrypt from 'bcryptjs'


// Get All Users
export const getAllUsers = async (req, res)=>{
    try{
        // current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin', 'moderator'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Filter Data From Query
        let {role='', status='', search='', searchBy='name', limit=10, page=1} = req.query
        limit = Number(limit)
        page = Number(page)

        // Validate
        if(role && !['superadmin', 'admin', 'moderator', 'customer'].includes(role)){
            return responseHandler(res, 400, 'Invalid role selected.')
        }
        if(status && !['verified', 'not_verified'].includes(status)){
            return responseHandler(res, 400, 'Invalid status selected.')
        }
        if(searchBy && !['name', 'email'].includes(searchBy)){
            return responseHandler(res, 400, 'Invalid search by selected.')
        }
        if(isNaN(limit) || limit <= 0){
            return responseHandler(res, 400, "Limit must be a number greater than 0.");
        }
        if(isNaN(page) || page <= 0){
            return responseHandler(res, 400, "Page must be a number greater than 0.");
        }

        // Filter
        const filter = {}
        if(role){
            filter.role = role
        }
        if(status){
            if(status === 'verified'){
                filter.isVerified = true
            }else{
                filter.isVerified = false
            }
        }
        if(search){
            if(searchBy && searchBy === 'name'){
                filter.name = {$regex: search, $options: 'i'}
            }
            if(searchBy && searchBy === 'email'){
                filter.email = {$regex: search, $options: 'i'}
            }
        }

        // Pagination
        const skip = (page - 1) * limit

        // Total Users
        const totalUsers = await User.countDocuments(filter)

        // Fild Users
        const users = await User.find(filter)
        .sort({createdAt: -1})
        .limit(limit)
        .skip(skip)
        .select('-password')

        return responseHandler(res, 200, 'Users fetched successfully.', {users, totalUsers})
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}


// Delete User
export const deleteUser = async (req, res)=>{
    try{
        // current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Delete User ID From Params
        let {id} = req.params
        if(!id){
            return responseHandler(res, 400, 'User ID is required.')
        }
        id = id.toString()

        // Find User By ID
        const user = await User.findById(id)
        if(!user){
            return responseHandler(res, 404, 'Invalid user ID.')
        }

        // Restrict Delete Self User
        if(currentUser._id.toString() === id){
            return responseHandler(res, 400, 'You cannot delete yourself.')
        }

        // Amin Can Delete Only Customer / Vendor
        if(currentUser.role === 'admin'){
            if(!['customer'].includes(user.role)){
                return responseHandler(res, 400, 'Admins can only delete customers or vendors.')
            }
        }

        // Restrict Delete By Used In Cart

        // Restrict Delete By Used In Wishlist

        // Restrict Delete By Used In Order

        // Delete User
        await User.findByIdAndDelete(id)

        return responseHandler(res, 200, 'User deleted successfully.')
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}


// Add User
export const addUser = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // User Data From Body
        let {name, email, password, provider = "email", addUserRole = "customer", isVerified = true} = req.body;
        email = email?.toLowerCase()

        // Validate
        if(!name || !name.trim()){
            return responseHandler(res, 400, "User name is required.");
        }
        if(name.length > 90){
            return responseHandler(res, 400, "User name must be less than 90 characters.");
        }
        if(!email || !email.trim()){
            return responseHandler(res, 400, "User email is required.");
        }
        const emailRegex = /^\S+@\S+\.\S+$/;
        if(!emailRegex.test(email)){
            return responseHandler(res, 400, "Please enter a valid email address.");
        }
        if(!provider || !["email", "google"].includes(provider)){
            return responseHandler(res, 400, "Invalid provider.");
        }
        if(provider === "email"){
            if(!password){
                return responseHandler(res, 400, "Password is required for email provider.");
            }
            if(password.length < 8){
                return responseHandler(res, 400, "Password must be at least 8 characters long.");
            }
            const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
            if(!passwordRegex.test(password)){
                return responseHandler(res, 400, "Password must include 1 uppercase, 1 lowercase, 1 number, and 1 special character.");
            }
        }
        if(!addUserRole || !["superadmin","admin","moderator","vendor","customer"].includes(addUserRole)){
            return responseHandler(res, 400, "Invalid user role.");
        }
        if(typeof isVerified !== "boolean"){
            return responseHandler(res, 400, "Invalid value for isVerified.");
        }

        // Admin Can Add Customer Only
        if(currentUser.role === 'admin' && addUserRole !== 'customer'){
            return responseHandler(res, 403, 'Permission denied: Admins are restricted to adding users with the "customer" role only.')
        }

        // Existing User
        const existingUser = await User.findOne({email})
        if(existingUser){
            return responseHandler(res, 400, "User with this email already exists.");
        }

        // Hash Password If Provider is Email
        let hashedPassword = undefined;
        if(provider === "email"){
            hashedPassword = await bcrypt.hash(password, 10);
        }

        // Create New User
        const newUser = new User({
            name,
            email,
            password: hashedPassword,
            provider,
            role: addUserRole,
            isVerified
        });
        await newUser.save();

        return responseHandler(res, 201, "User added successfully.");
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}


// Update User
export const updateUser = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // User Data From Body
        let {_id, name, email, password, provider = "email", addUserRole = "customer", isVerified = true} = req.body;
        email = email?.toLowerCase()

        // Validate
        if(!_id){
            return responseHandler(res, 400, 'User ID is required.')
        }
        if(!name || !name.trim()){
            return responseHandler(res, 400, "User name is required.");
        }
        if(name.length > 90){
            return responseHandler(res, 400, "User name must be less than 90 characters.");
        }
        if(!email || !email.trim()){
            return responseHandler(res, 400, "User email is required.");
        }
        const emailRegex = /^\S+@\S+\.\S+$/;
        if(!emailRegex.test(email)){
            return responseHandler(res, 400, "Please enter a valid email address.");
        }
        if(!provider || !["email", "google"].includes(provider)){
            return responseHandler(res, 400, "Invalid provider.");
        }
        if(provider === "email"){
            if(password){
                if(password.length < 8){
                    return responseHandler(res, 400, "Password must be at least 8 characters long.");
                }
                const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/;
                if(!passwordRegex.test(password)){
                    return responseHandler(res, 400, "Password must include 1 uppercase, 1 lowercase, 1 number, and 1 special character.");
                }
            }
        }
        if(!addUserRole || !["superadmin", "admin", "moderator", "customer"].includes(addUserRole)){
            return responseHandler(res, 400, "Invalid user role.");
        }
        if(typeof isVerified !== "boolean"){
            return responseHandler(res, 400, "Invalid value for isVerified.");
        }

        // Admin Can Add Customer Only
        if(currentUser.role === 'admin' && addUserRole !== 'customer'){
            return responseHandler(res, 403, 'Permission denied: Admins are restricted to adding users with the "customer" role only.')
        }

        // Existing User
        const existingUser = await User.findOne({_id})
        if(!existingUser){
            return responseHandler(res, 400, "User does not exists.");
        }

        // Admin Can Update Customers Only
        if(currentUser?.role === 'admin' && existingUser.role !== 'customer'){
            return responseHandler(res, 403, 'Access denied. Admins can update only customers.')
        }

        // Hash Password If Provider is Email
        let hashedPassword = undefined;
        if(provider === "email"){
            if(password && password !== existingUser.password){
                hashedPassword = await bcrypt.hash(password, 10);
            }
        }

        // Update User
        existingUser.name = name
        existingUser.email = email
        existingUser.role = addUserRole
        existingUser.provider = provider
        if(hashedPassword){
            existingUser.password = hashedPassword
        }
        if(provider === 'google'){
            existingUser.password = null
        }
        existingUser.isVerified = isVerified
        await existingUser.save();

        return responseHandler(res, 201, "User updated successfully.");
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}