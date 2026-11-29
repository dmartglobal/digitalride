const con = require('../../../../config/database');

exports.findBankInfoOfDriver = async (driver_id, callback) => {
    const selectBankInfo = 'SELECT bkash_account from tbl_bankinfo where driver_id = ' + driver_id;
    con.query(selectBankInfo, (err, result, fields) => {
        if(!err)  {
            if(result.length > 0){
                callback(result[0].bkash_account);
            }else{
                callback(null,'Driver does not have a Bkash Account',0);
            }

        }
        else{
            callback(null,'System Error Occured', 0);
        }
    })
}

exports.driverTransaction = async (data, b2cData, merchantInvoiceNo,paymentMethod, payType)=>{
    const insertQuery = "INSERT INTO tbl_settlement_history SET ?";
    const selectDriverSettlement = "SELECT current_adjust_amount, last_adjust_amount FROM tbl_driver_settlement_amount WHERE driver_id= " + data.driver_id;
    const updateQuery = "UPDATE tbl_driver_settlement_amount SET ? WHERE driver_id= " + data.driver_id;
        const param = {
            user_id: data.driver_id,
            total_amount: data.amount,
            user_type: 'Admin',
            gateway: paymentMethod,
            trxID: b2cData.trxID,
            paymentID: data.reference_id,
            currency: b2cData.currency,
            transactionStatus: b2cData.transactionStatus,
            merchantInvoiceNumber: merchantInvoiceNo,
            pay_type: payType,
            admin_id: data.admin_id,
            promotion_disburse: data.promotion_disburse,
            insertdate: new Date(),
        }

        con.query(insertQuery, param, (err,result,fields)=>{
            console.log('err------->', err);
                if(!err){
                    console.log("data saved to database");
                }
            });

        if(payType==='Disburse' && data.promotion_disburse ==='Settlement'){
            con.query(selectDriverSettlement, (err, result)=>{
                const currentAdjustAmount = result[0].current_adjust_amount + parseFloat(data.amount);
                const updateParam = {
                    current_adjust_amount: currentAdjustAmount,
                    last_settlement_amount: data.amount
                }
                con.query(updateQuery, updateParam, (err, result)=>{
                    if(!err){
                        console.log('Driver settlement amount updated successfully');
                    }
                });
            })
        }
}

exports.allDriverTransaction = async (driver_id, callback) => {
    const selectQuery = "SELECT * FROM tbl_driver_transaction WHERE driver_id="+driver_id;
    con.query(selectQuery, (err, result, field)=> {
        callback(result);
    });

}
