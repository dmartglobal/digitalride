var express = require('express');
var vehicle_fare_estimations = require('./vehicle_fare_estimations');
var common = require('../../../config/common');
var customer_model = require('./customer_model');
var globals = require('../../../config/constants');
var template = require('../../../config/template');
var con = require('../../../config/database');
var Validator = require('Validator');
const { t } = require('localizify');
var moment = require('moment');
var randomstring = require("randomstring");
var momentDurationFormatSetup = require("moment-duration-format");
app = express();
var router = express.Router();
var redis = require('redis');
const {validationFailure} = require("../../../helper/validation_failure");

/*for verified email and mobile for uniqueness */ 
router.post("/otp_verification",function(req,res){
    common.decryption(req.body,function(request){
        var rules = {
            country_code:'required',
            phone:'required'
        }
        const messages = {
            'email': t('email'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else{

            common.get_static_otp(request.country_code, request.phone, 'customer', function(otp_status){
                if(otp_status == 1){ //if there was entry for static OTP
                    response_data = {
                        code: '1',
                        message: t('text_driver_otp_verification_success'),
                        data:{otp:"1234"}
                    };
                    common.encryption(response_data,function(response){
                        res.status(200);
                        res.json(response);
                    });
                }else{ //for general USER
                    var otp = randomstring.generate({length: 4, charset: 'numeric'});
                    var otp = otp;
                    var otp_params = {
                        country_code: request.country_code,
                        phone: parseInt(request.phone),
                        message: "Dear Customer, "+otp+" is your one time password (OTP). Please enter the OTP to proceed. Thank you, "+globals.app_name,
                    };
                    /*Send OTP*/
                    common.send_sms(otp_params, function(otp_status){
                        //console.log(otp_status);
                        if(otp_status == true)
                        {
                            var response_data = {
                                code: '1',
                                message: t('text_customer_otp_verification_success'),
                                data: {otp: otp}
                            };
                            common.encryption(response_data,function(response){
                                res.status(200);
                                res.json(response);
                            });
                        }
                        else
                        {
                            var response_data = {
                                code: '0',
                                message: t('text_customer_sms_send_fail')
                            }; 
                            common.encryption(response_data,function(response){
                                res.status(200);
                                res.json(response);
                            });
                        }
                    }); 
                }
            });

            /*
            if(request.country_code == "+880" && request.phone == "1704782586" || 
            request.country_code == "+44" && request.phone == "07868595005" || 
            request.country_code == "+44" && request.phone == "07888848190" || 
            request.country_code == "+880" && request.phone == "1535114774" || 
            request.country_code == "+880" && request.phone == "1670207170" || 
            request.country_code == "+44" && request.phone == "07367712325" || 
            request.country_code == "+44" && request.phone == "07958001785" || 
            request.country_code == "+44" && request.phone == "07825738899" || 
            request.country_code == "+44" && request.phone == "07403223385" || 
            request.country_code == "+44" && request.phone == "07949680316" || 
            request.country_code == "+44" && request.phone == "07931318833" || 
            request.country_code == "+44" && request.phone == "07808085012" || 
            request.country_code == "+44" && request.phone == "07445171211" || 
            request.country_code == "+44" && request.phone == "07446387737" || 
            request.country_code == "+44" && request.phone == "07583081636" || 
            request.country_code == "+44" && request.phone == "07475955650" || 
            request.country_code == "+44" && request.phone == "07411119045" || 
            request.country_code == "+44" && request.phone == "07429587150"
            ){
                response_data = {
                    code: '1',
                    message: t('text_customer_otp_verification_success'),
                    data:{otp:"1234"}
                };
                common.encryption(response_data,function(response){
                    res.status(200);
                    res.json(response);
                })
            }else{
                var otp = randomstring.generate({length: 4, charset: 'numeric'});
                var otp = otp;
                var otp_params = {
                    country_code: request.country_code,
                    phone: parseInt(request.phone),
                    message: "Dear Customer, "+otp+" is your one time password (OTP). Please enter the OTP to proceed. Thank you, "+globals.app_name,
                };
                //Send OTP
                common.send_sms(otp_params, function(otp_status){
                    //console.log(otp_status);
                    if(otp_status == true)
                    {
                        var response_data = {
                            code: '1',
                            message: t('text_customer_otp_verification_success'),
                            data: {otp: otp}
                        };
                        common.encryption(response_data,function(response){
                            res.status(200);
                            res.json(response);
                        });
                    }
                    else
                    {
                        var response_data = {
                            code: '0',
                            message: t('text_customer_sms_send_fail')
                        }; 
                        common.encryption(response_data,function(response){
                            res.status(200);
                            res.json(response);
                        });
                    }
                });    
            }*/
        }    
        
    });
});

/* for vehicle list api for the driver side */
router.post("/get_vehicle_list",function(req,res){  
    common.decryption(req.body,function(request){  
        customer_model.get_vehicle_list_customer(function(response,msg,code){
            if(response == null){
                response_data = {
                    code : code,
                    message : msg
                }
                common.encryption(response_data,function(responseData){
                    res.status(200)
                    res.json(responseData)
                })
            }else{
                response_data = {
                    code : code,
                    message : msg,
                    data : response
                }
                common.encryption(response_data, function(responseData){
                    res.status(200);
                    res.json(responseData);
                })
            }
        })
    });
});

/* for verified email and mobile for uniqueness */
router.post("/verification",function(req,res){
    common.decryption(req.body,function(request){
        var rules = {
            email: '',
            phone: '',
            referral_code: ''
        }
        const messages = {
            'email': t('email'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else{
            var unique_key = {};
            if(request.email!=undefined && request.email!=''){
                unique_key.email=request.email;
            }
            if(request.phone!=undefined && request.phone!=''){
                unique_key.phone=parseInt(request.phone);
            }
            // Neither email nor phone given: there is nothing to check. Return the
            // same code/message as before without building an invalid SQL query
            // (KI-DEF-021).
            if (Object.keys(unique_key).length === 0) {
                response_data = {
                    code: '0',
                    message: t('text_user_err')
                };
                common.encryption(response_data, function (response) {
                    res.status(200);
                    res.json(response);
                });
                return;
            }
            customer_model.check_unique(unique_key,request.type,"0",function(response,msg,code){
                if (response == null) {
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
                        message: msg
                    };
                    common.encryption(response_data,function(response){
                        res.status(200);
                        res.json(response);
                    })
                }
            })    
        }
    });
});

//verify referral code
router.post("/verify_referral_code",function(req,res){
    common.decryption(req.body,function(request){
        var rules = {
            referral_code:'required',
        }
        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else{
            customer_model.verify_referral_code(request,function(response,msg,code){
                if (response == null) {
                    response_data = {
                        code: code,
                        message: msg
                    };
                    common.encryption(response_data,function(response){
                        res.status(200);
                        res.json(response);
                    })
                }else{
                    response_data = {
                        code: code,
                        message: msg,
                        data : response
                    };
                    common.encryption(response_data,function(response){
                        res.status(200);
                        res.json(response);
                    })
                }
            })    
        }
    });
});

/* for vehicle list api for the driver side */
router.post("/vehicle_fareestimation",function(req,res){
    common.decryption(req.body,function(request){  
        var rules = {            
            pickup_latitude : 'required',
            pickup_longitude : 'required',
            dropoff_latitude : 'required',
            dropoff_longitude : 'required',
            pickup_address : '',
            dropoff_address : '',
            driver_mobile: '',
            driver_mobile_countrycode:'',
            parcel_reciver_country_code : '',
            parcel_reciver_phone : '',
            parcel_weight : ''
        }
        const messages = {
            'email': t('email'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else {            
            //customer_model.get_vehicle_list(request,function(response,msg,code){
            customer_model.vehicle_details_with_fare_by_city(request,function(response,msg,code){
                if(response == null){
                    response_data = {
                        code : code,
                        message : msg
                    }
                    common.encryption(response_data,function(responseData){
                        res.status(200)
                        res.json(responseData)
                    })
                }else{
                    response_data = {
                        code : code,
                        message : msg,
                        data : response
                    }
                    common.encryption(response_data, function(responseData){
                        res.status(200);
                        res.json(responseData);
                    })
                }
            })    
        }
    });
});

/* for vehicle list api for the driver side */
router.post("/vehicle_fareestimation_for_parcel",function(req,res){
    common.decryption(req.body,function(request){  
        var rules = {
            pickup_latitude : 'required',
            pickup_longitude : 'required',
            dropoff_latitude : 'required',
            dropoff_longitude : 'required',
            driver_mobile_countrycode: '',
            driver_mobile: '',
            pickup_address : '',
            dropoff_address : '',
            parcel_reciver_country_code : '',
            parcel_reciver_phone : '',
            parcel_weight : ''
        }
        const messages = {
            'email': t('email'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else {            
            //customer_model.get_vehicle_list(request,function(response,msg,code){
            customer_model.vehicle_details_with_fare_by_city_parcel(request,function(response,msg,code){
                if(response == null){
                    response_data = {
                        code : code,
                        message : msg
                    }
                    common.encryption(response_data,function(responseData){
                        res.status(200)
                        res.json(responseData)
                    })
                }else{
                    response_data = {
                        code : code,
                        message : msg,
                        data : response
                    }
                    common.encryption(response_data, function(responseData){
                        res.status(200);
                        res.json(responseData);
                    })
                }
            })    
        }
    });
});


/* This api is use for signup of customer */
router.post("/signup", function(req,res){
    common.decryption(req.body, function (request){
        // common.decryption passes [] when the body is present but cannot be decrypted
        if (Array.isArray(request)) {
            common.encryption({code: '0', message: t('text_rest_invalidparam')}, function(response){
                res.status(200);
                res.json(response);
            });
            return;
        }
        var rules = {
            name : 'required',
            email : 'required',
            country_code : 'required',  
            phone : 'required',
            emergency_phone : '',
            device_type: 'required',
            device_token:'required',
            device_name:'required',
            os_version:'',
            emergency_country_code : '',
            current_latitude : '',
            current_longitude : '',
        }
        if(request.referral_code != undefined && request.referral_code != ""){
            rules['referral_code_user_id'] = 'required';
        }
        if(request.city_id != undefined && request.city_id != ""){
            rules['city_id'] = 'required';
        }
        const messages = {
            'email': t('email'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else {
            var new_referral_code = randomstring.generate({length: 8, charset: 'alphanumeric'});
            var unique_key = {'email':request.email,'phone':parseInt(request.phone), 'referral_code' : new_referral_code};
            customer_model.check_unique(unique_key,'add',"0",function(response,msg,code){ 
                if (response == null) {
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
                    request.new_referral_code = new_referral_code;
                    customer_model.insertData(request,function(response,msg,code){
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
                            var new_user_id = response;
                            if (request.referral_code != undefined && request.referral_code != "") {

                                //get referer user information 
                                common.get_user_data_for_referral(request.referral_code_user_id, function(referrarInfo){
                                    //console.log('referrarInfo >>', referrarInfo);
                                    if(referrarInfo != null){
                                        var param ={
                                            refer_by : request.referral_code_user_id,
                                            user_type : referrarInfo.user_type,
                                            vehicle_id : referrarInfo.vehicle_id,
                                            city_id : referrarInfo.city_id
                                        }
                                        if(referrarInfo.user_type === 'Driver' && referrarInfo.currently_online === 0){
                                            referrarInfo.latitude = null,
                                            referrarInfo.longitude = null
                                        }
                                        //console.log('param >>', param);
                                        common.get_referral_amount_settings(param, function(settings_result){  
                                            //console.log('settings_result >><<',settings_result);    
                                            const distanceData = {
                                                pickup_latitude: request.current_latitude,
                                                pickup_longitude: request.current_longitude,
                                                dropoff_latitude: referrarInfo.latitude,
                                                dropoff_longitude: referrarInfo.longitude,
                                            }         
                                            //console.log('Distance Data >> ', distanceData);
                                            /*Add referral wallet amount*/
                                            if (settings_result.max_no_of_referral != undefined && settings_result.no_of_current_referral != undefined) {
                                                common.get_google_matrix(distanceData, null, function(distance_result) {
                                                    let distanceValue = (distance_result != undefined) ? (distance_result.index === 1 ? (Number(distance_result.distanceValue / 1000).toFixed(2)) : (Number(distance_result.routes[0].distance /1000).toFixed(2))) : null;
                                                    //console.log('distance_result >> ', distance_result);
                                                    common.add_to_table("tbl_referral_use",{
                                                        user_id : response.id,
                                                        user_type: 'Customer',
                                                        referral_user : request.referral_code_user_id,
                                                        referral_code : request.referral_code,
                                                        referral_amount : settings_result.amount,
                                                        no_of_ride : settings_result.no_of_ride,
                                                        ride_amount : settings_result.ride_amount,
                                                        referral_user_percentage : settings_result.referral_user_percentage,
                                                        referred_user_percentage : settings_result.referred_user_percentage,
                                                        driver_latitude: request.current_latitude,
                                                        driver_longitude: request.current_longitude,
                                                        referrer_latitude: referrarInfo.latitude,
                                                        referrer_longitude: referrarInfo.longitude,
                                                        distance: distanceValue != undefined ? distanceValue : null,
                                                    }, function(addTpReferralBonus){  
                                                        //console.log('addTpReferralBonus <<<>>>> ', addTpReferralBonus);                                                                                              // success message
                                                        response_data = {
                                                            code: code,
                                                            message: msg,
                                                            data: response
                                                        };
                                                        common.encryption(response_data,function(responseData){
                                                            res.status(200);
                                                            res.json(responseData);
                                                        });
                                                    }); 
                                                });
                                            }

                                        });
                                    }else{
                                        response_data = {
                                            code: code,
                                            message: msg,
                                            data: response
                                        };
                                        common.encryption(response_data,function(responseData){
                                            res.status(200);
                                            res.json(responseData);
                                        });
                                    }
                                });                                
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
                        }
                    });
                }
            });
        }
    });
});

/* login with email and password */
router.post("/login",function(req,res){
    common.decryption(req.body,request=>{
        var rules = {
            device_type: 'required',
            device_token:'required',
            uuid:'',
            os_version:'required',
            device_name:'required',
            ip:'',
        }
        const hasEmail =
            typeof request.email === 'string' &&
            request.email.trim() !== '';

        if (hasEmail) {
            rules.email = 'required';
        } else {
            rules.phone = 'required';
            rules.country_code = 'required';
        }
        const messages = {
            'required': t('required'),
            'email': t('email'),
        }
        var v = Validator.make(request, rules, messages);
        if (v.fails()) {
            validationFailure(v, res);
        }
        else{
            customer_model.login(request,function(response,msg,code){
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

/* Customer detail by user id */
router.post("/details",function(req,res){
    var user_id = req.user_id;
    common.decryption(req.body,function(request){
        var rules = {
        }
        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else{
            customer_model.details(user_id,function(response,msg,code){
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

/* Edit patient profile */
router.post("/edit_profile",function(req,res){
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            name : 'required',
            email: 'required|email',
            country_code : 'required',
            phone : 'required',
            emergency_country_code : 'required',
            emergency_phone : 'required',
            profile_image: '',
        }
        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else{
            var unique_key = {'email':request.email,'phone':parseInt(request.phone)};
            customer_model.check_unique(unique_key,'edit',user_id,function(response,msg,code){
                if (response == null) {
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
                    request.user_id = user_id
                    customer_model.edit_profile(request,function(response,msg,code){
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
        }
    });
});

/* update location */
router.post("/update_location",function(req,res){
    user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            location: '',
            latitude: '',
            longitude: '',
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
            customer_model.update_location(request,function(response,msg,code){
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

/* Update device details */ 
router.post("/update_device",function(req,res){
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            device_token: 'required',
            device_type: 'required',
            device_name: '',
            uuid: '',
            os_version: '',
            model_name: '',
            ip: '',
            api_version: '',
        }
        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else{
            request.user_id = user_id
            customer_model.update_device(request,function(response,msg,code){
                if (response == null) {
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
                        message: msg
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

/* support us */ 
router.post("/contactus", function(req,res){
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
          name: 'required',
          country_code : 'required',
          phone : 'required',
          comment: 'required',
          email:'required'
        }
        const messages = {
          'required': t('required')
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else
        {
            request.user_id = user_id
            // common.send_email(subject,request.email,result,function(result){})
            customer_model.add_support_us(request,function(response,msg,code){
                response_data = {
                    code: code,
                    message: msg,
                };
                common.encryption(response_data,function(response){
                  res.status(200);
                  res.json(response);
                });
            });
        }
    });
});


/* feedback */ 
router.post("/feedback", function(req,res){
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
          name: 'required',
          country_code : 'required',
          phone : 'required',
          comment: 'required',
          email:'required'
        }
        const messages = {
          'required': t('required')
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else
        {
            request.user_id = user_id
            // common.send_email(subject,request.email,result,function(result){})
            customer_model.add_feedback(request,function(response,msg,code){
                response_data = {
                    code: code,
                    message: msg,
                };
                common.encryption(response_data,function(response){
                  res.status(200);
                  res.json(response);
                });
            });
        }
    });
});


/* Get all cards */
router.post("/get_cards", function(req,res){  
    var user_id = req.user_id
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
            customer_model.get_card_list(user_id,function(response,msg,code){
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

/* add new card details */
router.post("/add_card", function(req,res){ 
    var user_id = req.user_id
    common.decryption(req.body,function(request){ 
        var rules = {
          cardholder_name: 'required',
          card_number: 'required',
          expiry_month: 'required',
          expiry_year: 'required',
          cvv_number: 'required',
        }
        const messages = {
          'required': t('required')
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else {
            request.user_id = user_id
            customer_model.add_card_details(request,function(response,msg,code){
                response_data = {
                    code: code,
                    message: msg,
                };
                common.encryption(response_data,function(response){
                  res.status(200);
                  res.json(response);
                });
            });
        }
    }); 
});

/* add address for customer side */
router.post("/add_address", function(req,res){ 
    var user_id = req.user_id
    common.decryption(req.body,function(request){ 
        var rules = {
            house_number  : 'required',
            road_number  : 'required', 
            location: 'required',
            latitude : 'required',
            longitude : 'required',
            city: 'required',
            country:'required',
            postal_code:'required',
            address_type:'required'
        }
        const messages = {
          'required': t('required')
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else {
            request.user_id = user_id
            customer_model.add_address_details(request,function(response,msg,code){
                response_data = {
                    code: code,
                    message: msg,
                };
                common.encryption(response_data,function(response){
                  res.status(200);
                  res.json(response);
                });
            });
        }
    }); 
});

/* get address list for customer side */
router.post("/get_address_list", function(req,res){  
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
        }
        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else{
            customer_model.get_address_list(user_id,function(response,msg,code){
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

/* Delete address by address id */
router.post("/delete_address", function(req,res){  
    var user_id = req.user_id
    common.decryption(req.body,function(request){ 
        var rules = {
            address_id : 'required'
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
            customer_model.delete_address(request,function(response,msg,code){
                response_data = {
                    code: code,
                    message: msg,
                };
                common.encryption(response_data,function(response){
                  res.status(200);
                  res.json(response);
                });
            });
        }
    });
});

// api for get notification listing
router.post("/notification_list",function(req,res){
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            page: 'required',
        }
        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else{
            var page = 1;
            if(request.page != undefined || request.page > 1){
                page = request.page;
            }
            request.page = page;
            request.user_id = user_id;
            customer_model.notification_list(request,function(response,count_data,msg,code){
                if(response == null){
                    response_data = {
                        code: code,
                        message: msg,
                        data: response,
                        unread_messages : count_data,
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
                        data: response,
                        unread_messages : count_data,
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

/* Get all cards */
router.post ("/get_drivers_latlong", function(req, res){
    var user_id = req.user_id
    common.decryption(req.body,function(request){ 
        var rules = {
            driver_id : 'required',
            latitude : 'required',
            longitude : 'required',
        }
        const messages = {
          'required': t('required')
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else {
            request.user_id = user_id;
            customer_model.get_drivers_latlong(request,function(response,msg,code){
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

/*******************************************************
*********  RiDE START **********************************
********************************************************/

/* check ride status */
router.post("/check_ride_status", function(req,res){ 
    var user_id = req.user_id
    common.decryption(req.body,function(request){ 
        var rules = {
            // ride_id : 'required',
        }
        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else {
            customer_model.check_ride_status(user_id,function(response,msg,code){ 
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

/* get nearby driver */
router.post("/nearby_driver", function(req,res){
    var user_id = req.user_id
    common.decryption(req.body,function(request){ 
        var rules = {
            latitude : 'required',
            longitude : 'required',
            vehicle_id : ''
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
            customer_model.get_nearby_driver(request,function(response,msg,code){ 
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

/* get the fareestimation from the pickup location to the dropofflocation  */
router.post("/fareestimation", function(req,res){ 
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            vehicle_id : 'required',
            pickup_address : 'required',
            pickup_latitude : 'required',
            pickup_longitude : 'required',
            dropoff_address : 'required',
            dropoff_latitude : 'required',
            dropoff_longitude : 'required',
            country : '',
            city: '',
            postal_code: ''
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
            customer_model.get_fareestimation(request,function(response,msg,code){ 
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

/* add promocode documents */
router.post("/add_promocode_document", function(req,res){  
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            /*promocode : 'required',*/
            promocode_type : 'required',
            document : 'required',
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
            customer_model.add_promocode_document(request,function(response,msg,code){ 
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

/* for promocode type list api */
router.post("/get_promocode_type_list",function(req,res){  
    common.decryption(req.body,function(request){ 
        var rules = {
        }
        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else {
            customer_model.get_promocode_type_list(req,function(response,msg,code){ 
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


/* verify promocode is avail or not */
router.post("/verify_promocode", function(req,res){ 
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            promocode : 'required',
        }
        if(request.vehicle_pid != undefined){
            rules.vehicle_pid= 'required'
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
            common.verifyPromocode(request,function(response,msg,code){ 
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
                        data: response[0]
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

/* verify business discount is avail or not */
router.post("/verify_business_discount", function(req,res){
    common.decryption(req.body,function(request){
        var rules = {

        }
        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else {
            common.verifyDiscount(req.user_id,function(response,msg,code){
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
                        data: response[0]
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

/* for promocode type list api */
router.post("/get_verified_promocode_list",function(req,res){  
    var user_id = req.user_id
    common.decryption(req.body,function(request){ 
        var rules = {
        }
        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else {
            customer_model.get_verified_promocode_list(user_id,req,function(response,msg,code){ 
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

/* place_order */
router.post("/place_order", function(req,res){  
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            vehicle_id : 'required',
            pickup_address : 'required',
            pickup_latitude : 'required',
            pickup_longitude : 'required',
            dropoff_address : 'required',
            dropoff_latitude : 'required',
            dropoff_longitude : 'required',
            distance : 'required',
            base_fare : 'required',
            rate_per_min : 'required',
            rate_per_km : 'required',
            cancellation : 'required',
            amount : 'required',
            payment_type : 'required',
            ride_type: 'required|in:Now,Later',
            total_time : '',
            driver_gender : '',
            parcel_reciver_name : '',
            parcel_reciver_country_code : '',
            parcel_reciver_phone : '',
            parcel_type : '',
            parcel_pay_by : '',
            parcel_weight : '',
            additional_parcel : '',
        }
        //for icu Doctor Fee
        if(request.doctor_fee != undefined)
        {
            rules['doctor_fee'] = 'required';
        }
        if(request.parcel_reciver_country_code != undefined){
            rules['parcel_reciver_country_code'] = 'required';
            rules['parcel_reciver_phone'] = 'required';
            rules['parcel_reciver_name'] = 'required';
            rules['parcel_type'] = 'required';
        }
        if (request.promocode != undefined) {
            rules['promocode_type'] = 'required';
            rules['amount_type'] = 'required';
            rules['promocode_amount'] = 'required';
        }
        if (request.ride_type == 'Later') {
            rules['schedule_date'] = 'required';
            rules['schedule_time'] = 'required';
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
            customer_model.add_place_order(request,function(response,msg,code){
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

/* cancel ride */
router.post("/cancel_request", function(req,res){  
    var user_id = req.user_id;
    common.decryption(req.body,function(request){
        var rules = {
            ride_id : 'required',
            reason : 'required',
            feedback : ''  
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
            customer_model.cancel_request(request,function(response,msg,code){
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

/* confirm ride details */
router.post("/confirm_ride", function(req,res){  
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            ride_id : 'required',
            payment_type : 'required',  // cash and card
            transaction_id : '',
            wallet : ''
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
            customer_model.confirm_ride(request,function(response,msg,code){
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

/* get ride details */
router.post("/ride_details", function(req,res){  
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            ride_id : 'required'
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
            customer_model.get_ride_details(request,function(response,msg,code){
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

/* add rate and review */
router.post("/add_rate", function(req,res){  
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            ride_id : 'required',
            driver_id : 'required',
            rate : 'required',
            review : ''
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
            customer_model.add_rate(request,function(response,msg,code){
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

/* query all ride */
router.post("/my_rides", function(req,res){  
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            ride_type : 'required',
            page : 'required'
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
            customer_model.get_my_rides(request,function(response,msg,code){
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

/*******************************************************
*********  RiDE END **********************************
********************************************************/

/*******************************************************
*********  Wallet Start **********************************
********************************************************/

/* add amount into wallet */
router.post("/add_amount", function(req,res){  
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            amount : 'required',
            transaction_id : 'required'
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
            customer_model.add_amount(request,function(response,msg,code){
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


/* get wallet listing */
router.post("/get_wallet_listing", function(req,res){  
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            from_date : '',
            to_date : '',
            page: 'required'
        }
        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else{
            request.user_id = req.user_id;
            customer_model.get_wallet_listing(request,req.user_id,function(response,wallet_amount,msg,code){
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
                        total_wallet_amount : wallet_amount,
                        data: response,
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

/*******************************************************
*********  Wallet End **********************************
********************************************************/

/* add sos request */
router.post("/add_sosrequest", function(req,res){  
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            ride_id : 'required',
            latitude : 'required',
            longitude : 'required',
            address : 'required',
            request_by : 'required'          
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
            customer_model.add_sosrequest(request,function(response,msg,code){
                response_data = {
                    code: code,
                    message: msg
                };
                common.encryption(response_data,function(response){
                    res.status(200);
                    res.json(response);
                })
            });
        }
    });
});

/* Logout */
router.post("/logout",function(req,res){
    common.decryption(req.body,function(request){
        customer_model.logout(req.user_id,function(response,msg,code){
            response_data = {
                code: code,
                message: msg,
            };
            common.encryption(response_data,function(responseData){
                res.status(200);
                res.json(responseData);
            })
        });
    });
});


/* send push notification */
router.post("/send_message", function(req,res){  
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            ride_id : 'required',
            receiver_id : 'required',
            receiver_type : 'required',
            sender_type : 'required',
            message : 'required',
            imgUrl : ''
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
            customer_model.send_message(request,function(response,msg,code){
                response_data = {
                    code: code,
                    message: msg
                };
                common.encryption(response_data,function(response){
                    res.status(200);
                    res.json(response);
                })
            });
        }
    });
});

/* recent chat list */
router.post("/chat_history", function(req,res){  
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            ride_id : 'required',
        }
        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else{
            console.log("called");
            request.user_id = user_id;

            customer_model.chat_history(request,function(response,msg,code){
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
                        data: response,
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

/*******************************************************
*********  Notification Start **********************************
********************************************************/

/* Get App Notifications */
router.post("/app_notifications", function(req,res){  
    var user_id = req.user_id;
    common.decryption(req.body,function(request){
        var rules = {
            user_type : 'required',
            notification_type : 'required',
            page : 'required',
        }
        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages);
        if (v.fails()) {
            validationFailure(v, res);
        }
        else{
            request.user_id = user_id;
            customer_model.app_notifications(request,function(response,msg,code){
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


/* for vehicle list api for the driver side */
router.post("/vehicle_fareestimation_new",function(req,res){  
    common.decryption(req.body,function(request){  
        var rules = {
            pickup_address : 'required',
            pickup_latitude : 'required',
            pickup_longitude : 'required',
            dropoff_address : 'required',
            dropoff_latitude : 'required',
            dropoff_longitude : 'required',
        }
        const messages = {
            'email': t('email'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else {            
            customer_model.vehicle_details_with_fare_by_city(request,function(response,msg,code){
            //customer_model.get_vehicle_list(request,function(response,msg,code){
                if(response == null){
                    response_data = {
                        code : code,
                        message : msg
                    }
                    common.encryption(response_data,function(responseData){
                        res.status(200)
                        res.json(responseData)
                    })
                }else{
                    response_data = {
                        code : code,
                        message : msg,
                        data : response
                    }
                    common.encryption(response_data, function(responseData){
                        res.status(200);
                        res.json(responseData);
                    })
                }
            })    
        }
    });
});


/* for complain type list api */
router.post("/get_complain_type_list",function(req,res){  
    common.decryption(req.body,function(request){ 
        var rules = {
        }
        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else {
            //customer_model.get_promocode_type_list(req,function(response,msg,code){ 
            customer_model.get_complain_type_list(req,function(response,msg,code){ 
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

/* add complain with document */
router.post("/add_complain", function(req,res){  
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {  
            category_id : 'required',
            ride_id : 'required',
            //driver_id : 'required',
            description : 'required',
            document : '',
        }
        if(request.driver_id != undefined && request.driver_id != ""){
            rules['driver_id'] = 'required';
        }
        if(request.customer_id != undefined && request.customer_id != ""){
            rules['customer_id'] = 'required';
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
            customer_model.add_complain(request,function(response,msg,code){ 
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

/* Get App Terms and Conditions */
router.post("/terms_and_condition", function(req,res){  
    var user_id = req.user_id   
    common.decryption(req.body,function(request){
        var rules = {
        }
        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else{
            customer_model.terms_and_condition(req, function(response,msg,code){
                //console.log(response);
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

/* for promocode type list api */
router.post("/get_service_city_list",function(req,res){  
    common.decryption(req.body,function(request){ 
        var rules = {
        }
        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else {
            common.get_service_city_list(req,function(response,msg,code){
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


/* for promocode type list api */
router.post("/gp_send_sms",function(req,res){  
    common.decryption(req.body,function(request){ 
        var rules = {
            country_code:'required',
            phone:'required'
        }
        const messages = {
            'required' : t('required'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else{                        
            var otp = randomstring.generate({length: 4, charset: 'numeric'});
            var otp = otp;
            var otp_params = {
                country_code: request.country_code,
                phone: parseInt(request.phone),
                message: "Dear Driver, "+otp+" is your one time password (OTP). Please enter the OTP to proceed. Thank you, "+globals.app_name,
            };

            //Send OTP
            common.send_sms(otp_params, function(otp_status){
                if(otp_status == true)
                {
                    var response_data = {
                        code: '1',
                        message: t('text_driver_otp_verification_success'),
                        data: {otp: otp}
                    };
                    common.encryption(response_data,function(response){
                        res.status(200);
                        res.json(response);
                    });
                }
                else
                {
                    var response_data = {
                        code: '0',
                        message: t('text_driver_sms_send_fail')
                    }; 
                    common.encryption(response_data,function(response){
                        res.status(200);
                        res.json(response);
                    });
                }
            });
        }
    }); 
});

/* for Bonus list api */
router.post("/get_current_bonus",function(req,res){  
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            page: 'required',
        }
        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else {
            var page = 1;
            if(request.page != undefined || request.page > 1){
                page = request.page;
            }
            request.page = page;
            request.user_id = user_id;
            common.get_current_bonus(request, function(response,msg,code){ 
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

/* for api version check */
router.post("/api_version",function(req,res){
    common.decryption(req.body,function(request){ 
        var rules = {
        }
        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else {
            req.user_type = 'Customer';
            common.api_version(req,function(response,msg,code){ 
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

/* for Bonus list api */
router.post("/get_current_available_promocode",function(req,res){  
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            page: 'required',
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
            common.get_current_available_promocode(request, function(response,msg,code){ 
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

/* for Bonus list api */
router.post("/get_current_promotions_home_pages",function(req,res){  
    var user_id = req.user_id;
    common.decryption(req.body,function(request){
        var rules = {
            //page: 'required',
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
            customer_model.get_current_promotions_home_pages(request, function(response,msg,code){ 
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

/* for Bonus list api */
router.post("/h3_query",function(req,res){  
    var user_id = req.user_id;
    common.decryption(req.body,function(request){
        var rules = {
            //page: 'required',
        }
        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else {

            customer_model.h3_lookup(request, function(response,msg,code){ 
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

/* for Fake Ride Update */
router.post("/fake_ride",function(req,res){
    var user_id = req.user_id;
    common.decryption(req.body,function(request){
        var rules = {
            ride_id: 'required',
            updated_by: 'required',
        }
        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else {
            customer_model.fake_ride(request, function(response,msg,code){ 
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

/* for referral user list*/
router.post("/my_referrer_users",(req,res)=>{
    const user_id = req.user_id;
    common.decryption(req.body,function(request){
            let rules = {
                page: 'required',
            }
            const messages = {
                'required': t('required'),
            }
            const v = Validator.make(request, rules, messages)
            if (v.fails()) {
                validationFailure(v, res);
            }
        else {
            request.user_id = user_id;
            customer_model.referer_user_list(request, function(response,msg,code){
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

/* for referral customer list*/
router.post("/my_direct_booking_referrer_users",(req,res)=>{
    const user_id = req.user_id;
    common.decryption(req.body,function(request){
        let rules = {
            page: 'required',
        }
        const messages = {
            'required': t('required'),
        }
        const v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else {
            request.user_id = user_id;
            customer_model.referrer_user_driver_list(request, function(response,msg,code){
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


/* for user device UUID set */
router.post("/update_uuid",(req,res)=>{
    const user_id = req.user_id;
    common.decryption(req.body,function(request){
        let rules = {
            uuid: 'required',
        }
        const messages = {
            'required': t('required'),
        }
        const v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else {
            request.user_id = user_id;
            common.update_uuid(request, function(response,msg,code){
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

/* get vehicle list for app backup */
router.post("/get_vehicle_list_for_app_backup", function(req,res){
    var user_id = req.user_id;
    common.decryption(req.body,function(request){
        var rules = {}
        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages);
        if (v.fails()) {
            validationFailure(v, res);
        }
        else{
            request.user_id = user_id;
            vehicle_fare_estimations.get_vehicle_list_for_app_backup(request,function(response,msg,code){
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

/* Get h3 current hot zone value */
router.post("/surge_and_hot_zone", function(req,res){
    var user_id = req.user_id;
    common.decryption(req.body,function(request){
        var rules = {
            h3_resolution : 'required',
        }
        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages);
        if (v.fails()) {
            validationFailure(v, res);
        }
        else{
            request.user_id = user_id;
            vehicle_fare_estimations.surge_and_hot_zone(request,function(response,msg,code){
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

/* Updated vehicle list notification */
router.post("/update-vehicle-list", function(req,res){
    common.decryption(req.body,function(request){
        var rules = {
            security_key: 'required'
        }
        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages);
        if (v.fails()) {
            validationFailure(v, res);
        }
        else{
            vehicle_fare_estimations.vehicle_updated_list(request,function(response,msg,code){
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

/* Multiple Parcel Request */
router.post("/multiple-parcel-request", function(req,res){
    var user_id = req.user_id;
    common.decryption(req.body,function(request){
        var rules = {
            parcel_list : '',
        }
        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages);
        if (v.fails()) {
            validationFailure(v, res);
        }
        else{
            request.user_id = user_id;
            customer_model.multiple_parcel_request(request,function(response,msg,code){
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