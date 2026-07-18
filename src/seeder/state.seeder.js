import { connectDB } from "../config/db.js"
import states from "../data/states.js"
import State from "../models/state.model.js"

const seedStates = async ()=>{
    try{
        // Connect DB
        await connectDB()

        // Delete Prev
        await State.deleteMany()

        // Upload Many
        await State.insertMany(states)

        console.log("States seeded")
        process.exit();
    }catch(error){
        console.error(error)
        process.exit(1)
    }
}

seedStates()