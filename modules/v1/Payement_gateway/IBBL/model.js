const con = require('../../../../config/database');

exports.transactionRideStatus = (rideID,paymentType,gateway, transactionId, transactionStatus)=>{
    const params = {
        payment_type: paymentType,
        gateway: gateway,
        transaction_id: transactionId,
        transaction_status: transactionStatus
    };
    const updateQuery = "UPDATE tbl_ride SET ? WHERE id="+rideID;
    con.query(updateQuery, params, (err)=>{
        if(!err){
            console.log("Transaction data updated in ride table");
        }
    });
}

exports.transactionToken = (rideId, token)=>{
    con.query(("UPDATE tbl_ride SET IBBL_token ='"+token+"' WHERE id="+ rideId), (err)=>{
        if(!err){
            console.log("Transaction token updated in ride table");
        }
    });
}

exports.getIBBLToken = (rideId, callback) => {
    const selectQuery = "SELECT IBBL_token from tbl_ride WHERE id='"+rideId+"'";
    con.query(selectQuery, (err, token)=>{
        callback(token);
    })
}