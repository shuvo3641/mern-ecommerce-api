import { connectDB } from "../config/db.js"
import currencies from "../data/currencies.js"
import Currency from "../models/currency.model.js"

const seedCurrencies = async ()=>{
    try{
        // Connect DB
        await connectDB()

        // Delete Prev
        await Currency.deleteMany()

        // Add Currencies
        await Currency.insertMany(currencies)

        console.log("Currencies seeded");
        process.exit();
    }catch(error){
        console.error(error)
        process.exit(1)
    }
}

seedCurrencies()