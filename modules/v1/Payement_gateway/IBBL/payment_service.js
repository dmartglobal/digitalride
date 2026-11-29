const {apiCall} = require("../../../../helper/api_call_helper");
const {sha512} = require("js-sha512");
const {transactionRideStatus, transactionToken, getIBBLToken} = require("./model");
//const baseUrl = 'http://103.228.121.140/ewallet/cfpg/v1/'
const baseUrl = 'https://cellfinpay.islamibankbd.com/cfpg/v1/'

exports.createPayment = async (req) =>{
    try{
        const urlEndpoint = 'token'
        const fullUrl = baseUrl + urlEndpoint;
        const uniqueCorrelation = "DRL"+Date.now()+ Math.floor(Math.random() * 100);
        const uniqueInvoiceNo = "DRL"+ Math.floor(Math.random() * 10000000) + "-" + req.ride_id;
        const password = sha512(process.env.IBBL_PASSWORD + uniqueCorrelation);
        const body = {
            id: process.env.IBBL_MERCHANT_ID,
            password: password,
            userMobile: req.cellfinNo,
            operation: process.env.IBBL_OPERATION,
            correlationId: uniqueCorrelation,
            order: {
                amount: req.amount,
                currency: process.env.IBBL_CURRENCY,
                creationTime: new Date(),
                merchant: process.env.IBBL_MERCHANT,
                invoiceNumber: uniqueInvoiceNo
            }
        }
        const response = await apiCall('post', fullUrl, body, null,  'createPayment');
        if(response){
            await transactionToken(req.ride_id, response.data.token);
            return {
                code: 1,
                message: "Payment token generated with redirect url",
                data: response.data
            };
        }
            return {
                code: 0,
                message: "payment token generation error occurred",
            }

    } catch (err){
        console.log(err.message);
        return {errorMessage: err.message};
    }
}

exports.transactionQueryStatus = async (req)=>{
    try{
        const urlEndpoint = 'status'
            const fullUrl = baseUrl + urlEndpoint;
            const response = await apiCall('post', fullUrl, req, null,  'transactionQueryStatus');
            if(response){
                return {
                    code: 1,
                    message: "Transaction results",
                    data: response.data
                };
            }
            return {
                code: 0,
                message: "Transaction results error occurred",
            }
    }
    catch (err){
        console.log(err.message);
        return {errorMessage: err.message};
    }
}

exports.transactionQueryStatusWithRideId = async (req) =>{
    const invoiceParam = req.params.invoice_no;
    const rideId = invoiceParam.substring(invoiceParam.indexOf('-')+1);
    const password = sha512(process.env.IBBL_PASSWORD + req.query.correlationId);
        await getIBBLToken(rideId, async token =>{
            const body ={
                id: process.env.IBBL_MERCHANT_ID,
                password: password,
                operation: 'STATUS',
                token: token[0].IBBL_token,
                correlationId: req.query.correlationId,
            }
            const urlEndpoint = 'status'
            const fullUrl = baseUrl + urlEndpoint;
            const response = await apiCall('post', fullUrl, body, null,  'transactionQueryStatus');
            if(response){
                if(rideId){
                    await transactionRideStatus(rideId,'MobileBanking','IBBL', response.data.trId, response.data.status);
                }
                return {
                    code: 1,
                    message: "Transaction results",
                    data: response.data
                };
            }
            return {
                code: 0,
                message: "Transaction results error occurred",
            }
        })
}

exports.refund = async (req)=> {
    try{
        const urlEndpoint = 'refund'
        const fullUrl = baseUrl + urlEndpoint;
        const response = await apiCall('post', fullUrl, req, null,  'refund');
        if(response){
            return {
                code: 1,
                message: "Refund Successful",
                data: response.data
            };
        }
        return {
            code: 0,
            message: "Refund error occurred",
        }
    }
    catch (err){
        console.log(err.message);
        return {errorMessage: err.message};
    }
}