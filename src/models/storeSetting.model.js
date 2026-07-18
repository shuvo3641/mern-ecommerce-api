import mongoose from "mongoose";

const storeSettingsSchema = new mongoose.Schema({

    tax: {type: Number, required: true, min: 0, default: 0,},

    currencyId: {type: mongoose.Schema.Types.ObjectId, required: true, ref: "Currency"}

  }, {timestamps: true});

const StoreSettings = mongoose.model("Store_settings", storeSettingsSchema);
export default StoreSettings;