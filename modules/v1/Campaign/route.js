const express = require("express");
const {getDriverList, getTotalDriverList} = require("./campaign_service");
const common = require('../../../config/common');
const router = express.Router();


router.post('/get-driver', async (req,res)=>{
    common.decryption(req.body, async request => {
        await getDriverList(request, (driverList, msg, code)=>{
            if(driverList){
                const fullResponse = {
                    code: code,
                    message: msg,
                    data: driverList,
                }
                common.encryption(fullResponse, async (response)=>{
                    res.status(201);
                    res.json(response);
                })
            } else{
                common.encryption(driverList, async (response)=>{
                    res.status(404);
                    res.json(response);
                })
            }
        });
        });
});

router.post('/get-total-driver', async (req,res)=>{
    common.decryption(req.body, async request => {
        await getTotalDriverList((totalDriverList, msg, code)=>{
            if(totalDriverList){
                const fullResponse = {
                    code: code,
                    message: msg,
                    data: totalDriverList,
                }
                common.encryption(fullResponse, async (response)=>{
                    res.status(201);
                    res.json(response);
                })
            } else{
                common.encryption(driverList, async (response)=>{
                    res.status(404);
                    res.json(response);
                })
            }
        });
    });
});



module.exports = router;