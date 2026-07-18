import Order from "../models/order.model.js"
import Product from "../models/product.model.js"
import Review from "../models/review.model.js"
import StoreSettings from "../models/storeSetting.model.js"
import User from "../models/user.model.js"
import { responseHandler } from "../utils/responseHandler.js"

// Get Dashboard Data
export const getDashboardData = async (req, res)=>{
    try{
        // Get Current User From Middleware
        const currentUser = req.user
        if(!['superadmin', 'admin'].includes(currentUser.role)){
            return responseHandler(res, 401, 'Access denied. You don’t have permission.')
        }

        // Currency From Settings
        const settings = await StoreSettings.findOne().populate('currencyId')
        const currency = settings?.currencyId?.symbol || ''




        ///////////////////
       //     STATS     //
      /////////////////// 

        const stats = []

        // Total Revinue
        const orders = await Order.find({
            orderStatus: 'delivered',
            'payment.status': 'paid'
        })
        stats.push({
            title: 'Total Revenue',
            count: `${currency}${orders?.reduce((sum, item)=>item?.pricing?.total + sum, 0) || 0}`
        })

        // Total Orders
        const ordersCount = await Order.countDocuments()
        stats.push({
            title: 'Total Orders',
            count: ordersCount
        })

        // Pending Orders
        const pendingOrdersCount = await Order.countDocuments({
            orderStatus: 'pending'
        })
        stats.push({
            title: 'Pending Orders',
            count: pendingOrdersCount
        })

        // Total Products
        const productsCount = await Product.countDocuments()
        stats.push({
            title: 'Total Products',
            count: productsCount
        })

        // Total Customers
        const customerCount = await User.countDocuments({role: 'customer'})
        stats.push({
            title: 'Total Customers',
            count: customerCount
        })

        // Total Reviews
        const reviewsCount = await Review.countDocuments()
        stats.push({
            title: 'Total Reviews',
            count: reviewsCount
        })

        // Low Stock Products
        const lowStockProductsCount = await Product.aggregate([
            {
                $match: {
                    $expr: {
                        $lte: ['$inventory.quantity', '$inventory.lowStockThreshold']
                    }
                }
            },
            {$count: 'count'}
        ])
        stats.push({
            title: 'Low Stock Products',
            count: lowStockProductsCount[0]?.count || 0
        })

        // Today's Revenue
        const start = new Date()
        start.setHours(0, 0, 0, 0)
        const end = new Date()
        end.setHours(23, 59, 59, 999)
        const todaysOrders = await Order.find({
            orderStatus: 'delivered',
            'payment.status': 'paid',
            createdAt: {
                $gte: start,
                $lte: end
            }

        })
        stats.push({
            title: "Today's Revenue",
            count: `${currency}${todaysOrders?.reduce((sum, item)=>item?.pricing?.total + sum, 0) || 0}`
        })





        ///////////////////
       //     Chart     //
      /////////////////// 

        // Sales Overview
        const salesData = await Order.aggregate([
            {
                $group: {
                    _id: {
                        month: { $month: "$createdAt" }
                    },

                    revenue: {
                        $sum: {
                            $cond: [
                                {
                                    $and: [
                                        { $eq: ["$orderStatus", "delivered"] },
                                        { $eq: ["$payment.status", "paid"] }
                                    ]
                                },
                                "$pricing.total",
                                0
                            ]
                        }
                    },

                    refunded: {
                        $sum: {
                            $cond: [
                                {
                                    $or: [
                                        { $eq: ["$orderStatus", "refunded"] },
                                        { $eq: ["$payment.status", "refunded"] }
                                    ]
                                },
                                "$pricing.total",
                                0
                            ]
                        }
                    }
                }
            },
            {
                $sort: {
                    "_id.month": 1
                }
            }
        ]);
        const formattedSalesData = salesData.map((item)=>({
            month: item._id.month,
            revenue: item.revenue,
            refunded: item.refunded
        }));

        // Order Stats
        const orderStats = []
        const deliveredOrders = await Order.countDocuments({
            orderStatus: 'delivered',
            'payment.status': 'paid'
        })
        orderStats.push({
            name: "Delivered",
            value: deliveredOrders
        })

        const pendingOrders = await Order.countDocuments({
            orderStatus: 'pending'
        })
        orderStats.push({
            name: "Pending",
            value: pendingOrders
        })

        const processingOrders = await Order.countDocuments({
            orderStatus: 'processing'
        })
        orderStats.push({
            name: "Processing",
            value: processingOrders
        })

        const cancelledOrders = await Order.countDocuments({
            orderStatus: 'cancelled'
        })
        orderStats.push({
            name: "Cancelled",
            value: cancelledOrders
        })

        


        return responseHandler(res, 200, 'Dashboard data fetched successfully.', {
            stats,
            charts: {
                salesData: formattedSalesData,
                orderStatus: orderStats
            },
        })
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}