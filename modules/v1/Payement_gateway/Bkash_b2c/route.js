const express = require('express');
const common = require("../../../../config/common");
const {grantToken, drlBalance, intraAccountTransfer, b2cPayment, transactionDetails, transactionDetailsDriver} = require("./service");
const router = express.Router();

router.post('/grant-token', async (req,res)=>{
    common.decryption(req.body, async request => {
        req.setTimeout(30*1000);
        const token = await grantToken(request);
        if(token){
            common.encryption(token, async (response)=>{
                res.status(201);
                res.json(response);
            })
        }else{
            common.encryption(token, async (response)=>{
                res.status(404);
                res.json(response);
            })
        }
    })

});

router.get('/drl-balance', async (req,res)=>{
    req.setTimeout(30*1000);
        const balance = await drlBalance();
        if(balance.code === 1){
            let response_data = {
                code : balance.code,
                message : balance.msg,
                data: balance.data
            }
            common.encryption(response_data, async (response)=>{
                res.status(200);
                res.json(response);
            })
        }else{
            let response_data = {
                code : balance.code,
                message : balance.msg,
            }
            common.encryption(response_data, async (response)=>{
                res.status(404);
                res.json(response);
            })
        }

});

router.post('/intra-account-transfer', async (req,res)=>{
    common.decryption(req.body, async request => {
        req.setTimeout(30*1000);
        const accountTransfer = await intraAccountTransfer(request, req.headers);
        if(accountTransfer.code === 1){
            let response_data = {
                code : accountTransfer.code,
                message : accountTransfer.msg,
                data: accountTransfer.data
            }
            common.encryption(response_data, async responseData=>{
                res.status(201);
                res.json(responseData);
            })
        }else{
            let response_data = {
                code : accountTransfer.code,
                message : accountTransfer.msg,
            }
            common.encryption(response_data, (responseData, msg, code)=>{
                res.status(404);
                res.json(responseData);
            })
        }
    })

});

router.post('/b2c-payment', async (req,res)=>{
    common.decryption(req.body, async request => {
        req.setTimeout(30*1000);
        await b2cPayment(request, req.headers, async (response, msg, code)=>{
            if(response){
                let response_data = {
                    code : code,
                    message : msg,
                    data: response
                }
                common.encryption(response_data, async (responseData)=>{
                    res.status(201);
                    res.json(responseData);
                })
            }else{
                let response_data = {
                    code : code,
                    message : msg,
                }
                common.encryption(response_data, (responseData, msg, code)=>{
                    res.status(404);
                    res.json(responseData);
                })
            }
        })
        });
});

router.post('/transaction-details', async (req,res)=>{
    common.decryption(req.body, async request => {
        req.setTimeout(30*1000);
        const transaction = await transactionDetails(request, req.headers);
        if (transaction) {
            common.encryption(transaction, async (response) => {
                res.status(200);
                res.json(response);
            })
        } else {
            common.encryption(transaction, async (response) => {
                res.status(404);
                res.json(response);
            })
        }
    })
});

router.post('/transaction-details-driver', async (req,res)=>{
    common.decryption(req.body, async request => {
        req.setTimeout(30*1000);
            await transactionDetailsDriver(request, req.headers, transactionDetailsData=>{
            if (transactionDetailsData) {
                common.encryption(transactionDetailsData, async (response) => {
                    res.status(200);
                    res.json(response);
                })
            } else {
                common.encryption(transactionDetailsData, async (response) => {
                    res.status(404);
                    res.json(response);
                })
            }
        });

    })
});

module.exports = router;
