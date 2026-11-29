const express = require("express");
const common = require('../../../config/common');
const service = require('./service');
const Validator = require("Validator");
const {validationFailure} = require("../../../helper/validation_failure");
const router = express.Router();
const {t} = require('localizify');
//const Parcel = require("./service");

/* add complain with document */
router.post("/add_parcel_business", function(req,res){
    var user_id = req.user_id;
    //console.log('req.body >> ', req.body);
    common.decryption(req.body,function(request){
        var rules = {
            business_name : 'required',
            business_address : 'required',
            b_latitude : 'required',
            b_longitude : 'required',
            b_phone_country_code : 'required',
            b_phone : 'required',
            b_type : 'required',
            email:'required'
        }
        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else {
            request.user_id = user_id;
            service.add_parcel_business_info(request,function(response,msg,code){
                if(response == null){
                    response_data = {
                        code: code,
                        message: msg
                    };
                    common.encryption(response_data,function(response){
                        res.status(200);
                        res.json(response);
                    })
                }
                else {
                    response_data = {
                        code: code,
                        message: msg,
                    };
                    common.encryption(response_data,function(responseData){
                        res.status(200);
                        res.json(responseData);
                    })
                }
            });
        }
    });
});


/* add parcel business outlet */
router.post("/add_parcel_business_outlet", function(req,res){
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            business_id : 'required',
            outlet_name : 'required',
            outlet_address : 'required',
            o_latitude : 'required',
            o_longitude : 'required',
        }
        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else {
            request.user_id = user_id;
            service.add_parcel_business_outlet(request,function(response,msg,code){
                if(response == null){
                    response_data = {
                        code: code,
                        message: msg
                    };
                    common.encryption(response_data,function(response){
                        res.status(200);
                        res.json(response);
                    })
                }
                else {
                    response_data = {
                        code: code,
                        message: msg,
                    };
                    common.encryption(response_data,function(responseData){
                        res.status(200);
                        res.json(responseData);
                    })
                }
            });
        }
    });
});

/* Get parcel business info */
router.get("/get_parcel_business_info", function(req,res){
    const user_id = req.user_id;
    //console.log('here >>>');
    common.decryption(req.body,function(request){
        var rules = {
        }
        const messages = {
            'required': t('required')
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else {
            service.get_parcel_business_info(user_id, function(response,msg,code){
                if(response == null){
                    response_data = {
                        code: code,
                        message: msg
                    };
                    common.encryption(response_data,function(response){
                        res.status(200);
                        res.json(response);
                    })
                }
                else {
                    response_data = {
                        code: code,
                        message: msg,
                        data: response
                    };
                    common.encryption(response_data,function(responseData){
                        res.status(200);
                        res.json(responseData);
                    })
                }
            });
        }
    });
});


/* add parcel from business */
router.post("/add_parcel_business_order", function(req,res){
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            business_id : 'required',
            customer_name : 'required',
            customer_country_code : 'required',
            customer_phone : 'required',
            delivery_address : 'required',
            delivery_latitude : 'required',
            delivery_longitude : 'required',
            amount : 'required',
            total_amount : '',
        }
        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else {
            request.user_id = user_id;
            service.add_parcel_business_order(request,function(response,msg,code){
                if(response == null){
                    response_data = {
                        code: code,
                        message: msg
                    };
                    common.encryption(response_data,function(response){
                        res.status(200);
                        res.json(response);
                    })
                }
                else {
                    response_data = {
                        code: code,
                        message: msg,
                    };
                    common.encryption(response_data,function(responseData){
                        res.status(200);
                        res.json(responseData);
                    })
                }
            });
        }
    });
});

/* corporate Parcel Order */
router.post("/corporate_place_order", function(req,res){
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            parcel_list : 'required',
        }

        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else{
            request.user_id = user_id;
            service.add_corporate_place_order(request,function(response,msg,code){
                if(response == null){
                    response_data = {
                        code: code,
                        message: msg
                    };
                    common.encryption(response_data,function(response){
                        res.status(200);
                        res.json(response);
                    })
                }
                else {
                    response_data = {
                        code: code,
                        message: msg,
                        data: response
                    };
                    common.encryption(response_data,function(responseData){
                        res.status(200);
                        res.json(responseData);
                    })
                }
            });
        }
    });
});

/* query all corporate parcel */
router.post("/my_corporate_parcel", function(req,res){  
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            page : 'required',
            status: ''
        }
        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else{
            request.user_id = user_id;
            service.get_my_parcel(request,function(response,msg,code){
                if(response == null){
                    response_data = {
                        code: code,
                        message: msg
                    };
                    common.encryption(response_data,function(response){
                        res.status(200);
                        res.json(response);
                    })
                }
                else {
                    response_data = {
                        code: code,
                        message: msg,
                        data: response
                    };
                    common.encryption(response_data,function(responseData){
                        res.status(200);
                        res.json(responseData);
                    })
                }
            });
        }
    });
});

/* query all corporate parcel */
router.post("/corporate_parcel_assign_driver", function(req,res){  
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            ride_id : 'required',
            // status: ''
        }
        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else{
            request.user_id = user_id;
            service.corporate_parcel_assign_driver(request,function(response,msg,code){
                if(response == null){
                    response_data = {
                        code: code,
                        message: msg
                    };
                    common.encryption(response_data,function(response){
                        res.status(200);
                        res.json(response);
                    })
                }
                else {
                    response_data = {
                        code: code,
                        message: msg,
                        data: response
                    };
                    common.encryption(response_data,function(responseData){
                        res.status(200);
                        res.json(responseData);
                    })
                }
            });
        }
    });
});

/* query all parcel list of driver along with status */
router.post("/driver_corporate_parcel_list", function(req,res){  
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            //ride_id : 'required',
            status: 'required',
            page: 'required',
            start_date: '',
            end_date: ''
        }
        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else{
            request.user_id = user_id;
            service.driver_corporate_parcel_list(request,function(response,msg,code){
                if(response == null){
                    response_data = {
                        code: code,
                        message: msg
                    };
                    common.encryption(response_data,function(response){
                        res.status(200);
                        res.json(response);
                    })
                }
                else {
                    response_data = {
                        code: code,
                        message: msg,
                        data: response
                    };
                    common.encryption(response_data,function(responseData){
                        res.status(200);
                        res.json(responseData);
                    })
                }
            });
        }
    });
});

/* query all parcel list of driver along with status */
router.post("/upload_bulk_corporate_parcel", function(req,res){  
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            //ride_id : 'required',
            file_name: ''
        }
        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else{
            request.user_id = user_id;
            service.upload_bulk_corporate_parcel(request,function(response,msg,code){
                if(response == null){
                    response_data = {
                        code: code,
                        message: msg
                    };
                    common.encryption(response_data,function(response){
                        res.status(200);
                        res.json(response);
                    })
                }
                else {
                    response_data = {
                        code: code,
                        message: msg,
                        data: response
                    };
                    common.encryption(response_data,function(responseData){
                        res.status(200);
                        res.json(responseData);
                    })
                }
            });
        }
    });
});

/* query all parcel list of driver along with status */
router.post("/upload_bulk_corporate_parcel_from_panel", function(req,res){  
    //var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            business_id : 'required',
            customer_id : 'required',
            security_key : 'required',
            file_name: ''
        }
        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else{
            //request.user_id = user_id;
            service.upload_bulk_corporate_parcel_from_panel(request,function(response,msg,code){
                if(response == null){
                    response_data = {
                        code: code,
                        message: msg
                    };
                    common.encryption(response_data,function(response){
                        res.status(200);
                        res.json(response);
                    })
                }
                else {
                    response_data = {
                        code: code,
                        message: msg,
                        data: response
                    };
                    common.encryption(response_data,function(responseData){
                        res.status(200);
                        res.json(responseData);
                    })
                }
            });
        }
    });
});


/* Update Parcel status */
router.put("/corporate_parcel_status_update", function(req, res){  
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            ride_id: 'required',
            current_status : 'required',
            status: 'required',
            final_detination: 'required',
            sub_n_route_id : 'required',
            otp_code : ''
        }
        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else{
            request.user_id = user_id;
            service.corporate_parcel_status_update(request,function(response,msg,code){
                if(response == null){
                    response_data = {
                        code: code,
                        message: msg
                    };
                    common.encryption(response_data,function(response){
                        res.status(200);
                        res.json(response);
                    })
                }
                else {
                    response_data = {
                        code: code,
                        message: msg,
                        data: response
                    };
                    common.encryption(response_data,function(responseData){
                        res.status(200);
                        res.json(responseData);
                    })
                }
            });
        }
    });
});


/* query all parcel list of driver along with status */
router.get("/driver_parcel_current_due", function(req,res){
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            //ride_id : 'required',
        }
        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else{
            service.driver_parcel_current_due(req, function(response,msg,code){
                if(response == null){
                    response_data = {
                        code: code,
                        message: msg
                    };
                    common.encryption(response_data,function(response){
                        res.status(200);
                        res.json(response);
                    })
                }
                else {
                    response_data = {
                        code: code,
                        message: msg,
                        data: response
                    };
                    common.encryption(response_data,function(responseData){
                        res.status(200);
                        res.json(responseData);
                    })
                }
            });
        }
    });
});


/* Update Parcel status */
router.post("/resend_corporate_parcel_otp", function(req, res){  
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            ride_id: 'required',
            final_detination: 'required',
            sub_n_route_id : 'required',
        }
        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else{
            request.user_id = user_id;
            service.resend_corporate_parcel_otp(request,function(response,msg,code){
                if(response == null){
                    response_data = {
                        code: code,
                        message: msg
                    };
                    common.encryption(response_data,function(response){
                        res.status(200);
                        res.json(response);
                    })
                }
                else {
                    response_data = {
                        code: code,
                        message: msg,
                        data: response
                    };
                    common.encryption(response_data,function(responseData){
                        res.status(200);
                        res.json(responseData);
                    })
                }
            });
        }
    });
});

/* query all parcel list of driver along with status */
router.post("/corporate_parcel_tracker", function(req,res){  
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            parcel_id : 'required',
        }
        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else{
            request.user_id = user_id;
            service.corporate_parcel_tracker(request,function(response,msg,code){
                if(response == null){
                    response_data = {
                        code: code,
                        message: msg
                    };
                    common.encryption(response_data,function(response){
                        res.status(200);
                        res.json(response);
                    })
                }
                else {
                    response_data = {
                        code: code,
                        message: msg,
                        data: response
                    };
                    common.encryption(response_data,function(responseData){
                        res.status(200);
                        res.json(responseData);
                    })
                }
            });
        }
    });
});


module.exports = router;