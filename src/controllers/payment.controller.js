import { sendMail } from "../config/nodemailer.js"
import { sslcz } from "../config/payment/sslcommerz.js"
import Currency from "../models/currency.model.js"
import Order from "../models/order.model.js"
import StoreSettings from "../models/storeSetting.model.js"
import { responseHandler } from "../utils/responseHandler.js"
import path from 'path'
import fs from 'fs'
import { generateProductsHTML } from "../utils/generateProductsHTML.js"
import { stripe } from "../config/payment/stripe.js"
import { razorpay } from "../config/payment/razorpay.js"
import crypto from 'crypto'
import { getPaypalAccessToken } from "../utils/getPaypalAccessToken.js"
import { updateInventory } from "../utils/updateInventory.js"




// Init SSL Commerz Payment
export const initSslCommerzPayment = async (req, res)=>{
    try{
        // Get User ID From Middleware
        const userID = req.user._id

        // Order ID From Body
        const {orderId} = req.body

        // Validate
        if(!orderId?.trim()){
            return responseHandler(res, 400, 'Order ID is required.')
        }

        // Find Order
        const order = await Order.findOne({_id: orderId, user: userID})
        if(!order){
            return res.redirect(`${process.env.CLIENT_URL}/payment/failed`);
        }

        // Get Currency
        const storeSetting = await StoreSettings.findOne().populate('currencyId')
        if(!storeSetting?.currencyId){
            return responseHandler(res, 400, 'Payment currency is not set. Please contact support.')
        }

        // Data
        const data = {
            total_amount: order.pricing.total,
            currency: storeSetting?.currencyId?.code,
            tran_id: order._id.toString(),

            success_url: `${process.env.BACKEND_URL}/api/v1/payment/sslcommerz/success`,
            fail_url: `${process.env.BACKEND_URL}/api/v1/payment/sslcommerz/fail`,
            cancel_url: `${process.env.BACKEND_URL}/api/v1/payment/sslcommerz/cancel`,

            cus_name: order.shippingAddress.fullName,
            cus_email: order.shippingAddress.email,
            cus_add1: order.shippingAddress.streetAddress,
            cus_city: order.shippingAddress.city,
            cus_state: order.shippingAddress.state,
            cus_postcode: order.shippingAddress.postalCode,
            cus_country: order.shippingAddress.country,
            cus_phone: order.shippingAddress.phone,

            ship_name: order.shippingAddress.fullName,
            ship_add1: order.shippingAddress.streetAddress,
            ship_city: order.shippingAddress.city,
            ship_state: order.shippingAddress.state,
            ship_postcode: order.shippingAddress.postalCode,
            ship_country: order.shippingAddress.country,

            product_name: "Ecommerce Order",
            product_category: "Shopping",
            product_profile: "general",
            shipping_method: "NO",

        }

        // Response
        const response = await sslcz.init(data);
        if(!response?.GatewayPageURL){
            return responseHandler(res, 500, 'Payment gateway initialization failed.')
        }

        return responseHandler(res, 200, 'Payment initiated successfully.', {
            url: response?.GatewayPageURL
        })
    }catch(error){
        return responseHandler(res, 500, 'Internal server error! Payment init failed.', null, error)
    }
}

// SSL Commerz Payment Success
export const sslCommerzPaymentSuccess = async (req, res)=>{
  try{
    // Data From Body
    const {tran_id, val_id} = req.body;

    // Validate Payment
    const response = await sslcz.validate({val_id});
    if(!response || response.status !== 'VALID'){
      return res.redirect(`${process.env.CLIENT_URL}/payment/failed`);
    }

    // Find Order By ID
    const order = await Order.findById(tran_id)
    .populate('orderItems.product');

    // Save Updated
    order.payment.status = "paid";
    order.payment.transactionId = response.bank_tran_id;
    order.orderStatus = "processing";
    await order.save();

    // UPDATE INVENTORY
    await updateInventory(order)
    
    // Currency
    const currency = await StoreSettings.findOne()
    .populate('currencyId')

      
    // Send Order Email
    const productHtml = generateProductsHTML(order?.orderItems, currency?.currencyId.symbol)
      
    let template = path.join(process.cwd(), 'templates', 'paymentSuccess.html')
    template = fs.readFileSync(template, 'utf-8')
      
      
    // Email Data
    const receiver = order?.shippingAddress?.email
    const subject = `Payment Successful for Order #${order._id.toString()}`
    const text = `
      Hi ${order.shippingAddress.fullName},

      Great news! 🎉

      Your payment has been successfully completed.

      Order ID: ${order._id}
      Transaction ID: ${order?.payment?.transactionId}
      Date: ${new Date(order.createdAt).toLocaleDateString()}
      Payment Method: ${order.payment.method}

      Total Paid: $${order.pricing.total.toFixed(2)}

      Your order is now being processed and will be shipped soon.

      Shipping Address:
      ${order.shippingAddress.streetAddress},
      ${order.shippingAddress.city},
      ${order.shippingAddress.state}

      We’ll notify you once your order is on the way.

      Thank you for shopping with us!

      - ${process.env.WEBSITE_NAME}
    `;
      
    const finalHtml = template
    .replace(/{{currency}}/g, currency?.currencyId.symbol)
    .replace('{{name}}', order?.shippingAddress?.fullName)
    .replace('{{order_id}}', order?._id?.toString())
    .replace('{{date}}', new Date(order?.createdAt).toLocaleDateString())
    .replace('{{payment_method}}', order?.payment?.method)
    .replace('{{transaction_id}}', order?.payment?.transactionId)
    .replace('{{products}}', productHtml)
    .replace('{{subtotal}}', order?.pricing?.subtotal)
    .replace('{{tax}}', order?.pricing?.tax)
    .replace('{{shipping}}', order?.pricing?.shipping)
    .replace('{{discount}}', order?.pricing?.discount)
    .replace('{{total}}', order?.pricing?.total)
    .replace('{{address}}', `${order?.shippingAddress?.streetAddress}, ${order?.shippingAddress?.city}, ${order?.shippingAddress?.state}`)
    .replace('{{year}}', new Date().getFullYear())
    .replace(/{{site_name}}/g, process.env.WEBSITE_NAME)
      
    // Send Mail
    await sendMail(receiver, subject, text, finalHtml)

    return res.redirect(`${process.env.CLIENT_URL}/payment/success`);
  }catch(error){
    return res.redirect(`${process.env.CLIENT_URL}/payment/failed`);
  }
};

// SSL Commerz Payment Failed
export const sslCommerzPaymentFail = async (req, res)=>{
  try{
    // Get Transection ID From Body
    const {tran_id} = req.body;

    // Order
    let order = null

    // Check Payment Status
    if(tran_id){
      order = await Order.findByIdAndUpdate(
        tran_id,
        { "payment.status": "failed" },
        {new: true}
      ).populate("orderItems.product");
    }

    // Send Email
    if(order){

      const templatePath = path.join(process.cwd(), "templates", "paymentFailed.html");
      let template = fs.readFileSync(templatePath, "utf-8");

      const receiver = order.shippingAddress.email;
      const subject = `Payment Failed for Order #${order._id.toString()}`;

      const text = `
        Hi ${order.shippingAddress.fullName},

        Your payment for Order ${order._id.toString()} has failed.

        Please try again or use another payment method.

        - ${process.env.WEBSITE_NAME}
      `;

      const html = template
        .replace(/{{name}}/g, order.shippingAddress.fullName)
        .replace(/{{order_id}}/g, order._id.toString())
        .replace(/{{year}}/g, new Date().getFullYear())
        .replace(/{{site_name}}/g, process.env.WEBSITE_NAME);

      await sendMail(receiver, subject, text, html);
    }

    return res.redirect(`${process.env.CLIENT_URL}/payment/failed`);
  }catch(error){
    return res.redirect(`${process.env.CLIENT_URL}/payment/failed`);
  }
};

// SSL Commerz Payment Cancelled
export const sslCommerzPaymentCancel = async (req, res)=>{
  try{
    // Get Transection ID From Body
    const {tran_id} = req.body;

    // Chack Payment Status
    if(tran_id){
      await Order.findByIdAndUpdate(tran_id, {
        "payment.status": "cancelled"
      });
    }

    // Send Email
    const order = await Order.findByIdAndUpdate(
      tran_id,
      {"payment.status": "cancelled"},
      {new: true}
    ).populate("orderItems.product");

    // Send Email
    if(order){
      const templatePath = path.join(process.cwd(), "templates", "paymentCancel.html");
      let template = fs.readFileSync(templatePath, "utf-8");

      const receiver = order.shippingAddress.email;
      const subject = `Payment Cancelled for Order #${order._id}`;

      const text = `
        Hi ${order.shippingAddress.fullName},

        Your payment for Order ${order._id} was cancelled.

        You can complete your payment anytime from your account.

        - ${process.env.WEBSITE_NAME}
      `;

      const html = template
        .replace(/{{name}}/g, order.shippingAddress.fullName)
        .replace(/{{order_id}}/g, order._id.toString())
        .replace(/{{date}}/g, new Date(order.createdAt).toLocaleDateString())
        .replace(/{{year}}/g, new Date().getFullYear())
        .replace(/{{site_name}}/g, process.env.WEBSITE_NAME);

      await sendMail(receiver, subject, text, html);
    }

    return res.redirect(`${process.env.CLIENT_URL}/payment/cancelled`);
  }catch(error){
    return res.redirect(`${process.env.CLIENT_URL}/payment/cancelled`);
  }
};









// Init Stripe Payment
export const initStripePayment = async (req, res)=>{
  try{
    // Order From Body
    const {orderId} = req.body

    // Get Currency
    const storeSetting = await StoreSettings.findOne().populate('currencyId')
    const currency = storeSetting?.currencyId?.code?.toLowerCase() || ''
    if(!storeSetting?.currencyId){
      return responseHandler(res, 400, 'Payment currency is not set. Please contact support.')
    }

    // Order
    const order = await Order.findById(orderId).populate("orderItems.product");
    if(!order){
      return responseHandler(res, 404, 'Order not found.')
    }

    // Session
    const session = await stripe.checkout.sessions.create({
      // payment_method_types: undefined,
      line_items: [
        {
          price_data: {
            currency: currency,
            product_data: {
              name: `Order #${order._id.toString()}`,
            },
            unit_amount: Math.round(order.pricing.total * 100)
          },
          quantity: 1
        }
      ],
      mode: 'payment',
      success_url: `${process.env.BACKEND_URL}/api/v1/payment/stripe/success?session_id={CHECKOUT_SESSION_ID}&order_id=${order._id.toString()}`,
      cancel_url: `${process.env.BACKEND_URL}/api/v1/payment/stripe/fail?order_id=${order._id.toString()}`
    })


    return responseHandler(res, 200, 'Stripe checkout session created successfully.', {
      url: session.url
    })
  }catch(error){
    return responseHandler(res, 500, 'Internal server error.', null, error)
  }
}

// Stripe Payment Success
export const stripePaymentSuccess = async (req, res)=>{
  try{
    // Get Session Id & Order Id From Query
    const {session_id, order_id} = req.query

    // Validate
    if(!session_id){
      return responseHandler(res, 400, 'Session ID is required.')
    }
    if(!order_id){
      return responseHandler(res, 400, 'Order ID is required.')
    }

    // Find Order
    const order = await Order.findById(order_id)
    .populate('orderItems.product')
    if(!order){
      return responseHandler(res, 404, 'Order not found.')
    }

    // Session
    const session = await stripe.checkout.sessions.retrieve(session_id)
    if(session.payment_status !== 'paid'){
      return res.redirect(`${process.env.CLIENT_URL}/payment/failed`)
    }

    // Save Updated
    order.payment.status = "paid";
    order.payment.transactionId = session.payment_intent;
    order.orderStatus = "processing";
    await order.save();

    // UPDATE INVENTORY
    await updateInventory(order)

    // Currency
    const currency = await StoreSettings.findOne()
    .populate('currencyId')

      
    // Send Order Email
    const productHtml = generateProductsHTML(order?.orderItems, currency?.currencyId.symbol)
      
    let template = path.join(process.cwd(), 'templates', 'paymentSuccess.html')
    template = fs.readFileSync(template, 'utf-8')
      
      
    // Email Data
    const receiver = order?.shippingAddress?.email
    const subject = `Payment Successful for Order #${order._id.toString()}`
    const text = `
      Hi ${order.shippingAddress.fullName},

      Great news! 🎉

      Your payment has been successfully completed.

      Order ID: ${order._id}
      Transaction ID: ${order?.payment?.transactionId}
      Date: ${new Date(order.createdAt).toLocaleDateString()}
      Payment Method: ${order.payment.method}

      Total Paid: $${order.pricing.total.toFixed(2)}

      Your order is now being processed and will be shipped soon.

      Shipping Address:
      ${order.shippingAddress.streetAddress},
      ${order.shippingAddress.city},
      ${order.shippingAddress.state}

      We’ll notify you once your order is on the way.

      Thank you for shopping with us!

      - ${process.env.WEBSITE_NAME}
    `;
      
    const finalHtml = template
    .replace(/{{currency}}/g, currency?.currencyId.symbol)
    .replace('{{name}}', order?.shippingAddress?.fullName)
    .replace('{{order_id}}', order?._id?.toString())
    .replace('{{date}}', new Date(order?.createdAt).toLocaleDateString())
    .replace('{{payment_method}}', order?.payment?.method)
    .replace('{{transaction_id}}', order?.payment?.transactionId)
    .replace('{{products}}', productHtml)
    .replace('{{subtotal}}', order?.pricing?.subtotal)
    .replace('{{tax}}', order?.pricing?.tax)
    .replace('{{shipping}}', order?.pricing?.shipping)
    .replace('{{discount}}', order?.pricing?.discount)
    .replace('{{total}}', order?.pricing?.total)
    .replace('{{address}}', `${order?.shippingAddress?.streetAddress}, ${order?.shippingAddress?.city}, ${order?.shippingAddress?.state}`)
    .replace('{{year}}', new Date().getFullYear())
    .replace(/{{site_name}}/g, process.env.WEBSITE_NAME)
      
    // Send Mail
    await sendMail(receiver, subject, text, finalHtml)


    return res.redirect(`${process.env.CLIENT_URL}/payment/success`);
  }catch(error){
    return responseHandler(res, 500, 'Internal server error.', null, error)
  }
}

// Stripe Payment Failed
export const stripePaymentFail = async (req, res)=>{
  try{
    // Get Transection ID From Body
    const {order_id} = req.query;

    // Order
    let order = null

    // Check Payment Status
    if(order_id){
      order = await Order.findByIdAndUpdate(
        order_id,
        { "payment.status": "failed" },
        {new: true}
      ).populate("orderItems.product");
    }

    // Send Email
    if(order){

      const templatePath = path.join(process.cwd(), "templates", "paymentFailed.html");
      let template = fs.readFileSync(templatePath, "utf-8");

      const receiver = order.shippingAddress.email;
      const subject = `Payment Failed for Order #${order._id.toString()}`;

      const text = `
        Hi ${order.shippingAddress.fullName},

        Your payment for Order ${order._id.toString()} has failed.

        Please try again or use another payment method.

        - ${process.env.WEBSITE_NAME}
      `;

      const html = template
        .replace(/{{name}}/g, order.shippingAddress.fullName)
        .replace(/{{order_id}}/g, order._id.toString())
        .replace(/{{year}}/g, new Date().getFullYear())
        .replace(/{{site_name}}/g, process.env.WEBSITE_NAME);

      await sendMail(receiver, subject, text, html);
    }

    return res.redirect(`${process.env.CLIENT_URL}/payment/failed`);
  }catch(error){
    return res.redirect(`${process.env.CLIENT_URL}/payment/failed`);
  }
};








// Init Paypal Payment
export const initPaypalPayment = async (req, res)=>{
  try{
    // Order From Body
    const {orderId} = req.body

    // Get Currency
    const storeSetting = await StoreSettings.findOne().populate('currencyId')
    const currency = storeSetting?.currencyId?.code || ''
    if(!storeSetting?.currencyId){
      return responseHandler(res, 400, 'Payment currency is not set. Please contact support.')
    }

    // Order
    const order = await Order.findById(orderId).populate("orderItems.product");
    if(!order){
      return responseHandler(res, 404, 'Order not found.')
    }

    // Access Token
    const accessToken = await getPaypalAccessToken()
    if(!accessToken){
      return responseHandler(res, 400, 'Paypal payment init failed.')
    }

    // Hit Init API
    const response = await fetch(`${process.env.PAYPAL_BASE_URL}/v2/checkout/orders`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        intent: 'CAPTURE',
        purchase_units: [
          {
            reference_id: order._id.toString(),
            amount: {
              currency_code: currency,
              value: order.pricing.total.toFixed(2),
            },
          },
        ],

        payment_source: {
          paypal: {
            experience_context: {
              return_url: `${process.env.BACKEND_URL}/api/v1/payment/paypal/success?order_id=${order._id}`,
              cancel_url: `${process.env.BACKEND_URL}/api/v1/payment/paypal/fail?order_id=${order._id}`,
            }
          }
        }
      })
    })

    // Get Data as JSON
    const data = await response.json()
    if(!response.ok){
      return responseHandler(res, 400, data?.message || 'Paypal payment init failed.')
    }

    // Get URL
    const approveUrl = data?.links?.find((l)=>l.rel === "approve")?.href;
    if(!approveUrl){
      return responseHandler(res, 400, 'Paypal payment init failed.')
    }


    return responseHandler(res, 200, "PayPal init success.", {
      url: approveUrl,
    });
  }catch(error){
    return responseHandler(res, 500, 'Internal server error.', null, error)
  }
}

// Paypal Payment Success
export const paypalPaymentSuccess = async (req, res)=>{
  try{
    // Get Token & Order Id From Query
    const {token, order_id} = req.query

    // Validate
    if(!token){
      return responseHandler(res, 400, 'Token ID is required.')
    }
    if(!order_id){
      return responseHandler(res, 400, 'Order ID is required.')
    }

    // Find Order
    const order = await Order.findById(order_id)
    .populate('orderItems.product')
    if(!order){
      return responseHandler(res, 404, 'Order not found.')
    }


    // Access Token
    const accessToken = await getPaypalAccessToken()

    // Capture Payment
    const response = await fetch(`${process.env.PAYPAL_BASE_URL}/v2/checkout/orders/${token}/capture`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json'
      }
    })

    // Data
    const data = await response.json();
    if(!response.ok || data.status !== "COMPLETED"){
      return res.redirect(`${process.env.CLIENT_URL}/payment/failed`);
    }

    // Transection ID
    const captureId = data?.purchase_units?.[0]?.payments?.captures?.[0]?.id;

    // Save Updated
    order.payment.status = "paid";
    order.payment.transactionId = captureId;
    order.orderStatus = "processing";
    await order.save();

    // UPDATE INVENTORY
    await updateInventory(order)

    // Currency
    const currency = await StoreSettings.findOne()
    .populate('currencyId')

      
    // Send Order Email
    const productHtml = generateProductsHTML(order?.orderItems, currency?.currencyId.symbol)
      
    let template = path.join(process.cwd(), 'templates', 'paymentSuccess.html')
    template = fs.readFileSync(template, 'utf-8')
      
      
    // Email Data
    const receiver = order?.shippingAddress?.email
    const subject = `Payment Successful for Order #${order._id.toString()}`
    const text = `
      Hi ${order.shippingAddress.fullName},

      Great news! 🎉

      Your payment has been successfully completed.

      Order ID: ${order._id}
      Transaction ID: ${order?.payment?.transactionId}
      Date: ${new Date(order.createdAt).toLocaleDateString()}
      Payment Method: ${order.payment.method}

      Total Paid: $${order.pricing.total.toFixed(2)}

      Your order is now being processed and will be shipped soon.

      Shipping Address:
      ${order.shippingAddress.streetAddress},
      ${order.shippingAddress.city},
      ${order.shippingAddress.state}

      We’ll notify you once your order is on the way.

      Thank you for shopping with us!

      - ${process.env.WEBSITE_NAME}
    `;
      
    const finalHtml = template
    .replace(/{{currency}}/g, currency?.currencyId.symbol)
    .replace('{{name}}', order?.shippingAddress?.fullName)
    .replace('{{order_id}}', order?._id?.toString())
    .replace('{{date}}', new Date(order?.createdAt).toLocaleDateString())
    .replace('{{payment_method}}', order?.payment?.method)
    .replace('{{transaction_id}}', order?.payment?.transactionId)
    .replace('{{products}}', productHtml)
    .replace('{{subtotal}}', order?.pricing?.subtotal)
    .replace('{{tax}}', order?.pricing?.tax)
    .replace('{{shipping}}', order?.pricing?.shipping)
    .replace('{{discount}}', order?.pricing?.discount)
    .replace('{{total}}', order?.pricing?.total)
    .replace('{{address}}', `${order?.shippingAddress?.streetAddress}, ${order?.shippingAddress?.city}, ${order?.shippingAddress?.state}`)
    .replace('{{year}}', new Date().getFullYear())
    .replace(/{{site_name}}/g, process.env.WEBSITE_NAME)
      
    // Send Mail
    await sendMail(receiver, subject, text, finalHtml)


    return res.redirect(`${process.env.CLIENT_URL}/payment/success`);
  }catch(error){
    return responseHandler(res, 500, 'Internal server error.', null, error)
  }
}

// Paypal Payment Failed
export const paypalPaymentFail = async (req, res)=>{
  try{
    // Get Transection ID From Body
    const {order_id} = req.query;

    // Order
    let order = null

    // Check Payment Status
    if(order_id){
      order = await Order.findByIdAndUpdate(
        order_id,
        { "payment.status": "failed" },
        {new: true}
      ).populate("orderItems.product");
    }

    // Send Email
    if(order){

      const templatePath = path.join(process.cwd(), "templates", "paymentFailed.html");
      let template = fs.readFileSync(templatePath, "utf-8");

      const receiver = order.shippingAddress.email;
      const subject = `Payment Failed for Order #${order._id.toString()}`;

      const text = `
        Hi ${order.shippingAddress.fullName},

        Your payment for Order ${order._id.toString()} has failed.

        Please try again or use another payment method.

        - ${process.env.WEBSITE_NAME}
      `;

      const html = template
        .replace(/{{name}}/g, order.shippingAddress.fullName)
        .replace(/{{order_id}}/g, order._id.toString())
        .replace(/{{year}}/g, new Date().getFullYear())
        .replace(/{{site_name}}/g, process.env.WEBSITE_NAME);

      await sendMail(receiver, subject, text, html);
    }

    return res.redirect(`${process.env.CLIENT_URL}/payment/failed`);
  }catch(error){
    return res.redirect(`${process.env.CLIENT_URL}/payment/failed`);
  }
};








// Init Razorpay Payment
export const initRazorpayPayment = async (req, res)=>{
  try{
    // Order From Body
    const {orderId} = req.body

    // Get Currency
    const storeSetting = await StoreSettings.findOne().populate('currencyId')
    const currency = storeSetting?.currencyId?.code || ''
    if(!storeSetting?.currencyId){
      return responseHandler(res, 400, 'Payment currency is not set. Please contact support.')
    }

    // Order
    const order = await Order.findById(orderId).populate("orderItems.product");
    if(!order){
      return responseHandler(res, 404, 'Order not found.')
    }

    // Options
    const options = {
      amount: order.pricing.total * 100,
      currency: currency,
      receipt: order._id.toString()
    }

    // Razorpay Order
    const razorpayOrder = await razorpay.orders.create(options)


    return responseHandler(res, 200, 'Razorpay checkout session created successfully.', {
      key: process.env.RAZORPAY_KEY_ID,
      orderId: razorpayOrder.id,
      amount: razorpayOrder.amount,
      currency: razorpayOrder.currency,
      dbOrderId: order._id,
      storeName: process.env.WEBSITE_NAME
    })
  }catch(error){
    return responseHandler(res, 500, 'Internal server error.', null, error)
  }
}

// Razorpay Payment Verify
export const razorpayPaymentVerify = async (req, res)=>{
  try{
    // Data From Body
    const {razorpay_order_id, razorpay_payment_id, razorpay_signature, dbOrderId} = req.body

    // Validate
    if(!razorpay_order_id || !razorpay_payment_id || !razorpay_signature || !dbOrderId){
      return responseHandler(res, 400, "Missing payment verification data.");
    }

    // Find order
    const order = await Order.findById(dbOrderId)
    .populate('orderItems.product')
    if(!order){
      return responseHandler(res, 404, "Order not found");
    }

    // Create Expected Signature
    const body = razorpay_order_id + "|" + razorpay_payment_id
    const expextedSignature = crypto
    .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
    .update(body.toString())
    .digest('hex')

    // Is Authentic
    const isAuthentic = expextedSignature === razorpay_signature
    if(!isAuthentic){

      const templatePath = path.join(process.cwd(), "templates", "paymentFailed.html");
      let template = fs.readFileSync(templatePath, "utf-8");

      const receiver = order.shippingAddress.email;
      const subject = `Payment Failed for Order #${order._id.toString()}`;

      const text = `
        Hi ${order.shippingAddress.fullName},

        Your payment for Order ${order._id.toString()} has failed.

        Please try again or use another payment method.

        - ${process.env.WEBSITE_NAME}
      `;

      const html = template
        .replace(/{{name}}/g, order.shippingAddress.fullName)
        .replace(/{{order_id}}/g, order._id.toString())
        .replace(/{{year}}/g, new Date().getFullYear())
        .replace(/{{site_name}}/g, process.env.WEBSITE_NAME);

      await sendMail(receiver, subject, text, html);



      return responseHandler(res, 400, "Payment verification failed.");
    }

    // update order
    order.payment.status = "paid";
    order.payment.transactionId = razorpay_payment_id;
    order.orderStatus = "processing";
    await order.save();

    // UPDATE INVENTORY
    await updateInventory(order)

    // Currency
    const currency = await StoreSettings.findOne()
    .populate('currencyId')

      
    // Send Order Email
    const productHtml = generateProductsHTML(order?.orderItems, currency?.currencyId.symbol)
      
    let template = path.join(process.cwd(), 'templates', 'paymentSuccess.html')
    template = fs.readFileSync(template, 'utf-8')
      
      
    // Email Data
    const receiver = order?.shippingAddress?.email
    const subject = `Payment Successful for Order #${order._id.toString()}`
    const text = `
      Hi ${order.shippingAddress.fullName},

      Great news! 🎉

      Your payment has been successfully completed.

      Order ID: ${order._id}
      Transaction ID: ${order?.payment?.transactionId}
      Date: ${new Date(order.createdAt).toLocaleDateString()}
      Payment Method: ${order.payment.method}

      Total Paid: $${order.pricing.total.toFixed(2)}

      Your order is now being processed and will be shipped soon.

      Shipping Address:
      ${order.shippingAddress.streetAddress},
      ${order.shippingAddress.city},
      ${order.shippingAddress.state}

      We’ll notify you once your order is on the way.

      Thank you for shopping with us!

      - ${process.env.WEBSITE_NAME}
    `;
      
    const finalHtml = template
    .replace(/{{currency}}/g, currency?.currencyId.symbol)
    .replace('{{name}}', order?.shippingAddress?.fullName)
    .replace('{{order_id}}', order?._id?.toString())
    .replace('{{date}}', new Date(order?.createdAt).toLocaleDateString())
    .replace('{{payment_method}}', order?.payment?.method)
    .replace('{{transaction_id}}', order?.payment?.transactionId)
    .replace('{{products}}', productHtml)
    .replace('{{subtotal}}', order?.pricing?.subtotal)
    .replace('{{tax}}', order?.pricing?.tax)
    .replace('{{shipping}}', order?.pricing?.shipping)
    .replace('{{discount}}', order?.pricing?.discount)
    .replace('{{total}}', order?.pricing?.total)
    .replace('{{address}}', `${order?.shippingAddress?.streetAddress}, ${order?.shippingAddress?.city}, ${order?.shippingAddress?.state}`)
    .replace('{{year}}', new Date().getFullYear())
    .replace(/{{site_name}}/g, process.env.WEBSITE_NAME)
      
    // Send Mail
    await sendMail(receiver, subject, text, finalHtml)


    return responseHandler(res, 200, "Payment verified successfully", {
      success: true
    });
  }catch(error){
    return responseHandler(res, 500, 'Internal server error.', null, error)
  }
}



