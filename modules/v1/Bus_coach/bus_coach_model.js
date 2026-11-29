var con = require('../../../config/database');
var globals = require('../../../config/constants');
var common = require('../../../config/common');
var asyncLoop = require('node-async-loop');
var datetime = require('node-datetime');
var dateFormat = require('dateformat');
const {randomHash} = require('crypto-magic');
var moment = require('moment');
var momentDurationFormatSetup = require("moment-duration-format");
var convert = require('object-array-converter');
var cryptoLib = require('cryptlib');
var shaKey = cryptoLib.getHashSha256(globals.key, 32);
var async = require('async');

const { t } = require('localizify');

var Bus_coach = {
    
    /* used to get the city list  */ 
    get_city_list : function (req,callback) {
        con.query("SELECT * FROM tbl_bus_station", function (err, result, fields) {
            if (!err && result.length > 0) {
                callback(result, t('text_city_list_found'), 1);
            }
            else {
                callback(null, t('text_city_list_not_found'), 2);
            }
        });  
    },

    /* get bus boach accordingly given parameter */
    get_bus_coach : function (req,callback) {   //  date wise check into the tbl_bus_booking
        let day_name = moment(req.schedule_date).format("dddd");
        var currentdate=dateFormat('yyyy-mm-dd');
        var currenttime=dateFormat('HH:MM:ss');
        var timeValid ='';
        if (currentdate == req.schedule_date) {
            timeValid =  "AND start_time >= '"+currenttime+"'";
        }
        con.query("SELECT r.* FROM tbl_bus_route r join tbl_bus_coach b ON r.bus_id = b.id WHERE b.bus_type = '"+req.bus_type+"' AND r.start_point = '"+req.from_place+"' AND r.end_point = '"+req.to_place+"' AND r.status = 'Active' "+timeValid+" LIMIT " + ((req.page - 1) * globals.per_page) + "," + globals.per_page + " ",function(err, result, fields){  
            // console.log(this.sql); return false;
            if(!err){
                if (result.length > 0) {
                    var myarray = [];
                    var row = 0;
                    asyncLoop(result, function (item, next)
                    {
                        Bus_coach.get_bus(item.bus_id,day_name,function(busResult){
                            if (busResult != null) {
                                bus_item = {
                                    route_id : item.id,
                                    bus_id : busResult.id,
                                    date : req.schedule_date,
                                }
                                Bus_coach.get_available_seats(bus_item, function(availabilityResult){
                                    item['available_seats'] = parseInt(busResult.total_seat) - parseInt((availabilityResult) ? availabilityResult : 0); 
                                    if (item['available_seats'] > 0 ) {
                                        item['bus_details'] = busResult; 
                                        myarray[row] = item;
                                        row++;
                                        next();
                                    }
                                    else {
                                        next();        
                                    }
                                });
                            }
                            else {
                                next();
                            }
                        });
                    }, function ()
                    {
                        if (myarray.length > 0) {
                            callback(myarray,t('text_bus_routes_found'),1)       
                        }
                        else {
                            callback(null,t('text_bus_routes_not_found'),2)          
                        }
                    });   
                }    
                else {
                    callback(null,t('text_bus_routes_not_found'),2)   
                }
            }   
            else {
                callback(null,t('text_bus_routes_not_found'),2)   
            }   
        });
    },

    /* get bus availability accoridingly given parameter */
    get_available_seats : function(busitems, callback) {
        // route_id = '"+busitems.route_id+"' AND 
        con.query("SELECT SUM(bus_seats) as total_seat FROM tbl_bus_booking WHERE bus_id = '"+busitems.bus_id+"' AND date_time = '"+busitems.date+"' AND status IN ('Confirmed', 'Completed') ",function(err, totalSeatResult, fields){ 
            if (!err) {
                if (totalSeatResult.length > 0) {
                    callback(totalSeatResult[0].total_seat);
                }
                else {
                    callback(null);    
                }
            }
            else {
                callback(null);
            }
        });                     
    },

    /* get bus accordingly get bus id from routes */
    get_bus : function (bus_id,day_name,callback) {
        con.query("SELECT b.*,bc.name as company_name FROM tbl_bus_coach as b JOIN tbl_bus_company as bc ON bc.id = b.bus_company_id WHERE b.id = '"+bus_id+"'",function(err, result, fields){
            if(!err){ 
                if (result.length > 0) {
                    var bus_result = result[0];
                    delete bus_result.seat_layout;
                    var array = (bus_result.working_days).split(',');
                    var availableDay = array.includes(day_name);
                    if (availableDay == true) {
                        callback(bus_result)   
                    }            
                    else {
                        callback(null)   
                    }
                }
                else {
                    callback(null, t('text_user_err'), 0);
                }
            }
            else {
                callback(null, t('text_user_err'), 0);
            }
            
        });
    },

    /* get seat availability from given route id and bus id */
    get_seat_availability : function(req, callback) {
        con.query("SELECT *, CONVERT(seat_layout using utf8) as seat_layout FROM tbl_bus_coach where id = "+req.bus_id+" ",function(err, result, fields){  //  checks every time err as well result
            if (!err) {
                if (result.length > 0) {
                    var busDetails = result[0];
                    // route_id = "+req.route_id+" AND
                    con.query("SELECT seat_choice FROM tbl_bus_booking where  bus_id = "+req.bus_id+" AND date_time = '"+req.schedule_date+"' AND status NOT IN('Auto_rejected','Cancelled') ",function(err, bookingResult, fields){  //  checks every time err as well result
                        if (!err) {
                            if (bookingResult.length > 0) {
                                var availableSeat = ''; 
                                for(let i of bookingResult){
                                    if (availableSeat != '') {
                                        availableSeat = availableSeat.concat(',', (i.seat_choice));
                                    }
                                    else {
                                        availableSeat = availableSeat.concat('', (i.seat_choice));   
                                    }
                                }
                                var seat_layout = JSON.parse(busDetails.seat_layout);
                                var seat_array = availableSeat.split(',').map(Number);
                                let bookedSeat = new Array();
                                asyncLoop(seat_layout, function (item, next) {
                                    item.is_booked = '0';   // 0 for false and 1 for true   
                                    if (seat_array.length > 0) {
                                        if (seat_array.includes(item.seat_no) == true) {
                                            item.is_booked= '1';
                                        }    
                                    }

                                    bookedSeat.push(item);  
                                    next();
                                }, function () { });

                                var params = {
                                    total_seat : busDetails.total_seat,
                                    total_cols : busDetails.total_cols,
                                    seat_layout : bookedSeat,
                                    booked_seats : (availableSeat.split(',')),
                                }
                                callback(params,t('text_seat_booked_found'),1)
                            }
                            else {
                                var seat_layout = (busDetails.seat_layout != "" && busDetails.seat_layout != undefined ) ? JSON.parse(busDetails.seat_layout) : [];
                                let bookedSeat = new Array();
                                if (seat_layout.length > 0) {
                                    asyncLoop(seat_layout, function (item, next) {
                                        item.is_booked = '0';   // 0 for false and 1 for true   
                                        bookedSeat.push(item);  
                                        next();
                                    }, function () { });    
                                }
                                var params = {
                                    total_seat : busDetails.total_seat,
                                    total_cols : busDetails.total_cols,
                                    seat_layout : bookedSeat,
                                    booked_seats : [],
                                }
                                callback(params, t('text_seat_booked_found'), 1);                   
                            }
                        }
                        else {
                            callback(null, t('text_user_err'), 0);
                        }
                    });
                }
                else {
                    callback(null, t('text_user_err'), 0);   
                }
            }
            else {
                callback(null, t('text_user_err'), 0);   
            }
        });
    },

    /* get all mediator points from given route id */
    get_mediator_points : function (req, callback) {
        con.query("SELECT start_point,start_time,end_point,end_time FROM tbl_bus_route WHERE id = '" + req.route_id + "' ", function (err, routeResult, fields) {
            if (!err) {
                if (routeResult.length > 0) {
                    var routeResult = routeResult[0];
                    con.query("SELECT location, time FROM tbl_mediator_points WHERE route_id = '" + req.route_id + "' ", function (err, result, fields) {
                        if (!err) {
                            if (result.length > 0) {
                                var result = {
                                    routes : routeResult,
                                    mediator_point : result,
                                }
                                callback(result, t('text_mediator_points_found'), 1);
                            }
                            else {
                                var result = {
                                    routes : routeResult,
                                    // mediator_point : result,
                                }
                                callback(result, t('text_mediator_points_not_found'), 2);
                            }
                        }
                        else {
                            callback(null, t('text_user_err'), 0);
                        }
                    });
                }
                else {
                    callback(null, t('text_user_err'), 0);    
                }
            }
            else {
                callback(null, t('text_user_err'), 0);
            }
            
        });
    },

    /* use to book a bus by given parameter */
    bus_seat_booking : function(req, callback) {
        var params = {
            user_id : req.user_id,
            route_id : req.route_id,
            bus_id : req.bus_id,
            date_time : req.schedule_date,
            amount :req.amount,
            per_seat_amount : req.per_seat_amount,
            payment_type : req.payment_type,
            status : 'Completed',
        };
        if (req.is_book_type_all == 1) {
            params.bus_seats = req.total_seats;
            params.seat_choice =((req.seat_selected).replace( /[{ ' ' }]/g, ''));
        }
        if (req.promocode != undefined && req.promocode != '') {
            params.promocode_amount = req.promocode_amount;
            params.promocode_type = req.promocode_type;
            params.amount_type = req.amount_type;
            params.promocode_id = req.promocode_id;
            params.promocode_name = req.promocode;
        }
        // check its going to be all seat or not  0 will be selective one and 1 will declare  all the bus
        con.query("SELECT * FROM tbl_settings", function (err, user_settings, fields) {  
            var driver_percent, owner_percent,nearby_radius;
            for( var i = 0, len = user_settings.length; i < len; i++ ) {
              if( user_settings[i]['attribute_name'] === 'owner_percent' ) {
                owner_percent = user_settings[i]['attribute_value'];
              } else if( user_settings[i]['attribute_name'] === 'driver_percent' ) { 
                driver_percent = user_settings[i]['attribute_value'];
              } else if( user_settings[i]['attribute_name'] === 'distance_radius' ) { 
                nearby_radius = user_settings[i]['attribute_value'];
              }
            }
            params.splitting_ratio = driver_percent+':'+owner_percent;

            // select seat put at above
            con.query("SELECT * FROM tbl_bus_route where id = "+req.route_id+"", function (err, routeResult, fields) { 
                if (!err) {
                    if (routeResult.length > 0) {
                        var route_details =routeResult[0];
                        con.query("SELECT *,CONVERT(seat_layout using utf8) as seat_layout FROM tbl_bus_coach WHERE id = '" + req.bus_id + "'", function (err, bus_details, fields) {  
                            if (!err) {
                                if (bus_details.length > 0) { 
                                    var tot_amount = req.amount;
                                    var owner_earning = ((tot_amount * owner_percent) / 100).toFixed(2);
                                    var driver_earning = ((tot_amount * driver_percent) / 100).toFixed(2);
                                    params['bus_details'] = JSON.stringify(bus_details[0]);
                                    params['bus_company_id'] = bus_details[0].bus_company_id;
                                    params['start_time'] = route_details.start_time;
                                    params['end_time'] = route_details.end_time;
                                    // 1 for selective and 0 for all
                                    if (req.is_book_type_all == 1) {
                                        let seat_params = {
                                            'route_id' :req.route_id,
                                            'bus_id' :req.bus_id,
                                            'schedule_date':req.schedule_date,
                                            'seat_selected' :req.seat_selected    
                                        }
                                        Bus_coach.get_selected_seats(seat_params, function(bookedResult) {
                                            var base_amount = req.amount;
                                            // apply promocode amount
                                            var promocode_amount = 0;
                                            if (req.promocode != undefined) {
                                                if (req.amount_type == "Percentage") {
                                                    var percent_amount =  ((parseFloat(tot_amount) * parseFloat(req.promocode_amount))/100);
                                                    promocode_amount = percent_amount;
                                                    tot_amount = parseFloat(tot_amount) - parseFloat(percent_amount);   
                                                    owner_earning = ((tot_amount * owner_percent) / 100);
                                                }
                                                else {
                                                    if (parseFloat(req.promocode_amount) >= parseFloat(tot_amount)) {
                                                        promocode_amount = parseFloat(tot_amount);
                                                        tot_amount = "0";
                                                        owner_earning = "0";
                                                    }
                                                    else {
                                                        tot_amount = parseFloat(tot_amount) - parseFloat(req.promocode_amount);
                                                        promocode_amount = parseFloat(req.promocode_amount);
                                                        owner_earning = ((tot_amount * owner_percent) / 100);
                                                    }
                                                }
                                            }
                                            // check booked result available or not.
                                            if (typeof bookedResult !== 'undefined' ) { 
                                                // booked result 0 will shows already book that seat and 1 will define not booked yet
                                                if (bookedResult == 0) {
                                                    //apply promocode and deduct from list
                                                    if (req.promocode != undefined) {
                                                        params['promocode'] = JSON.stringify({
                                                            promocode: req.promocode,
                                                            promocode_id: req.promocode_id,
                                                            promocode_type: req.promocode_type,
                                                            discount: req.promocode_amount
                                                        });
                                                        con.query('INSERT INTO tbl_usedpromocode SET ? ', {
                                                            promocode_id: req.promocode_id,
                                                            promocode: req.promocode,
                                                            user_id: req.user_id,
                                                            amount: req.promocode_amount
                                                        });
                                                        con.query('UPDATE tbl_promocode SET count = count - 1 WHERE id = "' + req.promocode_id + '"');
                                                    }

                                                    
                                                    params['amount'] = tot_amount;
                                                    params['base_fare'] = base_amount;
                                                    params['status'] = 'Completed';
                                                    params['completed_at'] = dateFormat('yyyy-mm-dd HH:MM:ss');
                                                    params['bus_company_earning'] =  driver_earning;
                                                    params['owner_earning'] =  owner_earning;
                                                    params['promocode_amount'] =  promocode_amount;
                                                    
                                                    Bus_coach.add_bus_booking ( params,function(book_id,msg,code){
                                                        // if (book_id > 0) {
                                                            if (params.promocode_type != 1) {
                                                                var ride_id_params = {
                                                                    'booking_id' : book_id,
                                                                    'status' : 'Deleted'
                                                                }
                                                                con.query('UPDATE tbl_promocode_request  SET ?  WHERE user_id=?  AND name=? AND promocodetype=? AND status=?', [ride_id_params, req.user_id, params.promocode_name, params.promocode_type, 'Verified'],function(err){ });    
                                                            }
                                                            var promocode_id_params = {
                                                                'booking_id' : book_id
                                                            }
                                                            con.query('UPDATE tbl_usedpromocode  SET ?  WHERE user_id=?  AND promocode_id=? AND booking_id = 0 ', [promocode_id_params, req.user_id, params.promocode_id],function(err){ });

                                                            Bus_coach.set_free_seat(book_id, function(order_status, msg,code){ });
                                                            callback({ id: book_id }, t('text_bus_booked'), '1')
                                                        // } 
                                                        // else {
                                                        //     callback(null, t('text_seats_not_available'), 0);        
                                                        // }
                                                    });
                                                }
                                                else {
                                                    callback(null, t('text_seats_not_available'), 0);    
                                                }
                                            }
                                            else {
                                                params['amount'] = tot_amount;
                                                params['base_fare'] = base_amount;
                                                params['status'] = 'Completed';
                                                params['completed_at'] = dateFormat('yyyy-mm-dd HH:MM:ss');
                                                params['bus_company_earning'] =  driver_earning;
                                                params['owner_earning'] =  owner_earning;
                                                params['promocode_amount'] =  promocode_amount;
                                                //apply promocode and deduct from list
                                                if (req.promocode != undefined) {
                                                    params['promocode'] = JSON.stringify({
                                                        promocode: req.promocode,
                                                        promocode_id: req.promocode_id,
                                                        promocode_type: req.promocode_type,
                                                        discount: req.promocode_amount
                                                    });
                                                    con.query('INSERT INTO tbl_usedpromocode SET ? ', {
                                                        promocode_id: req.promocode_id,
                                                        promocode: req.promocode,
                                                        user_id: req.user_id,
                                                        amount: req.promocode_amount
                                                    });
                                                    con.query('UPDATE tbl_promocode SET count = count - 1 WHERE id = "' + req.promocode_id + '"');
                                                }
                                                const bus_params = params;
                                                Bus_coach.add_bus_booking ( bus_params,function(book_id,msg,code){ 
                                                    if (book_id > 0) {
                                                        if (params.promocode_type != 1) {
                                                            var ride_id_params = {
                                                                'booking_id' : book_id,
                                                                'status' : 'Deleted'
                                                            }
                                                            con.query('UPDATE tbl_promocode_request  SET ?  WHERE user_id=?  AND name=? AND promocodetype=? AND status=?', [ride_id_params, req.user_id, params.promocode_name, params.promocode_type, 'Verified'],function(err){ });    
                                                        }
                                                        var promocode_id_params = {
                                                            'booking_id' : book_id
                                                        }
                                                        con.query('UPDATE tbl_usedpromocode  SET ?  WHERE user_id=?  AND promocode_id=? AND booking_id = 0 ', [promocode_id_params, req.user_id, params.promocode_id],function(err){ });

                                                        callback({ id: book_id }, t('text_bus_booked'), '1')
                                                        Bus_coach.set_free_seat(book_id, function(order_status, msg,code){ });
                                                    }
                                                    else {
                                                        callback(null, t('text_seats_not_available'), 0);    
                                                    }
                                                });
                                            }
                                        });    
                                    }
                                    else {
                                        var total_seat = bus_details[0].total_seat;
                                        let seat_params = {
                                            'route_id' :req.route_id,
                                            'bus_id' :req.bus_id,
                                            'total_seat' : total_seat,
                                            'schedule_date':req.schedule_date,
                                        }
                                        Bus_coach.get_booked_seat(seat_params, function(bookedResult) {
                                            var base_amount = req.amount;
                                            var tot_amount = req.amount;
                                            var owner_earning = ((tot_amount * owner_percent) / 100).toFixed(2);
                                            var driver_earning = ((tot_amount * driver_percent) / 100).toFixed(2);
                                            var availableSeat = []; 
                                            // get all available seats
                                            if (typeof bookedResult == 'undefined') {
                                                for (var i=1; i<=total_seat; i++) { 
                                                    availableSeat.push(i);
                                                }    
                                            }
                                            else {
                                                for (var i=1; i<=total_seat; i++) { 
                                                    if (bookedResult.includes(i) == false) {
                                                        availableSeat.push(i);
                                                    }
                                                }   
                                            }
                                            var promocode_amount = 0;
                                            if (req.promocode != undefined) {
                                                if (req.promocode_type == "Percentage") {
                                                    var percent_amount =  ((parseFloat(tot_amount) * parseFloat(req.promocode_amount))/100);
                                                    promocode_amount = percent_amount;
                                                    tot_amount = parseFloat(tot_amount) - parseFloat(percent_amount);   
                                                    owner_earning = ((tot_amount * owner_percent) / 100);
                                                }
                                                else {
                                                    if (parseFloat(req.promocode_amount) >= parseFloat(tot_amount)) {
                                                        promocode_amount = parseFloat(tot_amount);
                                                        tot_amount = "0";
                                                        owner_earning = "0";
                                                    }
                                                    else {
                                                        tot_amount = parseFloat(tot_amount) - parseFloat(req.promocode_amount);
                                                        promocode_amount = parseFloat(req.promocode_amount);
                                                        owner_earning = ((tot_amount * owner_percent) / 100);
                                                    }
                                                }
                                            }
                                            //apply promocode and deduct from list
                                            if (req.promocode != undefined) {
                                                params['promocode'] = JSON.stringify({
                                                    promocode: req.promocode,
                                                    promocode_id: req.promocode_id,
                                                    promocode_type: req.promocode_type,
                                                    discount: req.promocode_amount
                                                });
                                                con.query('INSERT INTO tbl_usedpromocode SET ? ', {
                                                    promocode_id: req.promocode_id,
                                                    promocode: req.promocode,
                                                    user_id: req.user_id,
                                                    amount: req.promocode_amount
                                                });
                                                con.query('UPDATE tbl_promocode SET count = count - 1 WHERE id = "' + req.promocode_id + '"');
                                            }

                                            params['bus_seats'] = availableSeat.length;
                                            params['seat_choice'] = availableSeat.toString();
                                            params['amount'] = tot_amount;
                                            params['base_fare'] = base_amount;
                                            params['status'] = 'Completed';
                                            params['completed_at'] = dateFormat('yyyy-mm-dd HH:MM:ss');
                                            params['bus_company_earning'] =  driver_earning;
                                            params['owner_earning'] =  owner_earning;
                                            if (promocode_amount > 0) {
                                                params.promocode_amount = promocode_amount;
                                            }
                                            Bus_coach.add_bus_booking ( params,function(book_id,msg,code){ 
                                                if (book_id > 0) {
                                                    if (params.promocode_type != 1) {
                                                        var ride_id_params = {
                                                            'booking_id' : book_id,
                                                            'status' : 'Deleted'
                                                        }
                                                        con.query('UPDATE tbl_promocode_request  SET ?  WHERE user_id=?  AND name=? AND promocodetype=? AND status=?', [ride_id_params, req.user_id, params.promocode_name, params.promocode_type, 'Verified'],function(err){ });    
                                                    }
                                                    var promocode_id_params = {
                                                        'booking_id' : book_id
                                                    }
                                                    con.query('UPDATE tbl_usedpromocode  SET ?  WHERE user_id=?  AND promocode_id=? AND booking_id = 0 ', [promocode_id_params, req.user_id, params.promocode_id],function(err){ });

                                                    callback({ id: book_id }, t('text_ride_placed'), '1')
                                                    Bus_coach.set_free_seat(book_id, function(order_status, msg,code){ });
                                                }
                                                else {
                                                    callback(null, t('text_seats_not_available'), 0);    
                                                }   
                                            });
                                        });
                                    }
                                }
                                else {
                                    callback(null, t('text_bus_details_not_found'), 2);
                                }
                            }
                            else {
                                callback(null, t('text_user_err'), 0);    
                            }
                        });
                    }
                    else {
                        callback(null, t('text_bus_routes_not_found'), 0);    
                    }
                }
                else {
                    callback(null, t('text_user_err'), 0);
                }
            });
        });
    },

    //set free seat for other
    set_free_seat(id) {
        var interval = setInterval((id) => {
            //get order details
            Bus_coach.get_order_detail_check(id, (resRide) => {
                if (resRide.status == "Completed" && resRide.payment_status == "Unpaid") {
                    //update flag ad the remove entry from the list
                    // Bus_coach.get_customer_name(resRide.customer_id, function(name){
                        //prepare and send push notification to driver
                        // common.prepare_notification({sender_id: '0',receiver_id: resRide.customer_id , action_id: id, msg: t('push_msg_booking_auto_rejected'), tag: 'BookingAutoRejected', title: 'Booking Auto Rejected',add_notification : 1,sender_type:"Admin", receiver_type:"Customer",title: 'AutoRejected',status: 'AutoRejected',name:name})
                        
                        //add order request

                        con.query("DELETE FROM tbl_usedpromocode WHERE booking_id = '"+id+"' AND user_id = '" + resRide.user_id + "' AND promocode_id='" + resRide.promocode_id+ "'",function(err, result, fields) { });
                                    
                        con.query('UPDATE tbl_promocode SET count = count + 1 WHERE id = "' + resRide.promocode_id + '"', function(err){ });
                        
                        // if (resRide.promocode_type != 1) {


                        var promocode_params = {
                            'status' : 'Verified'
                        }
                        con.query('UPDATE tbl_promocode_request  SET ?  WHERE user_id=? AND booking_id=? AND name=?', [promocode_params, resRide.user_id,id, resRide.promocode_name],function(err){ });
                        con.query("UPDATE tbl_bus_booking SET status = 'Auto_rejected' ,autorejected_at='"+dateFormat('yyyy-mm-dd HH:MM:ss')+"'   WHERE id = '"+resRide.id+"'",function(err){  });
                    // })    
                }
                else {
                    clearInterval(interval)
                    return
                    Customer.get_driver_detail(resRide.driver_id, (resDriver) => {
                        resRide.driver_detail = resDriver
                        cb(resRide, t('data_found'), '1')
                    })
                }

            })
        }, 60000, id);  // 1 min interval
    },

    //get order details
    get_order_detail_check : function(id, callback) {
        con.query('SELECT * FROM tbl_bus_booking WHERE id=' + id, function(err, result) {
            if (!err && result[0] != undefined) {
                callback(result[0], t('data_found'), '1')
            } else {
                callback(null, t('data_not_found'), '2');
            }
        }); //end select query
    },

    /* use to add ride by given parameter */
    add_bus_booking : function ( req,callback ) {
        con.query('INSERT INTO tbl_bus_booking SET ?', req, function (err, result, fields) {
            if (!err) {
                callback(result.insertId, t('ride_added_successfully'), 1);
            }
            else {
                callback(null, t('ride_fails_to_added'), 0);
            }
        });
    },

        /* use to cancel bus booking */
    cancel_booking : function ( req, callback ) {
        con.query("SELECT * FROM tbl_bus_booking WHERE id = " + req.booking_id + " AND user_id='" + req.user_id + "'", function(err, result, fields) { 
            if (!err) { 
                if (result[0] != undefined) { 
                    var booking_details = result[0];
                    var booking_datetime = moment(booking_details.date_time).format('YYYY-MM-DD')+' '+booking_details.start_time;
                    // if (booking_details.status == "Pending" || booking_details.status == "Completed") { 
                    var currentTime=dateFormat('yyyy-mm-dd HH:MM:ss');
                    
                    if (currentTime <= booking_datetime) { 
                        // cancel params 
                        var cancel_param = {
                            status: 'Cancelled',
                            cancel_by: 'Customer',
                            cancelled_at : currentTime,
                            cancel_reason: req.reason,
                        }
                        if (req.feedback != undefined && req.feedback != '') {
                            cancel_param['feedback'] = req.feedback;
                        }

                        // used promocode deleted which applied before
                        con.query("DELETE FROM tbl_usedpromocode WHERE booking_id= '"+booking_details.id+"' AND user_id = '" + booking_details.user_id + "' AND promocode_id='" + booking_details.promocode_id+ "'",function(err, result, fields) {  });
                        // used promocode deleted which applied before
                        con.query('UPDATE tbl_promocode SET count = count + 1 WHERE id = "' + booking_details.promocode_id + '"', function(err){  });
                        var promocode_params = {
                            'status' : 'Verified'
                        }
                        // used promocode deleted which applied before
                        con.query('UPDATE tbl_promocode_request  SET ?  WHERE user_id=? AND booking_id=? AND name=? ', [promocode_params, booking_details.user_id,booking_details.id, booking_details.promocode_name],function(err){  });

                        con.query("UPDATE tbl_bus_booking SET ? WHERE id = " + req.booking_id, cancel_param, function(err, result_ord, fields) {
                            // add amount into  wallet history
                            var wallet_params = {
                                customer_id: req.user_id,
                                bus_booking_id : req.booking_id,
                                bus_id : booking_details.bus_id,
                                amount: booking_details.amount,
                                description: 'Credited cancel booking amount',
                                transaction_id : '',
                                status: 'Booking',
                                type: 'Credited',
                                currentdate : dateFormat('yyyy-mm-dd')
                            };
                            con.query('INSERT INTO tbl_wallet SET ?', wallet_params, function(err, addResult, fields) {
                                con.query("UPDATE tbl_user SET wallet = wallet + "+booking_details.amount+" WHERE id = '" + req.user_id + "' ", function (err, result, fields) { });  
                                // console.log(this.sql)
                                // if (!err) {
                                    callback(true, t('booking_canceled'), '1');
                                    // console.log('holla');
                                // } else {
                                //     callback(null, t('text_user_err'), '0');
                                // }
                            });
                        });
                    }
                    else if (booking_details.status == "Cancelled") {
                        callback(null, t('text_bus_booking_already_cancelled'), '0');
                    } 
                    else {
                        callback(null, t('text_bus_booking_not_cancelled'), '0');
                    }
                }
                else {
                    callback(null, t('text_bus_booking_not_found'), '2');
                }
            }
            else {
                callback(null, t('text_user_err'), '0');
            }
        });
    },


    // confirm_booking through ride id
    confirm_booking : function( req, callback ) {
        con.query("SELECT * FROM tbl_bus_booking WHERE id = " + req.booking_id + " AND status='Completed' AND user_id=" + req.user_id, function(err, result, fields) {
            if (!err) { 
                if (result[0] != undefined) {
                    var bookingResult = result[0];
                    
                    var booking_datetime = moment(bookingResult.date_time).format('YYYY-MM-DD')+' '+bookingResult.end_time;
                    
                    var currentTime=dateFormat('yyyy-mm-dd HH:MM:ss');
                    
                    //payment type check
                    if (req.payment_type == 'Wallet') { 
                        Bus_coach.get_customer_name_image(req.user_id, function(userResult){
                            if (parseFloat(userResult.wallet)  >= parseFloat(bookingResult.amount) ) {
                                con.query("UPDATE tbl_bus_booking SET ? WHERE id = " + req.booking_id, { payment_type:'Wallet',confirmed_at : currentTime, status: 'Confirmed', payment_status: "Paid", wallet: bookingResult.amount }, function(err, result_ord, fields) {
                                    if (!err) {
                                        //add wallet history
                                        var params = {
                                            customer_id: req.user_id,
                                            bus_booking_id : req.booking_id,
                                            bus_id : bookingResult.bus_id,
                                            amount: bookingResult.amount,
                                            description: 'Pay amount for bus booking',
                                            transaction_id : '',
                                            status: 'Booking',
                                            type: 'Debited',
                                            currentdate : dateFormat('yyyy-mm-dd')
                                        };
                                        con.query('INSERT INTO tbl_wallet SET ?', params, function(err, result, fields) {
                                            con.query("UPDATE tbl_user SET ? WHERE id = " + req.user_id, { wallet: (parseFloat(userResult.wallet) - parseFloat(bookingResult.amount))}, function(err,result,fields){
                                                // Customer.get_customer_name(req.user_id, function(name) {
                                                    // common.prepare_notification({
                                                    //     sender_id: req.user_id,
                                                    //     name:name,
                                                    //     sender_type:'Customer',
                                                    //     receiver_type:'Driver',
                                                    //     receiver_id: rideResult.driver_id,
                                                    //     action_id: req.ride_id,
                                                    //     msg: t('push_msg_ride_confirmed'),
                                                    //     tag: 'RideConfirmed',
                                                    //     title: 'Ride Confirmed',
                                                    //     status: 'Confirmed',
                                                    //     add_notification : 1
                                                    // })
                                                    var mapping_params = {
                                                        user_id : req.user_id,
                                                        ride_id : req.booking_id,
                                                        order_datetime : booking_datetime,
                                                        type : 'Bus',
                                                    }
                                                    con.query('INSERT INTO tbl_ride_mapping SET ?', mapping_params, function(err, result, fields) { 
                                                        callback(true, t('text_booking_confirmed'), '1');
                                                    });
                                                // })
                                            });
                                        });
                                    } else {
                                        callback(null, t('text_user_err'), '0');
                                    }
                                });        
                            }
                            else {
                                callback(null, t('ride_unavailable_balance'), '0');
                            }
                        })
                    }
                    else if (req.payment_type == 'Card') {
                        var wallet_amount = 0;
                        if (req.wallet > 0 ) {
                            wallet_amount = parseFloat(req.wallet);
                        }
                        var transaction_id = '';
                        if (req.transaction_id != undefined ) {
                            transaction_id = req.transaction_id;
                        }
                        con.query("UPDATE tbl_bus_booking SET ? WHERE id = " + req.booking_id, { payment_type:'Card', confirmed_at : currentTime,transaction_id:req.transaction_id, status: 'Confirmed', payment_status: "Paid", wallet: wallet_amount}, function(err, result_ord, fields) {
                            if (!err) {
                                //add wallet history
                                if (wallet_amount > 0) {
                                    var params = {
                                        customer_id: req.user_id,
                                        bus_booking_id : req.booking_id,
                                        bus_id : bookingResult.bus_id,
                                        amount: wallet_amount,
                                        description: 'pay amount for booking',
                                        transaction_id : '',
                                        status: 'Booking',
                                        type: 'Debited',
                                        currentdate : dateFormat('yyyy-mm-dd')
                                    };
                                    con.query('INSERT INTO tbl_wallet SET ?', params, function(err, result, fields) {
                                        con.query("UPDATE tbl_user SET ? WHERE id = " + req.user_id, { wallet: '0' },function(err, result, fields) {
                                        });
                                    });    
                                }
                                // var booking_datetime = (moment(bookingResult.date_time).format('YYYY-MM-DD'))+' '+route_details[0].end_time;
                                var mapping_params = {
                                    user_id : req.user_id,
                                    ride_id : req.booking_id,
                                    order_datetime : booking_datetime,
                                    type : 'Bus',
                                }
                                con.query('INSERT INTO tbl_ride_mapping SET ?', mapping_params, function(err, result, fields) { 
                                    callback(true, t('text_booking_confirmed'), '1');
                                });
                                
                            } else {
                                callback(null, t('text_user_err'), '0');
                            }
                        });
                    }
                    else {
                        callback(null, t('text_user_err'), '0');        
                    }
                }
                else {
                    callback(null, t('text_bus_booking_not_found'), '2');
                }
            }
            else {
                callback(null, t('text_user_err'), '0');
            }
        });
    },

    // get customer name
    get_customer_name: function(id, callback) {
        con.query("SELECT name FROM tbl_user WHERE id = '" + id + "'", function(err, result) {
            if (!err && result.length > 0) {
                callback(result[0].name)
            } else {
                callback(undefined)
            }
        })
    },

    /* get_customer_name_image */
    get_customer_name_image: function(id, callback) {
        // ,total_driver_earning
        con.query("SELECT wallet,CONCAT('" + globals.CUSTOMER_IMAGE + "',profile_image) as profile_image,name FROM tbl_user WHERE id = '" + id + "'", function(err, result) {
            if (!err && result.length > 0) {
                callback(result[0])
            } else {
                callback(undefined)
            }
        })
    },

    /* get booking details */ 
    get_booking_details :function(req, callback) {
        con.query("SELECT b.*, bc.name as company_name, bc.rating FROM tbl_bus_booking as b join tbl_bus_company bc on bc.id = b.bus_company_id WHERE b.id =" + req.booking_id + " AND b.user_id=" + req.user_id, function(err, result, fields) {
            if (!err) {
                if (result.length > 0) {
                    con.query("SELECT * FROM tbl_bus_route  WHERE id =" + result[0].route_id + " ", function(err, routeResult, fields) { 
                        var routeParams = {
                            start_point : routeResult[0].start_point,
                            end_point : routeResult[0].end_point,
                            start_time : routeResult[0].start_time,
                            end_time : routeResult[0].end_time,
                            total_time : routeResult[0].total_time,
                        };
                        result[0].bus_details = (result[0].bus_details != "" && result[0].bus_details != undefined) ? JSON.parse(result[0].bus_details) : [];
                        result[0].promocode = (result[0].promocode != "" && result[0].promocode != undefined) ? JSON.parse(result[0].promocode) : [];
                        //get driver details
                        result[0].base_fare = (result[0].base_fare).toFixed(2);
                        result[0].amount = (result[0].amount).toFixed(2);
                        result[0].wallet = (result[0].wallet).toFixed(2);
                        result[0].bus_company_earning = (result[0].bus_company_earning).toFixed(2);
                        result[0].owner_earning = (result[0].owner_earning).toFixed(2);
                        result[0].promocode_amount = (result[0].promocode_amount).toFixed(2);
                        result[0].route_details = routeParams;
                        var rate_params = {
                            booking_id : req.booking_id,
                            user_id : req.user_id,
                        }
                        Bus_coach.check_rate_given_or_not(rate_params, function(rate_details) {
                            result[0].is_rating = rate_details;
                            // result[0].driver_detail = driver_detail;
                            // console.log(result[0]); return false;
                            callback(result[0], t('text_bus_booking_details_found'), 1);
                            
                        })
                    });  
                } else {
                    callback(null, t('text_bus_booking_details_not_found'), 2);
                }
            } else {
                callback(null, t('text_user_err'), 0);
            }
        });
    },

    // check_rate_given_or_not
    check_rate_given_or_not: function(req, callback) {
        con.query("SELECT * FROM tbl_rate_review WHERE booking_id = '" + req.booking_id + "' AND customer_id = '"+req.user_id+"' ", function (err, result, fields) {
            if (!err) {
                if (result.length > 0) {
                    callback(1);    
                }
                else {
                    callback(0);
                }
            }
            else {
                callback(null, t('text_user_err'), 0);
            }
        });
    },

    /* get booked seats */ 
    get_booked_seat : function(req, callback) {
        con.query("SELECT seat_choice FROM tbl_bus_booking where route_id = "+req.route_id+" AND bus_id = "+req.bus_id+" AND date_time = '"+req.schedule_date+"' AND status NOT IN('Cancelled','Auto_rejected') ",function(err, bookedResult, fields){
            if (bookedResult.length > 0 ) {
                var availableSeat = 0;
                var seat_selected = new Array();
                // this will return an array with strings "1", "2", etc.
                seat_selected = (req.total_seat);
                let bookedSeat = new Array();
                    
                // get remaining seat to book
                asyncLoop(bookedResult, function (item, next) {
                    var booktemp = new Array();
                    booktemp = (item.seat_choice).split(",").map(Number);
                    // put the value into the array
                    for (var i = 0; i < booktemp.length; i++) {
                        bookedSeat.push(booktemp[i]);     
                    }
                    next();
                }, function () {
                    var remaining_seat = ((req.total_seat) - (bookedSeat.length)); 
                    if (remaining_seat > 0) {
                        callback(bookedSeat);
                    }
                    else {
                        callback(undefined);
                    }
                });
            }
            else {
                callback(undefined)    
            }
        });
    },

    /* get selected seats details */ 
    get_selected_seats :function(req, callback) {
        // route_id = "+req.route_id+" AND
        con.query("SELECT seat_choice FROM tbl_bus_booking where  bus_id = "+req.bus_id+" AND date_time = '"+req.schedule_date+"' AND status NOT IN('Cancelled','Auto_rejected') ",function(err, bookedResult, fields){
            if (!err) {
                if (bookedResult.length > 0) {
                    var availableSeat = 0;
                    var seat_selected = new Array();
                    // this will return an array with strings "1", "2", etc.
                    seat_selected = (req.seat_selected).split(",").map(Number);
                    asyncLoop(bookedResult, function (item, next) {
                        
                        var booktemp = new Array();
                        booktemp = (item.seat_choice).split(",").map(Number);
                        
                        for (var i = 0; i < seat_selected.length; i++) {
                            if (booktemp.includes(seat_selected[i]) == true) {
                                availableSeat = 1;
                            }
                        }  
                        next();
                        // console.log(availableSeat);
                    }, function () {
                        callback(availableSeat);
                    });
                }
                else {
                    callback(undefined)    
                }
            } else {
                callback(undefined)
            }
        });
    },    

    /* add rate to bus company */
    add_rate: function(req, callback) {
        var params = {
            customer_id: req.user_id,
            bus_company_id: req.bus_company_id,
            booking_id: req.booking_id,
            rate_to: "Bus_company",
            rate: req.rate,
        };
        if (req.review != undefined) {
            params['review'] = req.review
        }
        con.query('INSERT INTO tbl_rate_review SET ?', params, function(err, result, fields) {
            if (!err) {
                con.query('SELECT  CAST(AVG(rate) as decimal(18,2)) as rate from tbl_rate_review where bus_company_id = "' + req.bus_company_id + '" AND rate_to = "Bus_company"', function(err, avgRate, fields) { 
                    con.query("UPDATE tbl_bus_company SET ? WHERE id = '" + req.bus_company_id + "' ", {rating : avgRate[0].rate}, function (err, result, fields) {
                        if (!err) {
                            callback(result, t('rate_added_success'), '1');
                        } 
                        else {
                            callback(result, t('rate_insert_err'), '0');
                        }
                    });
                });    
            } else {
                callback(null, t('rate_insert_err'), '0');
            }
        });
        // con.query('SELECT * from tbl_rate_review where customer_id = "'+req.user_id+'" bus_company_id = "' + req.bus_company_id + '" AND rate_to = "Bus_company"', function(err, rateResult, fields) {  
        //     if (!err) {
        //         if (rateResult.length > 0) {
        //             callback(result, t('rate_insert_err'), '0');
        //         }
        //         else {
        //             con.query('INSERT INTO tbl_rate_review SET ?', params, function(err, result, fields) {
        //                 if (!err) {
        //                     con.query('SELECT  CAST(AVG(rate) as decimal(18,2)) as rate from tbl_rate_review where bus_company_id = "' + req.bus_company_id + '" AND rate_to = "Bus_company"', function(err, avgRate, fields) { 
        //                         con.query("UPDATE tbl_bus_company SET ? WHERE id = '" + req.bus_company_id + "' ", {rating : avgRate[0].rate}, function (err, result, fields) {
        //                             if (!err) {
        //                                 callback(result, t('rate_added_success'), '1');
        //                             } 
        //                             else {
        //                                 callback(result, t('rate_insert_err'), '0');
        //                             }
        //                         });
        //                     });    
        //                 } else {
        //                     callback(null, t('rate_insert_err'), '0');
        //                 }
        //             });            
        //         }
        //     }
        //     else {
        //         callback(null, t('text_user_err'), 0);
        //     }
        // });
        
    }, 

}
module.exports = Bus_coach;