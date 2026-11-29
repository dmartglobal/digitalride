const axios = require("axios");
const {driverTransaction, allDriverTransaction, findBankInfoOfDriver} = require("./model");
const {apiCall} = require("../../../../helper/api_call_helper");
const baseUrl = process.env.BASE_URL;

exports.grantToken = async (req) =>{
    try{
        const urlEndpoint = 'token/grant'
        const fullUrl = baseUrl + urlEndpoint;
        const header = {
                    username: process.env.BKASH_USERNAME,
                    password: process.env.BKASH_PASSWORD,
                }
        const token = await apiCall('post', fullUrl, req, header, 'grantToken');
        return token.data;
    } catch (err){
        return {
            error: err.response.data.message
        };
    }
}

exports.drlBalance = async () =>{
    try{
        const urlEndpoint = 'payment/organizationBalance'
        const fullUrl = baseUrl + urlEndpoint;
        const tokenUrl = 'token/grant';
        const fullTokenUrl = baseUrl + tokenUrl;
        let token;
        const data = {
            app_key:process.env.BKASH_APP_KEY,
            app_secret:process.env.BKASH_APP_SECRET
        };
        const header = {
            username: process.env.BKASH_USERNAME,
            password: process.env.BKASH_PASSWORD,
        }
        token = await apiCall('post', fullTokenUrl, data, header,  'b2cPayment');
         let headerValue = {
            Authorization: token.data.id_token,
            'X-APP-Key': process.env.BKASH_APP_KEY,
        }
        const balance = await apiCall('get', fullUrl, null, headerValue, 'drlBalance');
        if(balance.data.errorCode){
            return { data: balance.data.errorMessage, msg: "B2C Transaction has Failed", code: 0};
        } else{
            return { data: balance.data, msg:"B2C Transaction has Completed", code: 1};
        }
    } catch (err){
        return {
            error: err.response.data.message
        };
    }
}

exports.intraAccountTransfer = async (req, header) =>{
    try{
        const urlEndpoint = 'payment/intraAccountTransfer'
        const fullUrl = baseUrl + urlEndpoint;
        const tokenUrl = 'token/grant';
        const fullTokenUrl = baseUrl + tokenUrl;
        let token;
        let headerValue = {
            Authorization: header.authorization,
            'X-APP-Key': header['bkash-app-key']
        }
        if(!header.authorization && !header['X-APP-Key']){
            const data = {
                app_key:process.env.BKASH_APP_KEY,
                app_secret:process.env.BKASH_APP_SECRET
            };
            const header = {
                username: process.env.BKASH_USERNAME,
                password: process.env.BKASH_PASSWORD,
            }
            token = await apiCall('post', fullTokenUrl, data, header,  'b2cPayment');
            headerValue = {
                Authorization: token.data.id_token,
                'X-APP-Key': process.env.BKASH_APP_KEY,
            }

        }
        const balance = await apiCall('post', fullUrl, req, headerValue, 'intraAccountTransfer');
        if(balance.data.errorCode){
            return { data: balance.data.errorMessage, msg: "B2C Transaction has Failed", code: 0};
        } else{
            return { data: balance.data, msg:"B2C Transaction has Completed", code: 1};
        }
    } catch (err){
        return {
            error: err.response.data.message
        };
    }
}

exports.b2cPayment = async (req, header, callback) =>{
    try{
        const urlEndpoint = 'payment/b2cPayment';
        const tokenUrl = 'token/grant';
        const fullUrl = baseUrl + urlEndpoint;
        const fullTokenUrl = baseUrl + tokenUrl;
        let token;
        let headerValue;
        headerValue = {
            Authorization: header.authorization,
            'X-APP-Key': header['bkash-app-key']
        }
        if(!header.authorization && !header['X-APP-Key']){
            const data = {
                    app_key:process.env.BKASH_APP_KEY,
                    app_secret:process.env.BKASH_APP_SECRET
                };
            const header = {
                username: process.env.BKASH_USERNAME,
                password: process.env.BKASH_PASSWORD,
            }
            token = await apiCall('post', fullTokenUrl, data, header,  'b2cPayment');
            headerValue = {
                Authorization: token.data.id_token,
                'X-APP-Key': process.env.BKASH_APP_KEY,
            }

        }
        await findBankInfoOfDriver(req.driver_id, async (result)=> {
            let generatedMerchantInvoiceNumber= "DRL" + (new Date().getTime() + result).toString() ;
            req.amount = Math.abs(req.amount).toFixed(2);
            const body = {
                ...req,
                currency: 'BDT',
                merchantInvoiceNumber: generatedMerchantInvoiceNumber,
                receiverMSISDN: result,
            }
            delete body.driver_id;
            delete body.reason;
            delete body.reference_id;
            delete body.admin_id;
            delete body.promotion_disburse;

            const balance = await apiCall('post', fullUrl, body, headerValue, 'b2cPayment');

            if(balance){
                if(balance.data.errorCode){
                    callback(balance.data.errorMessage, "B2C Transaction has Failed", 0);
                } else{
                    await driverTransaction(req, balance.data, generatedMerchantInvoiceNumber, 'bkash', 'Disburse');
                    callback(balance.data, "B2C Transaction has Completed", 1);
                }
            }else{
                callback(null,"error occurred when calling the Bkash api", 0);
            }
        })
    } catch (err){
        callback(null,err.response.data.message, 0);
    }
}

exports.transactionDetails = async (req, header) =>{
    try{
        const urlEndpoint = 'payment/search/'
        const fullUrl = baseUrl + urlEndpoint + req.transaction_id;
        const headerValue = {
            Authorization: header.authorization,
            'X-APP-Key': header['bkash-app-key']
        }
        const balance = await apiCall('get', fullUrl, null, headerValue, 'transactionDetails');
        return balance.data;
    } catch (err){
        return {
            error: err.response.data.message
        };
    }
}

exports.transactionDetailsDriver = async (req, header, callback) => {
    try{
        let transactionDetailsArray = [];
            await allDriverTransaction(req.driver_id, async result=>{
                await Promise.all(
                    result.map(async value => {
                        const urlEndpoint = 'payment/search/'
                        const tokenUrl = 'token/grant';
                        const fullUrl = baseUrl + urlEndpoint + value.trx_id;
                        const fullTokenUrl = baseUrl + tokenUrl;
                        let token;
                        let headerValue;
                        headerValue = {
                            Authorization: header.authorization,
                            'X-APP-Key': header['bkash-app-key']
                        }
                        if(!header.authorization && !header['X-APP-Key']){
                            const data = {
                                app_key:process.env.BKASH_APP_KEY,
                                app_secret:process.env.BKASH_APP_SECRET,
                            };
                            const header = {
                                username: process.env.BKASH_USERNAME,
                                password: process.env.BKASH_PASSWORD,
                            }
                            token = await apiCall('post', fullTokenUrl, data, header,  'b2cPayment');
                            headerValue = {
                                Authorization: token.data.id_token,
                                'X-APP-Key': process.env.BKASH_APP_KEY,
                            }

                        }
                        const balance = await apiCall('get', fullUrl,null, headerValue, 'transactionDetailsDriver')
                        transactionDetailsArray.push(balance.data);
                    })
                )
                callback(transactionDetailsArray);
            });
    } catch (err){
        console.log('error initiated');
        return {
            error: err.response.data.message
        };
    }
}
