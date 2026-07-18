import Banner from "../models/banner.model.js"
import BannerSlider from "../models/bannerSlider.model.js"
import Blog from "../models/blog.model.js"
import Category from "../models/category.model.js"
import HeroCarousel from "../models/heroCarousel.model.js"
import Product from "../models/product.model.js"
import Review from "../models/review.model.js"
import Variation from "../models/variation.model.js"
import { responseHandler } from "../utils/responseHandler.js"



// Get Home Data
export const getHomeData = async (req, res)=>{
    const now = new Date()
    try{
        // Hero Sliders
        const heroSliders = await HeroCarousel.find({status: 'active'})
        .populate('linkId')
        .sort({createdAt: -1})

        
        // Featured Categories
        const featuredCategories = await Category.find({
            isActive: true,
            isFeatured: true
        }).sort({name: 1})


        // Featured Products
        const featuredProducts = await Product.find({
            status: 'published',
            isFeatured: true
        })
        .populate('categories')
        .sort({createdAt: -1})
        const fProductWithVariations = await Promise.all(
            featuredProducts?.map(async (item)=>{
                const variations = await Variation.find({product: item?._id})
                return{
                    ...item?.toObject(),
                    variations
                }
            })
        )
        const fProductsWithReviews = await Promise.all(
            fProductWithVariations?.map(async (item)=>{
                const reviews = await Review.find({product: item?._id, status: 'approved'}) || []
                const ratingsSum = reviews?.reduce((sum, item)=>sum + item?.rating, 0) || 0
                const averageRating = reviews?.length > 0 ? ratingsSum / reviews?.length : 0
                return {
                    ...item,
                    averageRating
                }
            })
        )


        // Banner Slider
        const bannerSliders = await BannerSlider.find({status: 'active'})
        .populate('linkId')
        .sort({createdAt: -1})


        // Highlighted Products
        const highlightSlugs = ['electronics', 'fashion', 'home-kitchen'];
        const highlitedCategories = await Category.find({
            slug: {$in: highlightSlugs},
            isActive: true
        })
        const productsOfHighlightedCategories = await Promise.all(
            highlitedCategories?.map(async (c)=>{
                const products = await Product.find({
                    categories: c?._id,
                    status: 'published'
                }).limit(6).sort({createdAt: -1})
                return {
                    title: c?.name,
                    products
                }
            })
        )
        const highlightedProductsWithVariations = await Promise.all(
            productsOfHighlightedCategories?.map(async (c)=>{
                const productWithVariations = await Promise.all(
                    c?.products.map(async (p)=>{
                        const variations = await Variation.find({product: p._id})
                        return {
                            ...p?.toObject(),
                            variations
                        }
                    })
                )
                return {
                    ...c,
                    products: productWithVariations
                }
            })
        )
        const highlightedProductsWithAverageRatings = await Promise.all(
           highlightedProductsWithVariations?.map(async (c)=>{
                const productWithReviews = await Promise.all(
                    c?.products.map(async (p)=>{
                        const reviews = await Review.find({product: p._id, status: 'approved'})
                        const totalRating = reviews?.reduce((sum, item)=>sum + (item?.rating || 0), 0)
                        const avg = reviews?.length > 0 ? totalRating / reviews?.length : 0
                        return {
                            ...p,
                            averageRating: Number(avg.toFixed(1))
                        }
                    })
                )
                return {
                    ...c,
                    products: productWithReviews
                }
            })
        )


        // New Arrival Products
        const newArrivalsProducts = await Product.find({
            status: 'published'
        })
        .populate({
            path: 'tags',
            match: { slug: 'new-arrival' } // 🔥 filter here
        })
        .populate('categories')
        .sort({ createdAt: -1 });
        const filteredNewArrivals = newArrivalsProducts.filter((product)=>product.tags && product.tags.length > 0);
        const naProductWithVariations = await Promise.all(
            filteredNewArrivals.map(async (item)=>{
                const variations = await Variation.find({ product: item._id });
                return {
                    ...item.toObject(),
                    variations
                };
            })
        );
        const naProductsWithReviews = await Promise.all(
            naProductWithVariations.map(async (item) => {
                const reviews = await Review.find({
                    product: item._id,
                    status: 'approved'
                }) || [];

                const ratingsSum = reviews.reduce((sum, r) => sum + (r.rating || 0), 0);

                const averageRating = reviews.length > 0 ? ratingsSum / reviews.length : 0;

                return {
                    ...item,
                    averageRating: Number(averageRating.toFixed(1))
                };
            })
        );
        

        // Promo Banner
        const promoBanners = await Banner.find({status: 'active'})
        .populate('linkId')


        // On Sale Products
        const onSaleProductsRaw = await Product.find({
            status: 'published'
        })
        .populate('categories')
        .sort({ createdAt: -1 });
        const onSaleWithVariations = await Promise.all(
            onSaleProductsRaw.map(async (item)=>{
                const variations = await Variation.find({product: item._id});
                return {
                    ...item.toObject(),
                    variations
                };
            })
        );
        const onSaleFiltered = onSaleWithVariations.filter((product)=>{
            // SIMPLE PRODUCT
            if(product.type === "simple"){
                const g = product.general;

                if(!g?.salePrice) return false;

                const start = g.saleStartDate;
                const end = g.saleEndDate;

                return(
                    (!start && !end) ||
                    (start && end && start < now && end > now) ||
                    (start && !end && start < now) ||
                    (!start && end && end > now)
                );
            }

            // VARIABLE PRODUCT
            if(product.type === "variable"){
                return product.variations.some((v)=>{
                    if(!v.salePrice) return false;

                    const start = v.saleStartDate;
                    const end = v.saleEndDate;

                    return(
                        (!start && !end) ||
                        (start && end && start < now && end > now) ||
                        (start && !end && start < now) ||
                        (!start && end && end > now)
                    );
                });
            }

            return false;
        }).slice(0, 16);
        const onSaleProductsWithRatings = await Promise.all(
            onSaleFiltered.map(async (item)=>{
                const reviews = await Review.find({
                    product: item._id,
                    status: 'approved'
                }) || [];

                const ratingsSum = reviews.reduce(
                    (sum, r) => sum + (r.rating || 0),
                    0
                );

                const averageRating = reviews.length > 0 ? ratingsSum / reviews.length : 0;

                return {
                    ...item,
                    averageRating: Number(averageRating.toFixed(1))
                };
            })
        );

        
        // Blogs
        const latestBlogs = await Blog.find({status: 'published'})
        .sort({createdAt: -1})
        .limit(10)


        return responseHandler(res, 200, 'Home page data fetched successfully.', {
            heroSliders,
            featuredCategories,
            featuredProducts: fProductsWithReviews,
            bannerSliders,
            newArrivalProducts: naProductsWithReviews,
            promoBanners,
            highlightedProducts: highlightedProductsWithAverageRatings,
            onSaleProducts: onSaleProductsWithRatings,
            latestBlogs
        })
    }catch(error){
        return responseHandler(res, 500, 'Internal server error.', null, error)
    }
}