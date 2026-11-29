const {apiCall} = require("../../../helper/api_call_helper");
const {getDriverAvailibility, getDriverTotalLoginDataWithSumOfRide} = require("./model");
var dateFormat = require('dateformat');
exports.getDriverList = async (req, callback) =>{
    try{
        for (var d = new Date(2021, 9, 15); d <= new Date(2021, 10, 15); d.setDate(d.getDate() + 1)) {
            
            console.log(d.toISOString().slice(0, 10));
            
        }
        await getDriverAvailibility('2021-09-15', drivers => {
            if(drivers.length>0){
                callback(drivers, 'Driver list found successfully for given date', 1);
            }else{
                callback(null,'Driver list not found for given date', 2);
            }
        });
    } catch (err){
        console.log(err.message);
        return {errorMessage: err.message};
    }
}

exports.getTotalDriverList = async(callback) =>{
    try{
        await getDriverTotalLoginDataWithSumOfRide(drivers => {
            if(drivers.length > 0){
                callback(drivers, 'Driver list found successfully for given date', 1);
            }else{
                callback(null,'Driver list not found for given date', 2);
            }
        })
    }catch (err){
        console.log(err.message);
        return {errorMessage: err.message};
    }
}

