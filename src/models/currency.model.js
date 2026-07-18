import mongoose from "mongoose";


const currencySchema = new mongoose.Schema({

  code: {type: String, unique: true},

  name: {type: String},

  symbol: {type: String},

  country: {type: String}

}, {timestamps: true});


const Currency = mongoose.model("Currency", currencySchema);
export default Currency;