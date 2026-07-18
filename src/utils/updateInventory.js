import Notification from "../models/notification.model.js";
import Product from "../models/product.model.js";

export const updateInventory = async (order)=>{
    for(let item of order.orderItems){

        // New Quantity
        const newQty = Math.max(0, item?.product?.inventory?.quantity - item?.quantity);

        // Low Stock
        const lowStockThreshold = item?.product?.inventory?.lowStockThreshold || 5;

        // Low Stock Notification
        if(newQty > 0 && newQty <= lowStockThreshold){
            await Notification.create({
                type: "low_stock",
                message: `${item?.product?.name} is low on stock.`,
                status: "unread",
                product: item?.product?._id
            });
        }

        // Update Product Quantity
        await Product.updateOne(
            {_id: item?.product?._id},
            {
                $set: {
                    "inventory.quantity": newQty
                }
            }
        );

        // Out Of Stock Notification
        if(newQty === 0){
            await Notification.create({
                type: "out_of_stock",
                message: `${item?.product?.name} is out of stock.`,
                status: "unread",
                product: item?.product?._id
            });
        }
    }
}