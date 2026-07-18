import mongoose from "mongoose";

const productSchema = new mongoose.Schema({

    name: {type: String, required: true, trim: true},

    slug: {type: String, required: true, unique: true, lowercase: true,  trim: true},

    image: {

      url: {type: String, default: ''},

      altTag: {type: String, default: ''}

    },

    gallery: [{

      url: {type: String, default: ''},

      altTag: {type: String, default: ''}

    }],

    shortDescription: {type: String, default: ''},

    description: {type: String, default: ''},

    type: {type: String, enum: ['simple', 'variable'], required: true},

    general: {

      regularPrice: {type: Number, default: null},

      salePrice: {type: Number, default: null},

      saleStartDate: {type: Date, default: null},

      saleEndDate: {type: Date, default: null}

    },
    
    inventory: {

      sku: {type: String, required: true, unique: true},

      quantity: {type: Number, required: true},

      lowStockThreshold: {type: Number, required: true}

    },

    shipping: {

      weight: {type: Number},

      width: {type: Number},

      height: {type: Number},

      length: {type: Number},

      class: {type: mongoose.Schema.Types.ObjectId, ref: 'ShippingClass', default: null}

    },

    categories: [{type: mongoose.Schema.Types.ObjectId, ref: "Category"}],

    tags: [{type: mongoose.Schema.Types.ObjectId, ref: "Tag"}],

    brand: {type: mongoose.Schema.Types.ObjectId, ref: "Brand"},

    attributes: [{

      attribute: {type: mongoose.Schema.Types.ObjectId, ref: "Attribute"},

      values: [{type: mongoose.Schema.Types.ObjectId, ref: "AttributeValue"}]

    }],

    // variations: [{type: mongoose.Schema.Types.ObjectId, ref: "Variation"}],

    relatedProducts: [{type: mongoose.Schema.Types.ObjectId, ref: "Product"}],

    isFeatured: {type: Boolean, default: false},

    status: {type: String, enum: ['drafted', 'published']}

  }, {timestamps: true});

const Product = mongoose.model('Product', productSchema);
export default Product;