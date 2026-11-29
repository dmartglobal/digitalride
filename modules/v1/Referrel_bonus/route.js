const express = require("express");
const common = require('../../../config/common');
const Service = require('./service');
const Validator = require("Validator");
const {validationFailure} = require("../../../helper/validation_failure");
const router = express.Router();
const {t} = require('localizify');


router.post('/referral_bonuses', async (req,res)=>{
    common.decryption(req.body, async request => {
        await Service.referrel_bonus((referral, msg, code)=>{
            if(referral){
                const fullResponse = {
                    code: code,
                    message: msg,
                    data: referral,
                }
                common.encryption(fullResponse, async (response)=>{
                    res.status(201);
                    res.json(response);
                })
            } else{
                common.encryption(referral, async (response)=>{
                    res.status(404);
                    res.json(response);
                })
            }
        });
    });
});

router.post('/wallet_amount_add', async (req,res)=>{
    common.decryption(req.body, async request => {
        await Service.wallet_amount_add((wallet, msg, code)=>{
            if(wallet){
                const fullResponse = {
                    code: code,
                    message: msg,
                    data: wallet,
                }
                common.encryption(fullResponse, async (response)=>{
                    res.status(201);
                    res.json(response);
                })
            } else{
                common.encryption(wallet, async (response)=>{
                    res.status(404);
                    res.json(response);
                })
            }
        });
    });
});

router.post('/update_campaign_wallet', async (req,res)=>{
    common.decryption(req.body, async request => {
        await Service.update_campaign_wallet((campaignWallet, msg, code)=>{
            if(campaignWallet){
                const fullResponse = {
                    code: code,
                    message: msg,
                    data: campaignWallet,
                }
                common.encryption(fullResponse, async (response)=>{
                    res.status(201);
                    res.json(response);
                })
            } else{
                common.encryption(campaignWallet, async (response)=>{
                    res.status(404);
                    res.json(response);
                })
            }
        });
    });
});


module.exports = router;