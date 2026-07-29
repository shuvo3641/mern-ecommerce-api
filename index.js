import express from 'express'
import dotenv from 'dotenv'
import cors from 'cors'
import cookieParser from 'cookie-parser'
import { connectDB } from './src/config/db.js'

// Configure Dotenv
dotenv.config()

// Port
const port = process.env.PORT || 5000

// App Instance
const app = express()

// Default Middlewares
app.set("trust proxy", 1);
app.use(express.urlencoded({extended: true}))
app.use(express.json())
app.use(cookieParser())
app.use(cors({
    origin: process.env.CLIENT_URL,
    credentials: true
}))



/* =========
ADMIN ROUTES
========= */

// Auth Routes
import authRoutes from './src/routes/auth.route.js'
app.use('/api/v1/auth', authRoutes)

// User Routes
import userRoutes from './src/routes/user.route.js'
app.use('/api/v1/users', userRoutes)

// Categories Routes
import categoriesRoutes from './src/routes/category.route.js'
app.use('/api/v1/categories', categoriesRoutes)

// Brands Routes
import brandsRoutes from './src/routes/brand.route.js'
app.use('/api/v1/brands', brandsRoutes)

// Tags Routes
import tagsRoutes from './src/routes/tag.route.js'
app.use('/api/v1/tags', tagsRoutes)

// Attributs Routes
import attributesRoutes from './src/routes/attribute.route.js'
app.use('/api/v1/attributes', attributesRoutes)

// Attribut Values Routes
import attributeValuesRoutes from './src/routes/attributeValue.route.js'
app.use('/api/v1/attribute/values', attributeValuesRoutes)

// Store Settings Routes
import storeSettingsRoutes from "./src/routes/storeSetting.route.js";
app.use("/api/v1/settings/store", storeSettingsRoutes);

// Currency Routes
import currencyRoutes from './src/routes/currency.route.js';
app.use('/api/v1/currencies', currencyRoutes);

// Countries Routes
import countryRoutes from './src/routes/country.route.js';
app.use('/api/v1/countries', countryRoutes);

// Shipping Classes Routes
import shippingClassesRoutes from './src/routes/shippingClass.route.js';
app.use('/api/v1/shipping/classes', shippingClassesRoutes);

// Shipping Methods Routes
import shippingMethodsRoutes from './src/routes/shippingMethod.route.js';
app.use('/api/v1/shipping/methods', shippingMethodsRoutes);

// Images Routes
import imagesRoutes from './src/routes/image.route.js'
app.use('/api/v1/images', imagesRoutes);

// Products Routes
import productsRoutes from './src/routes/product.route.js'
app.use('/api/v1/products', productsRoutes)

// Reviews Routes
import reviewRoutes from './src/routes/review.route.js'
app.use('/api/v1/reviews', reviewRoutes)

// Coupons Routes
import couponRoutes from './src/routes/coupon.route.js'
app.use('/api/v1/coupons', couponRoutes)

// Blog Category Routes
import blogCategoryRoutes from './src/routes/blogCategory.route.js'
app.use('/api/v1/blog/categories', blogCategoryRoutes)

// Blog Routes
import blogRoutes from './src/routes/blog.route.js'
app.use('/api/v1/blogs', blogRoutes)

// Hero Carousel Routes
import heroCarouselRoutes from './src/routes/heroCarousel.route.js'
app.use('/api/v1/hero/carousels', heroCarouselRoutes)

// Banner Slider Routes
import bannerSliderRoutes from './src/routes/bannerSlider.route.js'
app.use('/api/v1/banner/sliders', bannerSliderRoutes)

// Banner Routes
import bannerRoutes from './src/routes/banner.route.js'
app.use('/api/v1/banners', bannerRoutes)

// App Settings Routes
import appSettingsRoutes from "./src/routes/appSetting.route.js";
app.use("/api/v1/settings/app", appSettingsRoutes);

// Contact Settings Routes
import contactSettingsRoutes from "./src/routes/contactSetting.route.js";
app.use("/api/v1/settings/contact", contactSettingsRoutes);

// Terms Settings Routes
import termsSettingsRoutes from "./src/routes/terms.route.js";
app.use("/api/v1/settings/terms", termsSettingsRoutes);

// Order Routes
import orderRoutes from "./src/routes/order.route.js";
app.use("/api/v1/orders", orderRoutes);

// Dashboard
import dashboardRoutes from './src/routes/dashboard.route.js'
app.use('/api/v1/dashboard', dashboardRoutes)

// Notification
import notificationRoutes from './src/routes/notification.route.js'
app.use('/api/v1/notifications', notificationRoutes)



/* ==========
PUBLIC ROUTES
========== */

// Category Routes
import publicCategoriesRoutes from './src/routes/public.category.route.js'
app.use('/api/v1/public/categories', publicCategoriesRoutes)

// Brand Routes
import publicBrandRoutes from './src/routes/public.brand.route.js'
app.use('/api/v1/public/brands', publicBrandRoutes)

// Tag Routes
import publicTagRoutes from './src/routes/public.tag.route.js'
app.use('/api/v1/public/tags', publicTagRoutes)

// Product Routes
import publicProductRoutes from './src/routes/public.product.route.js'
app.use('/api/v1/public/products', publicProductRoutes)

// Wishlist Routes
import wishlistRoutes from './src/routes/wishlist.route.js'
app.use('/api/v1/wishlist', wishlistRoutes)

// Cart Routes
import cartRoutes from './src/routes/cart.route.js'
app.use('/api/v1/cart', cartRoutes)

// Review Routes
import publicReviewRoutes from './src/routes/public.review.route.js'
app.use('/api/v1/public/reviews', publicReviewRoutes)

// Home Routes
import homeRoutes from './src/routes/home.route.js'
app.use('/api/v1/home', homeRoutes)

// Blog Routes
import publicBlogRoutes from './src/routes/public.blog.route.js'
app.use('/api/v1/public/blogs', publicBlogRoutes)

// Blog Category Routes
import publicBlogCategoryRoutes from './src/routes/public.blogCategory.route.js'
app.use('/api/v1/public/blog/categories', publicBlogCategoryRoutes)

// Comment Routes
import commentRoutes from './src/routes/comment.route.js'
app.use('/api/v1/comments', commentRoutes)

// Checkout Routes
import checkoutRoutes from './src/routes/checkout.route.js'
app.use('/api/v1/checkout', checkoutRoutes)

// Order Routes
import publicOrderRoutes from './src/routes/public.order.route.js'
app.use('/api/v1/public/orders', publicOrderRoutes)

// Payment Routes
import paymentRoutes from './src/routes/payment.route.js'
app.use('/api/v1/payment', paymentRoutes)





// Start Server
const startServer = async ()=>{
    try{
        // Connect MongoDB
        await connectDB()
        console.log('MongoDB connected successfully')

        // Listen App
        app.listen(port, ()=>{
            console.log(`Server is running on port ${port}`)
        })
    }catch(error){
        console.error("Server start failed:", error);
        process.exit(1);
    }
}
startServer()