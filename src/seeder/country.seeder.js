import { connectDB } from "../config/db.js"
import countries from "../data/countries.js"
import Country from "../models/country.model.js"

const seedCountries = async ()=>{
    try{
        // Connect DB
        await connectDB()

        // Delete Pred Countries
        await Country.deleteMany()

        // Upload Countries
        await Country.insertMany(countries)

        console.log("Countries seeded");
        process.exit();
    }catch(error){
        console.error(error)
        process.exit(1)
    }
}

seedCountries()