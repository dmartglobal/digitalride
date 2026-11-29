const express = require("express");
const {createPayment, transactionQueryStatus, refund, transactionQueryStatusWithRideId} = require("./payment_service");
const common = require('../../../../config/common');
const path = require("path");
const globals = require('../../../../config/constants');
const app = express();
const router = express.Router();

router.post('/api/v1/ibbl-payment/payment-token', async (req,res)=>{
    common.decryption(req.body, async request => {
       const payment = await createPayment(request);
        if(payment){
            common.encryption(payment, async (response)=>{
                res.status(201);
                res.json(response);
            })
        }else{
            common.encryption(payment, async (response)=>{
                res.status(404);
                res.json(response);
            })
        }
    })

})

router.post('/api/v1/ibbl-payment/tran-query-status', async (req,res)=>{
    common.decryption(req.body, async request => {
        const queryStatus = await transactionQueryStatus(request);
        if(queryStatus){
            common.encryption(queryStatus, async (response)=>{
                res.status(201);
                res.json(response);
            })
        }else{
            common.encryption(queryStatus, async (response)=>{
                res.status(404);
                res.json(response);
            })
        }
    });

});

router.post('/api/v1/ibbl-payment/refund', async (req,res)=>{
    common.decryption(req.body, async request => {
        const ref = await refund(request);
        if(refund){
            common.encryption(ref, async (response)=>{
                res.status(201);
                res.json(response);
            })
        }else{
            common.encryption(ref, async (response)=>{
                res.status(404);
                res.json(response);
            })
        }
    });

});

app.set('view engine', 'ejs');

router.get('/ibbl-payment/success/:invoice_no', async (req,res)=>{
    res.render(path.join(__dirname+'/view/success_url.ejs'),{ globals: globals });
    const queryStatus = await transactionQueryStatusWithRideId(req);
    if(queryStatus){
        common.encryption(queryStatus, async (response)=>{
            res.status(201);
            res.json(response);
        })
    }else{
        common.encryption(queryStatus, async (response)=>{
            res.status(404);
            res.json(response);
        })
    }

});

router.get('/ibbl-payment/fail/:invoice_no', async (req,res)=>{
    res.render(path.join(__dirname+'/view/failure_url.ejs'),{ globals: globals });
});

router.get('/ibbl-payment/cancel/:invoice_no', async (req,res)=>{
    res.render(path.join(__dirname+'/view/cancel_url.ejs'),{ globals: globals });
});

module.exports = router;