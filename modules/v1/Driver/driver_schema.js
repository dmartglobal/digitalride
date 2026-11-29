const mongoose = require('mongoose');

const DriverOnlineSchema = mongoose.Schema({
  driver_id :Number, 
    no_of_ride : Number, 
    income : Number, 
    online_hr : Number,
    promotions_income: Number,
    operation_date: Date
});

module.exports = mongoose.model("DriverTrips", DriverOnlineSchema);