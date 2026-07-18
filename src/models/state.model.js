import mongoose from "mongoose";

const stateSchema = new mongoose.Schema({

    _id: {type: String, required: true},

    name: {type: String, required: true, trim: true},

    countryId: {type: String, required: true,ref: "Country"},

  },
  {
    _id: false,
    timestamps: true,
  }
);

const State = mongoose.model("State", stateSchema);
export default State;