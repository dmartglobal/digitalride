const express = require('express');
const driver_model = require('./driver_model');
const common = require('../../../config/common');
const globals = require('../../../config/constants');
const Validator = require('Validator');
const { t } = require('localizify');
const randomstring = require("randomstring");
const {validationFailure} = require("../../../helper/validation_failure");
const Driver = require('./driver_model');
app = express();
const router = express.Router();

/*for verified email and mobile for uniqueness */ 
router.post("/otp_verification",function(req,res){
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
            common.get_static_otp(request.country_code, request.phone, 'driver', function(otp_status){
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
        }
    });
});

/* for verified email and mobile for uniqueness */
router.post("/verification",function(req,res){
    common.decryption(req.body,function(request){
        var rules = {
            email: '',
            phone: '',
        }
        const messages = {
            'required' : t('required'),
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
            driver_model.check_unique(unique_key,request.type,"0",function(response,msg,code){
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
            driver_model.verify_referral_code(request,function(response,msg,code){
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

/* for signup api for the driver side */
router.post("/signup",function(req,res){ 
    common.decryption(req.body,function(request){ 
        var rules = {
            name: 'required',
            email: 'required',
            gender : 'required|in:Male,Female',
            country_code: 'required',
            phone: 'required',
            emergency_country_code: 'required',
            emergency_phone: 'required',
            house_number: 'required',
            location: 'required',
            city: 'required',
            latitude: 'required',
            longitude: 'required',
            blood_group : 'required',
            device_type: 'required',
            device_token:'required',
            device_name:'required',
            current_latitude : '',
            current_longitude : '',
            referral_code : '',
            uuid : '',
            os_version : '',
            modal_name : '',
            ip : '',
        }
        if(request.city_id != undefined && request.city_id != ""){
            rules['city_id'] = 'required';
        }
        if(request.postal_code != undefined && request.postal_code != ""){
            rules['postal_code'] = 'required';
        }
        if(request.referral_code != undefined && request.referral_code != ""){
            rules['referral_code_user_id'] = 'required';
        }
        const messages = {
            'required' : t('required'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else {
            var new_referral_code = randomstring.generate({length: 8, charset: 'alphanumeric'});
            var unique_key = {'email':request.email,'phone':parseInt(request.phone)};
            driver_model.check_unique(unique_key,'add',"0",function(response,msg,code){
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
                    
                        driver_model.insertData(request,function(response,msg,code){
                        //console.log('from insertData', response);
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
                                            city_id : referrarInfo.city_id,
                                        }
                                        if(referrarInfo.user_type === 'Driver' && referrarInfo.currently_online === 0){
                                            referrarInfo.latitude = null,
                                            referrarInfo.longitude = null
                                        }

                                        //console.log(param);
                                        common.get_referral_amount_settings(param, function(settings_result){                                            
                                            /*Add referral wallet amount*/
                                            if (settings_result != null || settings_result.max_no_of_referral !== undefined && settings_result.no_of_current_referral !== undefined) {
                                                const distanceData = {
                                                    pickup_latitude: request.current_latitude,
                                                    pickup_longitude: request.current_longitude,
                                                    dropoff_latitude: referrarInfo.latitude,
                                                    dropoff_longitude: referrarInfo.longitude,
                                                }
                                                common.get_google_matrix(distanceData, null,function(distance_result) {
                                                    let distanceValue = (distance_result != undefined) ? (distance_result.index === 1 ? (Number(distance_result.distanceValue / 1000).toFixed(2)) : (Number(distance_result.routes[0].distance /1000).toFixed(2))) : null;
                                                    common.add_to_table("tbl_referral_use", {
                                                        user_id: response.id,
                                                        user_type: 'Driver',
                                                        referral_user: request.referral_code_user_id,
                                                        referral_code: request.referral_code,
                                                        referral_amount: settings_result.amount,
                                                        no_of_ride: settings_result.no_of_ride,
                                                        ride_amount: settings_result.ride_amount,
                                                        referral_user_percentage: settings_result.referral_user_percentage,
                                                        referred_user_percentage: settings_result.referred_user_percentage,
                                                        driver_latitude: request.current_latitude,
                                                        driver_longitude: request.current_longitude,
                                                        referrer_latitude: referrarInfo.latitude,
                                                        referrer_longitude: referrarInfo.longitude,
                                                        distance: distanceValue != undefined ? distanceValue : null,
                                                    }, function (addTpReferralBonus) {                                                                                                // success message
                                                        response_data = {
                                                            code: code,
                                                            message: msg,
                                                            data: response
                                                        };
                                                        common.encryption(response_data, function (responseData) {
                                                            res.status(200);
                                                            res.json(responseData);
                                                        });
                                                    });
                                                })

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

/* for signup api for the driver side */
router.post("/login",function(req,res){ 
    common.decryption(req.body,function(request){ 
        var rules = {
            device_type: 'required',
            device_token:'required',
            device_name:'required',
            uuid:'',
            ip:'',
        }
        if (request.phone != undefined) {
            rules['country_code'] = 'required';
            rules['phone'] = 'required';
        }

        const messages = {
            'required' : t('required'),
            'email': t('email'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else {
            driver_model.login(request,function(response,msg,code){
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

/* for vehicle list api for the driver side */
router.post("/get_vehicle_list",function(req,res){  
    common.decryption(req.body,function(request){  
        driver_model.get_vehicle_list(function(response,msg,code){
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

/* for use to the add driver details info */
router.post("/add_driver_info",function(req,res){ 
    var user_id = req.user_id;
    common.decryption(req.body,function(request){ 
        var rules = {
            vehicle_id: 'required',
            vehicle_type : 'required',
            passport_number: 'required',
            licence_number : 'required',
        }
        /*if (request.vehicle_type != 'CNG') {
            rules['licence_issue_date'] =  'required';
            rules['licence_expiry_date'] =  'required';
        }*/
        if (request.vehicle_type == 'CNG') {
            rules['vehicle_color'] = 'required';
            rules['vehicle_image'] = '';
            rules['plate_number'] = 'required';
            //rules['registration_number'] = 'required';
            rules['fitness_certificate_number'] = 'required'; 
            rules['tax_token_number'] = 'required';   
            rules['type_of_cng'] = 'required';      
            rules['route_permit_number'] = 'required';   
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
            driver_model.add_driver_details(request,function(response,msg,code){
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

/* for use to the add driver details info */
router.post("/add_company_info",function(req,res){ 
    var user_id = req.user_id;
    common.decryption(req.body,function(request){ 
        var rules = {
            vehicle_id : 'required',
            company_name: 'required',
            registration_number : 'required',
            licence_number: 'required',
            TIN_certificate_number : 'required',
            email : 'required',
            country_code : 'required',
            phone : 'required',
            address : 'required',
            latitude : 'required',
            longitude : 'required',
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
            driver_model.add_company_details(request,function(response,msg,code){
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

/* for use to the add vehicle info */
router.post("/add_vehicle_info",function(req,res){  
    var user_id = req.user_id;
    common.decryption(req.body,function(request){  
        var rules = {
            vehicle_type : 'required',
            vehicle_id : 'required',
            vehicle_color : 'required',
        }
      
        if (request.vehicle_type == 'Bike') {    
            rules['model'] = 'required';
            //rules['registration_number'] = 'required';
            rules['plate_number'] = 'required';
        }
        if (request.vehicle_type == 'Car') {     
            rules['make'] = 'required';
            rules['model'] = 'required';
            rules['year'] = 'required'; 
            //rules['registration_number'] = 'required';   
            rules['fitness_certificate_number'] = 'required';   
            rules['tax_token_number'] = 'required'; 
            rules['plate_number'] = 'required';       
        }
        if (request.vehicle_type == 'Micro bus') {    
            rules['make'] = 'required';
            rules['model'] = 'required';
            rules['year'] = 'required'; 
            //rules['registration_number'] = 'required';   
            rules['fitness_certificate_number'] = 'required';   
            rules['tax_token_number'] = 'required';   
            rules['plate_number'] = 'required';     
        }
        if (request.vehicle_type == 'Ambulance') {  
            rules['make'] = 'required';
            rules['model'] = 'required';
            rules['year'] = 'required'; 
            //rules['registration_number'] = 'required';
            rules['fitness_certificate_number'] = 'required';   
            rules['tax_token_number'] = 'required';   
            rules['plate_number'] = 'required';      
        }
        const messages = {
            'email': t('email'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else {
            request.user_id = user_id;
            driver_model.add_vehicle_details(request,function(response,msg,code){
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

/* for use to the add vehicle owner info */
router.post("/add_vehicle_owner_info",function(req,res){  
    var user_id = req.user_id;
    common.decryption(req.body,function(request){  
        var rules = {
            vehicle_id : 'required',
            name : 'required',
            country_code : 'required',
            phone : 'required',
            NID_number : '',
            TIN_number : '',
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
            driver_model.add_vehicle_owner_details(request,function(response,msg,code){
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

/* for use to the add driver documents upload */
router.post("/save_edit_driver_documents",function(req,res){  
    const user_id = req.user_id;
    common.decryption(req.body,function(request){  
        const rules = {
            vehicle_id : 'required',
            vehicle_type : 'required',
            other_document : '',
            national_id_card_back : '',
            reference_nid_pic : '',
            residence_electric_bill_pic : ''
        }
        if (request.vehicle_type === 'Bike') {
            rules['passport_size_photo'] = 'required';
            rules['national_id_card'] = 'required';
            rules['driving_licence'] = 'required';
            rules['vehicle_registration_certificate'] = 'required';
            rules['tax_token'] = 'required';
            rules['driver_present_address'] = '';
            rules['vehicle_insurance'] = '';
            rules['plate_number'] = '';
        }
        if (request.vehicle_type === 'Car') {
            rules['passport_size_photo'] = 'required';
            rules['national_id_card'] = 'required';
            rules['driving_licence'] = 'required';
            rules['vehicle_registration_certificate'] = 'required';
            rules['tax_token'] = 'required';
            rules['fitness_certificate'] = 'required';
            rules['driver_present_address'] = '';
            rules['vehicle_insurance'] = '';
            rules['route_permit_certificate'] = ''; 
        }
        if (request.vehicle_type === 'Micro bus') {
            rules['passport_size_photo'] = 'required'; 
            rules['national_id_card'] = 'required';
            rules['driving_licence'] = 'required';
            rules['vehicle_registration_certificate'] = 'required';
            rules['tax_token'] = 'required';
            rules['fitness_certificate'] = 'required';
            rules['driver_present_address'] = '';
            rules['vehicle_insurance'] = '';
            rules['route_permit_certificate'] = ''; 
        }
        if (request.vehicle_type === 'CNG') {
            rules['passport_size_photo'] = 'required'; 
            rules['national_id_card'] = 'required';
            rules['driving_licence'] = 'required';
            rules['vehicle_registration_certificate'] = 'required';
            rules['tax_token'] = 'required';
            rules['route_permit_certificate'] = 'required'; 
            rules['fitness_certificate'] = 'required';
            rules['driver_present_address'] = '';
            rules['vehicle_insurance'] = '';
        }
        if (request.vehicle_type === 'Ambulance') {
            rules['passport_size_photo'] = '';  
            rules['national_id_card'] = '';
            rules['driving_licence'] = '';  
            rules['driver_present_address'] = '';
            rules['vehicle_registration_certificate'] = '';
            rules['company_registration_certificate'] = '';
            rules['company_trade_licence'] = '';
            rules['company_tin_certificate'] = ''; 
            rules['fitness_certificate'] = '';
            rules['plate_number'] = '';   
            rules['route_permit_certificate'] = '';   
        }
        if (request.vehicle_type === 'Cycle') {
            rules['national_id_card'] = '';
            rules['parcel_ref_address'] = '';
            rules['parcel_ref_contact_number'] = '';
            rules['parcel_ref_name'] = '';
            rules['parcel_ref_nid_number'] = '';
            rules['parcel_ref_relation'] = '';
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
            console.log(request.user_id);
            driver_model.save_edit_vehicle_documents(request,function(response,msg,code){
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

/* for use to the edit driver documents upload */
router.post("/edit_driver_documents",function(req,res){  
    var user_id = req.user_id;
    common.decryption(req.body,function(request){  
        var rules = {
            vehicle_id : 'required',
            vehicle_type : 'required',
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
            // console.log(request)
            driver_model.edit_vehicle_documents(request,function(response,msg,code){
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

/* for use to the edit driver intercity documents upload */
router.post("/apply_intercity",function(req,res){  
    var user_id = req.user_id;
    common.decryption(req.body,function(request){  
        var rules = {
            vehicle_front_pic : 'required',
            vehicle_back_pic : 'required',
            inside_pic : 'required',
            other_intercity_evidence : '',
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
            // console.log(request)
            driver_model.save_intercity_documents(request,function(response,msg,code){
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

/* for use to know driver intercity current status */
router.post("/apply_intercity_current_status",function(req,res){
    let user_id = req.user_id;
    common.decryption(req.body,function(request){
        var rules = {
            //type : 'required'
        }
        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else {
            driver_model.apply_driver_intercity_current_status(user_id,function(response,msg,code){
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

/* for use to the add driver bank details */
router.post("/add_bank_info",function(req,res){  
    var user_id = req.user_id;
    common.decryption(req.body,function(request){  
        var rules = {
           /* bank_name : '',
            account_holder_name : '',
            account_number : '',
            routing_number : '',
            bkash_account : '',
            nagad_account : '',
            rocket_account : '',*/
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
            driver_model.add_bank_details(request,function(response,msg,code){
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

/* Used to get drivers details */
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
        else {
            driver_model.details(user_id,function(response,msg,code){
                driver_model.get_settlement_details(user_id, function(settlement_res, settlement_msg, settlement_code){
                    if(settlement_code == 3)
                    {
                        response_data = {
                            code: settlement_code,
                            message: settlement_msg,
                            data: response
                        };
                        common.encryption(response_data,function(responseData){
                            res.status(200);
                            res.json(responseData);
                        })
                    }
                    else
                    {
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
                    }
                })                
            });  
        }
    });
});

/* Used to get drivers details */
router.post("/edit_profile",function(req,res){  
    var user_id = req.user_id;
    common.decryption(req.body,function(request){  
        var rules = {
            name : 'required',
            email : 'required',
            country_code : 'required',
            phone : 'required',
            house_number: 'required',
            location : 'required',
            city : 'required',
            latitude : 'required',
            longitude : 'required',
            emergency_country_code : '',
            emergency_phone : '',
            profile_picture : '',
            postal_code : ''
        }

        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else {
            var unique_key = {'email':request.email,'phone':parseInt(request.phone)};
            driver_model.check_unique(unique_key,'edit',user_id,function(response,msg,code){ 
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
                    driver_model.edit_profile(request,function(response,msg,code){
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
            driver_model.update_device(request,function(response,msg,code){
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

/* update location */
router.post("/update_location",function(req,res){
    user_id = req.user_id;
    common.decryption(req.body,function(request){
        var rules = {
            latitude: 'required',
            longitude: 'required',
            altitude: '',
            ride_id : '',
            h3_resolution_8 : ''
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
            driver_model.update_location(request,function(response,msg,code){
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
            driver_model.add_support_us(request,function(response,msg,code){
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
            driver_model.add_support_us(request,function(response,msg,code){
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

/* service on and off */ 
router.post("/serviceonoff", function(req,res){
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            is_service : 'required',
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
            driver_model.update_service(request,function(response,msg,code){
                if(response == undefined){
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


/* parcel on and off */ 
router.post("/parcel_on_off", function(req,res){
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            parcel : 'required',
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
            driver_model.parcel_on_off(request,function(response,msg,code){
                if(response == undefined){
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
            request.user_id = user_id
            driver_model.notification_list(request,function(response,count_data,msg,code){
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

/* add rate and review */
router.post("/add_rate", function(req,res){  
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            ride_id : 'required',
            customer_id : 'required',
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
            driver_model.add_rate(request,function(response,msg,code){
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
            driver_model.check_ride_status(user_id,function(response,msg,code){ 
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

/* accept ride request */ 
router.post("/accept_request", function(req,res){ 
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
          ride_id: 'required',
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
            driver_model.accept_request(request,function(response,msg,code){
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

/* reject ride request */ 
router.post("/reject_request", function(req,res){ 
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
          ride_id: 'required',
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
            driver_model.reject_request(request,function(response,msg,code){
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

/* arrived ride request */ 
router.post("/arrived_request", function(req,res){ 
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
          ride_id: 'required',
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
            driver_model.arrived_request(request,function(response,msg,code){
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

/* arrived ride request */ 
router.post("/start_request", function(req,res){ 
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
          ride_id: 'required',
          actual_pickup_address:'',
          actual_pickup_latitude:'',
          actual_pickup_longitude:''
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
            driver_model.start_request(request,function(response,msg,code){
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

/* completed ride request */
router.post("/complete_request", function(req,res){ 
    const user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            ride_id: 'required',
            distance : 'required',
            dropoff_address : 'required',                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           
            dropoff_latitude : 'required',
            dropoff_longitude : 'required'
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
            request.user_id = user_id;
            driver_model.complete_request(request,function(response,msg,code){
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

/* cancelled ride request */
router.post("/cancel_request", function(req,res){ 
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            ride_id: 'required',
            reason : ''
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
            driver_model.cancel_request(request,function(response,msg,code){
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

/* completed ride request */
router.post("/ride_details", function(req,res){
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
            request.user_id = user_id;
            driver_model.get_ride_details(request, function(response,msg,code){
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

/* all ride request */
router.post("/my_rides", function(req,res){ 
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            page : 'required',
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
            driver_model.get_my_rides(request,function(response,msg,code){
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


/* all ride request */
router.post("/all_rides", function(req,res){ 
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
           // page : 'required',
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
            driver_model.all_rides(request,function(response,msg,code){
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

/* all ride request */
router.post("/earning_details", function(req,res){ 
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            page : 'required',
            from_date : '',
            to_date : ''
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
            driver_model.get_earning_details(request,function(response,msg,code){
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
            imgUrl : '',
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
            driver_model.send_message(request,function(response,msg,code){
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
            request.user_id = user_id;

            driver_model.chat_history(request,function(response,msg,code){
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

/* Logout */
router.post("/logout",function(req,res){
    common.decryption(req.body,function(request){
        driver_model.logout(req.user_id,function(response,msg,code){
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

/*******************************************************
*********  Notification Start **********************************
********************************************************/

/* Get App Notifications */
router.post("/app_notifications", function(req,res){  
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            user_type : 'required',
            notification_type : 'required',
            page : 'required',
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
            driver_model.app_notifications(request,function(response,msg,code){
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


/* Get Driver Settlement Amount */
router.post("/driver_settlement_amount", function(req,res){  
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            driver_id : 'required',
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
            driver_model.driver_settlement_amount(request,function(response,msg,code){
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

/* Get Driver Settlement Amount */
/*
router.post("/update_driver_settlement_amount", function(req,res){  
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            driver_id : 'required',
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
            driver_model.update_driver_settlement_amount(request,function(response,msg,code){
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
*/
/* for use to the add Driver Preferd Location Daily Twice */
router.post("/add_driver_location_preference",function(req,res){  
    var user_id = req.user_id;
    common.decryption(req.body,function(request){  
        var rules = {
            address : 'required',
            latitude : 'required',
            longitude : 'required'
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
            driver_model.add_driver_location_preference(request,function(response,msg,code){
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

/* all ride request */
router.post("/get_driver_preference_location_today", function(req,res){ 
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            from_date : 'required'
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
            
            driver_model.get_driver_preference_location_today(request,function(response,msg,code){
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


/* for service city list api */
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
router.post("/get_current_promotion",function(req,res){
    var user_id = req.user_id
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
            var page = 1;
            if(request.page != undefined || request.page > 1){
                page = request.page;
            }
            request.page = page;
            request.user_id = user_id;
            driver_model.get_current_promotion(request, function(response,msg,code){ 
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

/* add withdraw request */
router.post("/add_withdraw_request", function(req,res){  
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            amount : 'required',
            payment_type : 'required'
        }
        if(request.payment_account != undefined && request.payment_account != ""){
            rules['payment_account'] = 'required';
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
            common.add_withdraw_request(request,function(response,msg,code){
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


/* all ride request */
router.post("/driver_payment_history", function(req,res){ 
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            page : 'required',
            from_date : '',
            to_date : ''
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
            driver_model.driver_payment_history(request,function(response,msg,code){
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
            req.user_type = 'Driver';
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


/* Notification to Driver */
router.post("/notification_for_service_on", function(req,res){  
    var user_id = req.user_id;
    common.decryption(req.body,function(request){
        var rules = {
            status : ''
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
            driver_model.notification_for_service_on(request, function(response,msg,code){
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
/* Notification for vehicle category*/
router.post("/notification_for_vehicle", function(req,res){
    var user_id = req.user_id;
    common.decryption(req.body,function(request){
        var rules = {
            status : ''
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
            console.log('request-------->', request);
            driver_model.multiple_notification_for_vehicle(request, function(response,msg,code){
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


/* for vehicle make list api */
router.post("/get_vehicle_make_list",function(req,res){  
    common.decryption(req.body,function(request){ 
        var rules = {
            vehicle_type : 'required'
        }
        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else {
            common.get_vehicle_make_list(request, function(response,msg,code){ 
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

/* for vehicle made list api */
router.post("/get_vehicle_make_by_made_list",function(req,res){
    common.decryption(req.body,function(request){ 
        var rules = {
            manufacture_id : 'required'
        }
        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else {
            common.get_vehicle_make_by_made_list(request,function(response,msg,code){ 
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

/* Get Driver Leader Bosrd */
router.post("/driver_leader_board", function(req,res){  
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            type : 'required'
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
            driver_model.driver_leader_board(request,function(response,msg,code){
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

/* make Driver Free on Schedule Call */
router.post("/make_driver_free", function(req,res){  
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            //type : 'required'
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
            driver_model.make_driver_free_on_schedule_ride(request,function(response,msg,code){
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

/* for use to the edit driver intercity documents upload */
router.post("/apply_parcel",function(req,res){
    var user_id = req.user_id;
    common.decryption(req.body,function(request){  
        var rules = {
            type : ''
        }
        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages)
        if (v.fails()) {
            validationFailure(v, res);
        }
        else {
            driver_model.apply_driver_parcel(req.user_id, function(response,msg,code){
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

/* for use to the edit driver intercity documents upload */
router.post("/apply_parcel_current_status",function(req,res){  
    var user_id = req.user_id;
    common.decryption(req.body,function(request){  
        var rules = {
            //type : 'required'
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
            // console.log(request)
            driver_model.apply_driver_parcel_current_status(req.user_id,function(response,msg,code){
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

/* for use to the edit driver intercity documents upload */
router.post("/lookup_polygon",function(req,res){
    var user_id = req.user_id;
    common.decryption(req.body,function(request){ 
        var rules = {
            //type : 'required'
            lon: 'required',
            lat: 'required'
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
            // console.log(request)
            driver_model.lookup_polygon(request, function(response,msg,code){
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

/* for referral driver list*/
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
            driver_model.referrer_user_list(request, function(response,msg,code){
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
            driver_model.referrer_user_customer_list(request, function(response,msg,code){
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


/* insert data into Mongo DB*/
router.post("/insert_driver_data",function(req,res){
    user_id = req.user_id;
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
            request.user_id = user_id
            driver_model.driver_daily_data_insert(request,function(response,msg,code){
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


/* insert data into Mongo DB*/
router.post("/driver_daily_data_insert",function(req,res){
    user_id = req.user_id;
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
            request.user_id = user_id
            driver_model.insert_daily_data(request,function(response,msg,code){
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


/* for Driver Comission */
router.post("/get_driver_comission",(req,res)=>{
    const user_id = req.user_id;
    common.decryption(req.body,function(request){
        let rules = {
            parent_id: 'required',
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
            driver_model.get_driver_comission(request, function(response,msg,code){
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

/* Updated Driver Comission notification */
router.post("/update-driver-comission", function(req,res){
    common.decryption(req.body,function(request){
        var rules = {
            security_key: 'required',
            parent_id : 'required'
        }
        const messages = {
            'required': t('required'),
        }
        var v = Validator.make(request, rules, messages);
        if (v.fails()) {
            validationFailure(v, res);
        }
        else{
            Driver.vehicle_driver_comission_notification(request,function(response,msg,code){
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