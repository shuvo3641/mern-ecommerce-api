import { sendMail } from "../config/nodemailer.js"
import Order from "../models/order.model.js"
import Product from "../models/product.model.js"
import StoreSettings from "../models/storeSetting.model.js"
import { paymentRefund } from "../services/paymentRefund.service.js"
import { generateProductsHTML } from "../utils/generateProductsHTML.js"
import { responseHandler } from "../utils/responseHandler.js"
import fs from 'fs'
import path from 'path'


// Get All Orders
export const getAllOrders = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Filter Data From Query
        let {orderStatus="", paymentStatus="", paymentMethod="", page=1, limit=10} = req.query
        page = Number(page)
        limit = Number(limit)

        // Validate
        if(orderStatus?.trim() && !["pending", "processing", "shipped", "delivered", "cancelled"].includes(orderStatus?.trim())){
            return responseHandler(res, 400, 'Invalid order status selected.')
        }
        if(paymentStatus?.trim() && !["pending", "unpaid", "paid", "failed", "cancelled", "refunded"].includes(paymentStatus?.trim())){
            return responseHandler(res, 400, 'Invalid payment status selected.')
        }
        if(paymentMethod?.trim() && !["cod", "paypal", "stripe", "sslcommerz", "razorpay"].includes(paymentMethod?.trim())){
            return responseHandler(res, 400, 'Invalid payment method selected.')
        }
        if(isNaN(page) || page < 1){
            return responseHandler(res, 400, 'Invalid page number.')
        }
        if(isNaN(limit) || limit < 1){
            return responseHandler(res, 400, 'Invalid limit value.')
        }

        // Filter
        const filter = {}

        if(orderStatus?.trim()){
            filter.orderStatus = orderStatus?.trim()
        }
        if(paymentStatus?.trim()){
            filter['payment.status'] = paymentStatus?.trim()
        }
        if(paymentMethod?.trim()){
            filter['payment.method'] = paymentMethod?.trim()
        }

        // Total Orders
        const totalOrders = await Order.countDocuments(filter)

        // Orders
        const orders = await Order.find(filter)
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



// Update Order
export const updateOrder = async (req, res)=>{
    try{
        // Get Current User
        const currentUser = req.user;

        // Role Check
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.');
        }

        // Get Data
        const {orderId, orderStatus, paymentStatus} = req.body;

        // Validate
        if(!orderId?.toString()?.trim()){
            return responseHandler(res, 400, 'Order ID is required.');
        }
        const validOrderStatus = ["pending", "processing", "shipped", "delivered", "cancelled"];
        const validPaymentStatus = ["pending", "unpaid", "paid", "failed", "cancelled",];
        if(orderStatus && !validOrderStatus.includes(orderStatus)){
            return responseHandler(res, 400, 'Invalid order status.');
        }
        if(paymentStatus && !validPaymentStatus.includes(paymentStatus)){
            return responseHandler(res, 400, 'Invalid payment status.');
        }

        // Find Order
        const order = await Order.findById(orderId)
        .populate("orderItems.product")
        if(!order){
            return responseHandler(res, 404, 'Order not found.');
        }

        // Prevent changing delivered/cancelled orders (optional but recommended)
        if(['delivered', 'cancelled'].includes(order.orderStatus)){
            return responseHandler(res, 400, `Cannot update a ${order.orderStatus} order.`);
        }

        // Prevent invalid flow (optional strict logic)
        if(orderStatus === "delivered" && order.payment.status !== "paid"){
            return responseHandler(res, 400, 'Cannot mark as delivered before payment is paid.');
        }

        // Prevent Double Refund
        if(order.payment.status === 'refunded'){
            return responseHandler(res, 400, 'Already refunded.');
        }


        // Orer Data
        const prevPaymentMethod = order.payment.method || ''
        const prevPaymentStatus = order.payment.status || ''
        const prevOrderStatus = order.orderStatus || ''

        // Restore Inventory Quantity
        if(prevPaymentMethod === 'cod' && !["delivered", "cancelled"].includes(prevOrderStatus) && orderStatus === "cancelled"){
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
        }else if(["paypal", "stripe", "sslcommerz", "razorpay"].includes(prevPaymentMethod) && prevPaymentStatus === 'paid' && !["delivered", "cancelled"].includes(prevOrderStatus) && orderStatus === "cancelled"){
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

        // Decrease Inventory Quantity
        if(["paypal", "stripe", "sslcommerz", "razorpay"].includes(prevPaymentMethod) && prevPaymentStatus !== 'paid' && paymentStatus === 'paid' && !["delivered", "cancelled"].includes(prevOrderStatus) && !["delivered", "cancelled"].includes(orderStatus)){
            for(let item of order.orderItems){
                await Product.updateOne(
                    {_id: item.product._id},
                    {
                        $inc: {
                            "inventory.quantity": -item.quantity,
                        },
                    }
                );
            }
        }



        // Refund
        if(["paypal", "stripe", "sslcommerz", "razorpay"].includes(order.payment.method) && order.payment.status === "paid" && orderStatus === "cancelled"){
            // Response
            const refundResult = await paymentRefund(order)
            if(!refundResult.success){
                return responseHandler(res, 400, 'Refund failed. Order not cancelled.');
            }
            
            // Update
            order.payment.status = 'refunded';
        }

        // Update Fields
        if(orderStatus){
            order.orderStatus = orderStatus;
        }

        if(paymentStatus && order.payment.status !== 'refunded' && orderStatus !== 'cancelled'){
            order.payment.status = paymentStatus;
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


        // Send Completed Email
        if(order.orderStatus === 'delivered' && order.payment.status === 'paid'){

            // Populated Order
            const populatedOrder = await Order.findById(order._id)
                .populate("orderItems.product");

            if(!populatedOrder) return;

            // Currency
            const currency = await StoreSettings.findOne().populate('currencyId');
            const currencySymbol = currency?.currencyId?.symbol || "$";

            // Product HTML
            const productHtml = generateProductsHTML(populatedOrder.orderItems, currencySymbol);

            // Template load
            let template = fs.readFileSync(path.join(process.cwd(), 'templates', 'orderCompleted.html'), 'utf-8');

            // Email info
            const receiver = populatedOrder.shippingAddress.email;
            const subject = `Your Order #${populatedOrder._id} successfully delivered 🎉`;
            const text = `
                Hi ${populatedOrder.shippingAddress.fullName},

                Good news 🎉

                Your order has been successfully delivered.

                Order ID: ${populatedOrder._id}
                Date: ${new Date(populatedOrder.updatedAt).toLocaleDateString()}
                Payment Method: ${populatedOrder.payment.method}
                Payment Status: ${populatedOrder.payment.status}

                Total Paid: ${populatedOrder.pricing.total}

                Thank you for shopping with us ❤️
            `;

            const html = template
                .replace(/{{currency}}/g, currencySymbol)
                .replace('{{name}}', populatedOrder.shippingAddress.fullName)
                .replace('{{orderId}}', populatedOrder._id.toString())
                .replace('{{date}}', new Date(populatedOrder.updatedAt).toLocaleDateString())
                .replace('{{paymentMethod}}', populatedOrder.payment.method)
                .replace('{{products}}', productHtml)
                .replace('{{total}}', populatedOrder.pricing.total)
                .replace('{{address}}', `${populatedOrder.shippingAddress.streetAddress}, ${populatedOrder.shippingAddress.city}`)
                .replace('{{year}}', new Date().getFullYear())
                .replace('{{site_name}}', process.env.WEBSITE_NAME);

            // Send Email
            await sendMail(receiver, subject, text, html);
        }


        return responseHandler(res, 200, 'Order updated successfully.', order);
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error);
    }
}




// Delete Order
export const deleteOrder = async (req, res)=>{
    try{
        // Get current user
        const currentUser = req.user;

        // Role check (only admin + superadmin)
        if(!["admin", "superadmin"].includes(currentUser.role)){
            return responseHandler(res, 403, "Access denied. Only admin can delete orders.");
        }

        // Get order id from params
        const {id} = req.params;
        if(!id){
            return responseHandler(res, 400, "Order ID is required.");
        }

        // Find order
        const order = await Order.findById(id)
        .populate("orderItems.product");
        if(!order){
            return responseHandler(res, 404, "Order not found.");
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

        // Delete order
        await Order.findByIdAndDelete(id);

        return responseHandler(res, 200, "Order deleted successfully.");
    }catch(error){
        return responseHandler(res, 500, "Internal server error.", null, error);
    }
};




// Get Single Order
export const getSingleOrder = async (req, res)=>{
    try{
        // Get current user
        const currentUser = req.user;

        // Role check (only admin + superadmin)
        if(!["admin", "superadmin"].includes(currentUser.role)){
            return responseHandler(res, 403, "Access denied. Only admin can delete orders.");
        }

        // Get Order ID from params
        const {id} = req.params;

        // Validate
        if(!id){
            return responseHandler(res, 400, "Order ID is required.");
        }

        // Find Order
        const order = await Order.findById(id)
        .populate("user")
        .populate("orderItems.product")
        .populate({
            path: "orderItems.variant",
            populate: [
                {path: "variant.attribute"},
                {path: "variant.value"}
            ]
        })
        .lean();

        // Not Found
        if(!order){
            return responseHandler(res, 404, "Order not found.");
        }

        
        // Success
        return responseHandler(res, 200, "Order fetched successfully.", order);
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}