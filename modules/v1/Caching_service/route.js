const express = require("express");
const common = require('../../../config/common');
const Service = require('./service');
const Validator = require("Validator");
const {validationFailure} = require("../../../helper/validation_failure");
const router = express.Router();
const {t} = require('localizify');


router.post('/save-token', async (req,res)=>{
    common.decryption(req.body, async request => {
        await Service.save_token((vehicle, msg, code)=>{
            if(vehicle){
                const fullResponse = {
                    code: code,
                    message: msg,
                    data: vehicle,
                }
                common.encryption(fullResponse, async (response)=>{
                    res.status(201);
                    res.json(response);
                })
            } else{
                common.encryption(vehicle, async (response)=>{
                    res.status(404);
                    res.json(response);
                })
            }
        });
    });
});

router.post('/save-h3-resolution-key', async (req,res)=>{
    common.decryption(req.body, async request => {
        await Service.save_for_h3_resolution((h3_resolution, msg, code)=>{
            if(h3_resolution){
                const fullResponse = {
                    code: code,
                    message: msg,
                    data: h3_resolution,
                }
                common.encryption(fullResponse, async (response)=>{
                    res.status(201);
                    res.json(response);
                })
            } else{
                common.encryption(vehicle, async (response)=>{
                    res.status(404);
                    res.json(response);
                })
            }
        });
    });
});

router.post('/save-h3-resolution-value', async (req,res)=>{
    common.decryption(req.body, async request => {
        await Service.save_for_h3_resolution_for_value((h3_resolution, msg, code)=>{
            if(h3_resolution){
                const fullResponse = {
                    code: code,
                    message: msg,
                    data: h3_resolution,
                }
                common.encryption(fullResponse, async (response)=>{
                    res.status(201);
                    res.json(response);
                })
            } else{
                common.encryption(vehicle, async (response)=>{
                    res.status(404);
                    res.json(response);
                })
            }
        });
    });
});

router.post('/get_current_promotions_home_pages_admin', async (req,res)=>{
    common.decryption(req.body, async request => {
        await Service.home_page_promotion((home_promotion, msg, code)=>{
            if(home_promotion){
                const fullResponse = {
                    code: code,
                    message: msg,
                    data: home_promotion,
                }
                common.encryption(fullResponse, async (response)=>{
                    res.status(201);
                    res.json(response);
                })
            } else{
                common.encryption(home_promotion, async (response)=>{
                    res.status(404);
                    res.json(response);
                })
            }
        });
    });
});

router.post('/app_notification_admin', async (req,res)=>{
    common.decryption(req.body, async request => {
        await Service.notification_and_advert((home_promotion, msg, code)=>{
            if(home_promotion){
                const fullResponse = {
                    code: code,
                    message: msg,
                    data: home_promotion,
                }
                common.encryption(fullResponse, async (response)=>{
                    res.status(201);
                    res.json(response);
                })
            } else{
                common.encryption(home_promotion, async (response)=>{
                    res.status(404);
                    res.json(response);
                })
            }
        });
    });
});

/* Update Surge Value */
router.post("/surge", function(req,res){
    common.decryption(req.body,function(request){
        var rules = {
            surge: 'required'
        }
        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages);
        if (v.fails()) {
            validationFailure(v, res);
        }
        else{
            Service.surge(request,function(response,msg,code){
                response_data = {
                    code: code,
                    message: msg,
                    data: response,
                };
                common.encryption(response_data,function(response){
                    res.status(200);
                    res.json(response);
                })
            });
        }
    });
});

/* Update Surge Value */
router.post("/driver_comission", function(req,res){
    common.decryption(req.body,function(request){
        var rules = {
            parent_id: 'required'
        }
        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages);
        if (v.fails()) {
            validationFailure(v, res);
        }
        else{
            Service.save_driver_comission(request,function(response,msg,code){
                response_data = {
                    code: code,
                    message: msg,
                    data: response,
                };
                common.encryption(response_data,function(response){
                    res.status(200);
                    res.json(response);
                })
            });
        }
    });
});

module.exports = router;