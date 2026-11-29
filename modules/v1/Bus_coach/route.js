var express = require('express');
var bus_coach_model = require('./bus_coach_model');
var common = require('../../../config/common');
var globals = require('../../../config/constants');
var template = require('../../../config/template');
var con = require('../../../config/database');
var Validator = require('Validator');
const { t } = require('localizify');
var moment = require('moment');
var randomstring = require("randomstring");
var momentDurationFormatSetup = require("moment-duration-format");
const {validationFailure} = require("../../../helper/validation_failure");
app = express();
var router = express.Router();

/** 
  * this api will use to get cities which will be added by the bus company
*/
router.post("/get_city_list",function(req,res){  
    common.decryption(req.body,function(request){  
        bus_coach_model.get_city_list(function(response,msg,code){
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

/** 
  * this api will use to search the busses accordingly given parameter
  * @from_place user need to enter from place
  * @to_place user need to enter destination place
  * @journey_date user need to enter journey date
  * @bus_type user must enter the bus type
*/
router.post("/search_bus_coach", function(req,res){  
	var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            from_place : 'required',
            to_place : 'required',
            schedule_date: 'required',
            bus_type : 'required',
            page : 'required'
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
        	bus_coach_model.get_bus_coach(request,function(response,msg,code){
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

/** 
  * this api will use to get booked seats in the bus
  * @route id user need to pass the route id 
  * @bus id user need to pass the bus id 
*/
router.post("/seat_availability", function(req,res){ 
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            route_id : 'required',
            bus_id : 'required',  //  need to pass date so we can get list from that featured
            schedule_date: 'required',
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
            bus_coach_model.get_seat_availability(request,function(response,msg,code){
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

/** 
  * this api will use to get all the mediator points 
  * which comes between source and destination place
  * @route id user need to pass the route id 
  * @bus id user need to pass the bus id 
*/
router.post("/get_mediator_points", function(req,res){ 
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            route_id : 'required',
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
            bus_coach_model.get_mediator_points(request,function(response,msg,code){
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

/** 
  * this api will use to bus booking 
  * with the parameter of the selected seats and route id 
  * @seat choice user need to pass selected seat 
*/
router.post("/seats_booking", function(req,res){ 
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            is_book_type_all : 'required|in:0,1',   // 0 => no and 1 => yes
            route_id : 'required',
            bus_id : 'required',
            per_seat_amount : 'required',
            // seat_selected : 'required',
            schedule_date : 'required',
            payment_type : 'required',
            amount : 'required',
            promocode : '',
        }
        if (request.is_book_type_all != 0) {
            rules['total_seats'] = 'required';
            rules['seat_selected'] = 'required';
        }
        if (request.promocode != undefined) {
            rules['promocode_id'] = 'required';
            rules['promocode_type'] = 'required';
            rules['promocode_amount'] = 'required';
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
            bus_coach_model.bus_seat_booking(request,function(response,msg,code){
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

/** 
  * this api will use to cancel bus ride request 
  * with the ride id through cancel the ride id  
  * @ride_id for cancel the ride request 
*/
router.post("/cancel_booking", function(req,res){  
    var user_id = req.user_id;
    common.decryption(req.body,function(request){ 
        var rules = {
            booking_id : 'required',
            reason : 'required',
            feedback : ''  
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
            bus_coach_model.cancel_booking(request,function(response,msg,code){ 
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

/** 
  * this api will use to confirm bus ride request 
  * with the ride id through confirm the ride id  
  * @ride_id for confirm the ride request 
*/
router.post("/confirm_booking", function(req,res){  
    var user_id = req.user_id;
    common.decryption(req.body,function(request){ 
        var rules = {
            booking_id : 'required',
            payment_type : 'required',
            transaction_id : '',
            wallet : ''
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
            bus_coach_model.confirm_booking(request,function(response,msg,code){ 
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
                        // data: response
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

/** 
  * this api will use to get bus booking details 
  * with the ride id through get the booking details  
  * @ride_id for get booking details 
*/
router.post("/booking_details", function(req,res){  
    var user_id = req.user_id;
    common.decryption(req.body,function(request){ 
        var rules = {
            booking_id : 'required',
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
            bus_coach_model.get_booking_details(request,function(response,msg,code){ 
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

/** 
  * this api will use to add rate to bus company 
  * with the company id through add rate  
  * @booking_id for add rate to company 
*/
router.post("/add_rate", function(req,res){  
    var user_id = req.user_id
    common.decryption(req.body,function(request){
        var rules = {
            booking_id : 'required',
            bus_company_id : 'required',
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
            bus_coach_model.add_rate(request,function(response,msg,code){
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


module.exports = router;