var con = require('../../../config/database');
var globals = require('../../../config/constants');
var common = require('../../../config/common');
var Driver = require('../Driver/driver_model');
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
const localizify = require('localizify');
var redis = require('redis');
const h3 = require("h3-js");

const {t} = require('localizify');
const Client = require('../../../config/redis-client');
const {bool} = require("twilio/lib/base/serialize");

var Customer = {

    // Check unique value like email or phone number
    check_unique: function (unique_key, type, user_id = "0", callback) {
        var len = Object.keys(unique_key).length;
        var i = 1;
        asyncLoop(unique_key, function (item, next) {
            if (item.key == 'referral_code') {
                var select = (type == 'edit') ? "SELECT * FROM tbl_user WHERE id != '" + user_id + "' AND " + item.key + " = ?" : "SELECT * FROM tbl_user WHERE " + item.key + " = ?";
            } else {
                var select = (type == 'edit') ? "SELECT * FROM tbl_user WHERE id != '" + user_id + "' AND user_type= 'Customer' AND " + item.key + " = ?" : "SELECT * FROM tbl_user WHERE user_type= 'Customer' AND " + item.key + " = ?";
            }
            con.query(select, item.value, function (err, result, fields) {
                if (!err) {
                    if (result == '') {
                        if (len == i) {
                            callback(true, t('text_user_is_available', {field: item.value}), '1');
                            return;
                        }
                    } else {
                        callback(null, t('text_user_exist', {field: item.value}), '0');
                        return;
                    }
                } else {
                    console.error('Customer check_unique query failed:', err.code, err.sqlMessage);
                    callback(null, t('text_user_err'), '0');
                    return;

                }
                i++;
                next();
            });
        }, function () {
            callback();
        });
    },

    get_vehicle_list_customer: function (callback) {
        //New fare Estimation depend on city
        var query = "SELECT" +
            " tv.`id`, tv.name, tv.`vehicle_type`, tv.`vehicle_gender`, tv.`sub_title`,tv.`capacity`, tv.`level`, tv.`selected_image`, tv.`unselected_image`, tv.`parent_id` AS pid FROM `tbl_vehicle` AS tv" +
            //" LEFT JOIN tbl_city_wise_vehicle AS tcwv ON tv.`id` = tcwv.`vehicle_id`"+
            " WHERE" +
            " tv.`status` = 'Active' AND" +
            //" tcwv.`city_id` = 2 AND"+
            " tv.`parent_id` != 0" +
            " ORDER BY tv.`parent_id`, tv.`id`";
        //console.log(query);
        //var query2 = "SELECT id, name, vehicle_type, vehicle_gender, sub_title, parent_id AS pid FROM tbl_vehicle";
        con.query(query, function (err, sub_category, fields) {
            if (!err) {
                //Distance Matrix
                var vehicleTypeIndex = [];
                var row = 0;
                var MainCategory = [];
                var VehicleMainCategoryActive = [];

                //Process Return Data from database
                asyncLoop(sub_category, function (subcategory, next) {
                    if (VehicleMainCategoryActive.indexOf(subcategory.pid) == -1) {
                        // console.log('subcategory.pid >> ', subcategory);
                        VehicleMainCategoryActive.push(subcategory.pid);
                    }
                    //Get sub category list
                    vehicleTypeIndex[row] = {
                        id: subcategory.id,
                        pid: subcategory.pid,
                        name: subcategory.name,
                        vehicle_gender: subcategory.vehicle_gender,
                        sub_title: subcategory.sub_title,
                        capacity: subcategory.capacity,
                        selected_image: globals.SELECTED_IMAGE + subcategory.selected_image,
                        unselected_image: globals.UNSELECTED_IMAGE + subcategory.unselected_image,
                    };
                    row++;
                    next();
                });
                // Process Data Finish
                //Reduced Bus, Didn't Query Main Category
                //console.log('VehicleMainCategoryActive >> ', VehicleMainCategoryActive);
                for (let val of VehicleMainCategoryActive) {
                    if (val == 1) {
                        MainCategory.push({id: 1, name: 'Bike', 'pid': 0})
                    } else if (val == 2) {
                        MainCategory.push({id: 2, name: 'Car', 'pid': 0})
                    } else if (val == 3) {
                        MainCategory.push({id: 3, name: 'Cng', 'pid': 0})
                    } else if (val == 4) {
                        MainCategory.push({id: 4, name: 'Micro', 'pid': 0})
                    } else if (val == 5) {
                        MainCategory.push({id: 5, name: 'Ambulance', 'pid': 0})
                    } else if (val == 30) {
                        MainCategory.push({id: 30, name: 'Parcel', 'pid': 0})
                    } else {
                        MainCategory.push(null)
                    }
                }
                /*var MainCategory = [
                                    {id:1, name: 'Bike', 'pid':0},
                                    {id:2, name: 'Car', 'pid':0},
                                    {id:3, name: 'Cng', 'pid':0},
                                    {id:4, name: 'Micro', 'pid':0},
                                    {id:5, name: 'Ambulance', 'pid':0},
                                    ];*/
                //var StringData = JSON.stringify(sub_category);
                //var SubCategory = JSON.parse(StringData);
                var nodes = MainCategory.concat(vehicleTypeIndex);

                //Creating tree list from Single Flat Data
                tree = function (data, root) {
                    var r = [], o = {};
                    data.forEach(function (a) {
                        if (o[a.id] && o[a.id].sub_vehicle_category) {
                            a.sub_vehicle_category = o[a.id] && o[a.id].sub_vehicle_category;
                        }
                        o[a.id] = a;
                        if (a.pid === root) {
                            r.push(a);
                        } else {
                            o[a.pid] = o[a.pid] || {};
                            o[a.pid].sub_vehicle_category = o[a.pid].sub_vehicle_category || [];
                            o[a.pid].sub_vehicle_category.push(a);
                        }
                    });
                    return r;
                }(nodes, 0);
                //tree Structure Finish
                if (tree.length > 0) {
                    if (tree != undefined) {
                        callback(tree, t('text_vehicle_detail_found'), 1);
                    } else {
                        callback(null, t('text_vehicle_not_found'), 2);
                    }
                }
            } else {
                callback(null, t('text_vehicle_not_found'), 2);
            }
        });
    },

    /* verify referral code */
    verify_referral_code: function (req, callback) {
        con.query("SELECT id, referral_code FROM tbl_user WHERE referral_code = '" + req.referral_code + "' ", function (err, result, fields) {
            if (!err) {
                if (result[0] != undefined) {
                    callback(result[0], t('text_referral_code_is_available', {field: req.referral_code}), 1);
                } else {
                    callback(null, t('text_referral_coder_invalid', {field: req.referral_code}), 0);
                }
            } else {
                callback(null, t('text_user_err'), 0);
            }
        });
    },

    /* used to get the vehicle list as well sub category of them */
    get_vehicle_list: function (req, callback) {
        common.get_customer_main_category(function (main_category) {
            var category_list = [];
            if (main_category.length > 0) {
                var row = 0;
                asyncLoop(main_category, function (category, next) {
                    /*Get sub category list*/
                    common.get_customer_sub_category(req, category.id, function (sub_category) {
                        category['sub_vehicle_category'] = sub_category;
                        category_list[row] = category;
                        row++;
                        next();
                    });
                }, function () {
                    callback(category_list, t('text_vehicle_detail_found'), 1);
                });
            } else
                callback(category_list, t('text_vehicle_not_found'), 2);

        });
    },

    // Insert User Details OR signup
    insertData: function (req, callback) {
        var params = {
            name: req.name,
            email: req.email,
            country_code: req.country_code,
            phone: parseInt(req.phone),
            user_type: 'Customer',
            login: "Online",
            last_login: dateFormat('yyyy-mm-dd HH:MM:ss'),
            insertdate: dateFormat('yyyy-mm-dd HH:MM:ss')
        };
        if (req.city_id != undefined && req.city_id != '') {
            params.city_id = req.city_id;
        }
        if (req.blood_group != undefined && req.blood_group != '') {
            params.blood_group = req.blood_group;
        }
        if (req.new_referral_code != undefined && req.new_referral_code != '') {
            params.referral_code = req.new_referral_code;
        }
        if (req.profile_image != undefined && req.profile_image != undefined) {
            params.profile_image = req.profile_image;
        }
        if (req.emergency_country_code != undefined && req.emergency_phone != undefined) {
            params.emergency_country_code = req.emergency_country_code;
            params.emergency_phone = parseInt(req.emergency_phone);
        }
        con.query('INSERT INTO tbl_user SET ?', params, function (err, result, fields) {
            if (!err) {
                var new_user_id = '';
                Customer.add_device_info(req, result.insertId, function (token) {
                    if (!token) {
                        return callback(null, t('text_user_err'), '0');
                    }

                    new_user_id = result.insertId;
                    globals.login_user_id = new_user_id;
                    Customer.details(new_user_id, function (response, msg, code) {
                        if (response == null) {
                            callback(null, t('text_user_err'), '0');
                        } else {
                            response = Object.assign({}, response, {token: token});
                            callback(response, t('text_customer_signup_success'), '1');
                        }
                    });
                });
            } else {
                console.error('Customer signup insert failed:', err.code, err.sqlMessage);
                callback(null, t('text_user_insert_err'), '0');
            }
        });
    },

    // customer can login with the email id as well mobile number
    login: function (req, callback) {
        //console.log("The parameter are >> ", req);
        var response = {};
        const hasEmail =
            typeof req.email === 'string' &&
            req.email.trim() !== '';

        let sql;
        let params;

        if (hasEmail) {
            sql = "SELECT * FROM tbl_user WHERE user_type = ? AND email = ?";
            params = ['Customer', req.email.trim()];
        } else {
            sql = "SELECT * FROM tbl_user WHERE user_type = ? AND country_code = ? AND phone = ?";
            params = ['Customer', req.country_code, String(parseInt(req.phone))];
        }

        con.query(sql, params, async function (err, result, fields) {
            //console.log("Message: >> ", where);
            if (!err) {
                if (result[0] != undefined) {
                        if (result[0].status === 'Active') {
                            Customer.add_device_info(req, result[0].id,  function (token) {
                                if (!token) {
                                    return callback(null, t('text_user_err'), 0);
                                }

                                globals.login_user_id = result[0].id;
                                Customer.details(result[0].id, async function (response, err) {
                                    if (response == null) {
                                        callback(null, t('text_customer_not_found'), 0);
                                    } else {
                                        if (response.name == undefined || response.name == "") {
                                            var code = 12
                                            var msg = t('text_customer_detail_found')
                                        } else {
                                            var code = 1
                                            var msg = t('text_customer_login_success')
                                        }
                                        response.token = token;
                                        var login_params = {
                                            last_login: dateFormat('yyyy-mm-dd HH:MM:ss'),
                                            login: "Online"
                                        };
                                        Customer.update_customer(result[0].id, login_params);
                                        callback(response, msg, code);
                                    }
                                });
                            });
                        } else {
                            callback(null, t('text_customer_login_inactive'), '3');
                        }
                } else {
                    callback(null, t('text_customer_login_new'), '11');
                }
            } else {
                callback(null, t('text_customer_login_new'), '11');
            }
        });
    },

    // User Details
    details: function (id, callback) {
        con.query("SELECT * FROM tbl_user WHERE id = '" + id + "' AND  status = 'Active'", function (err, result, fields) {
            if (!err) {
                if (result.length > 0) {
                    delete result[0].password;
                    result[0].profile_image = globals.CUSTOMER_IMAGE + result[0].profile_image;
                    callback(result[0], t('text_customer_detail'), 1);
                } else {
                    callback(null, t('text_customer_not_found'), 2);
                }
            } else {
                callback(null, t('text_user_err'), 0);
            }
        });
    },

    // Get address list
    get_address_list: function (id, callback) {
        con.query("SELECT * FROM tbl_customer_address WHERE user_id = '" + id + "' AND  status = 'Active'", function (err, result, fields) {
            if (!err) {
                if (result.length > 0) {
                    callback(result, t('text_customer_address_detail'), 1);
                } else {
                    callback(null, t('text_customer_address_not_found'), 2);
                }
            } else {
                callback(null, t('text_user_err'), 0);
            }
        });
    },

    // get_card_list
    get_card_list: function (user_id, callback) {
        con.query("SELECT * FROM tbl_cardinfo WHERE user_id = '" + user_id + "' AND  status = 'Active'", function (err, result, fields) {
            if (!err && result.length > 0) {
                callback(result, t('text_customer_card_detail'), 1);
            } else {
                callback(null, t('text_customer_card_not_found'), 2);
            }
        });
    },

    // get_nearby driver list
    get_nearby_driver: function (req, callback) {
        var parcel = 'Off';
        //console.log('req.distance >> ', req.distance);
        if (req.vehicle_id != undefined) {
            /*/For Parcel Delivery
            if(req.vehicle_id == 31 && parseFloat(req.distance) < 3){
                req.vehicle_id = 38; //request to Cysle
                parcel = 'On';
            }
            else if(req.vehicle_id == 31 && parseFloat(req.distance) > 3){
                req.vehicle_id = 23; //request to Bike
                parcel = 'On';
            }else{
                req.vehicle_id = req.vehicle_id;
            }
            //Parcel Delivery condition close*/
            common.get_vehicle(req.vehicle_id, function (vehicle_result) {
                var attribute_value = '';
                if (vehicle_result.vehicle_type == 'Car') {
                    attribute_value = 'car_distance_data';
                } else if (vehicle_result.vehicle_type == 'Bike') {
                    attribute_value = 'bike_distance_data';
                } else if (vehicle_result.vehicle_type == 'Micro bus') {
                    attribute_value = 'microbus_distance_data';
                } else if (vehicle_result.vehicle_type == 'CNG') {
                    attribute_value = 'cng_distance_data';
                } else if (vehicle_result.vehicle_type == 'Ambulance') {
                    attribute_value = 'ambulance_distance_data';
                } else if (vehicle_result.vehicle_type == 'Cycle') {
                    attribute_value = 'cycle_distance_data';
                }

                common.get_settings(attribute_value, function (distance_attribute) {
                    var distance_data = JSON.parse(distance_attribute.attribute_value);
                    var currentTime = moment().format("HH:mm:ss");
                    var distance = '';
                    var pre_distance = '';
                    if(req.additional_parcel != undefined || req.additional_parcel == 'yes'){ //For additional parcel, a driver can carry multiple order
                        var sql_search = " u.user_type = 'Driver' AND u.login = 'Online' AND u.is_free = 'Free' AND u.is_service = 'On' AND u.is_verified = 'Verified' AND u.status = 'Active' AND u.currently_online = 1 AND dd.status = 'Verified' ";
                    }else{
                        var sql_search = " u.user_type = 'Driver' AND u.login = 'Online' AND u.is_free = 'Free' AND u.is_service = 'On' AND u.is_verified = 'Verified' AND u.status = 'Active' AND u.currently_online = 1 AND dd.status = 'Verified' ";
                    }
                    if(req.parcel_reciver_phone != undefined){ parcel = 'On'}

                    if((req.vehicle_id == 23 || req.vehicle_id == 6 || req.vehicle_id == 7 || req.vehicle_id == 38)  && parcel == 'On'){ sql_search += " AND u.parcel='On' AND u.vehicle_id= " + req.vehicle_id; }

                    if (req.is_intercity != undefined && req.is_intercity == 'yes') sql_search += " AND dde.enable_intercity = 'yes' ";

                    if(req.is_intercity != undefined && req.is_intercity === 'parcel') sql_search += " AND u.is_parcel = 'yes' ";
                    //if request for specific driver
                    if ((req.driver_mobile_countrycode != undefined) && (req.driver_mobile != undefined && req.driver_mobile !== "")) {
                        sql_search += " AND u.country_code = '" + req.driver_mobile_countrycode + "' AND u.phone = '" + parseInt(req.driver_mobile) + "' ";
                    } else {
                         if (req.vehicle_id != undefined){
                             sql_search += " AND u.vehicle_id='" + req.vehicle_id + "' ";
                         }

                        if (req.latitude != undefined && req.longitude != undefined) {
                            distance = ", (6371 * ACOS( COS( RADIANS(latitude) ) * COS( RADIANS( " + req.latitude + " ) ) * COS( RADIANS( " + req.longitude + " ) - RADIANS(longitude) ) + SIN( RADIANS(latitude) )  * SIN( RADIANS( " + req.latitude + " ) ) ) ) AS distance";
                            sql_search += " having distance <= " + distance_data.distance_radius + " ORDER BY distance asc";
                        }
                    }
                    
                    var query = "SELECT u.* " + distance + " " + pre_distance + " FROM tbl_user as u join tbl_driver_document AS dd ON u.id = dd.driver_id join tbl_driver_details AS dde ON u.id = dde.driver_id WHERE " + sql_search + " ";
                    //console.log('query in here >> ', query);
                    con.query(query, function (err, result, fields) {
                        if (!err) {
                            if (result.length > 0) {
                                if (req.vehicle_id != undefined) {
                                    // console.log("driver finf success")
                                    callback(result[0], t('text_nearby_driver_found'), 1);
                                } else {
                                    // console.log("driver finf error")
                                    callback(result, t('text_nearby_driver_found'), 1);
                                }

                            } else {
                                callback(null, t('text_nearby_driver_not_found'), 2);
                            }
                        } else {
                            callback(null, t('text_user_err'), 0);
                        }
                    });
                });
            });
        } else {
            common.get_settings('distance_radius', function (distance_attribute) {
                var distance_data = JSON.parse(distance_attribute.attribute_value);
                var currentTime = moment().format("HH:mm:ss");
                var distance = '';
                var pre_distance = '';
                var sql_search = "";

                if (req.is_intercity != undefined && req.is_intercity == 'yes')
                    sql_search += " AND dde.enable_intercity = 'yes' ";

                if (req.latitude != undefined && req.longitude != undefined) {
                    distance = ", (6371 * ACOS( COS( RADIANS(latitude) ) * COS( RADIANS( " + req.latitude + " ) ) * COS( RADIANS( " + req.longitude + " ) - RADIANS(longitude) ) + SIN( RADIANS(latitude) )  * SIN( RADIANS( " + req.latitude + " ) ) ) ) AS distance";
                    sql_search += " having distance <= " + distance_data + "";
                }

                if (req.dropoff_latitude != undefined && req.dropoff_longitude != undefined) {
                    // pre_distance = ", (6371 * ACOS( COS( RADIANS(pre_latitude) ) * COS( RADIANS( "+req.dropoff_latitude+" ) ) * COS( RADIANS( "+req.dropoff_longitude+" ) - RADIANS(pre_longitude) ) + SIN( RADIANS(pre_latitude) ) * SIN( RADIANS( "+req.dropoff_latitude+" ) ) ) ) AS pre_distance ";
                    // sql_search += " AND ( pre_distance <= 2 OR pre_latitude is null OR pre_latitude = '' ) ";
                }

                con.query("SELECT u.* " + distance + " " + pre_distance + " FROM tbl_user as u join tbl_driver_document AS dd ON u.id = dd.driver_id join tbl_driver_details AS dde ON u.id = dde.driver_id WHERE u.login = 'Online' AND u.is_free = 'Free' AND u.is_service = 'On' AND u.is_verified = 'Verified' AND u.status = 'Active' AND u.currently_online = 1  AND dd.status = 'Verified' " + sql_search + " ORDER BY distance asc ", function (err, result, fields) {
                    if (!err) {
                        if (result.length > 0) {
                            if (req.vehicle_id != undefined) {
                                // console.log("driver finf success")
                                callback(result[0], t('text_nearby_driver_found'), 1);
                            } else {
                                // console.log("driver finf error")
                                callback(result, t('text_nearby_driver_found'), 1);
                            }
                        } else {
                            callback(null, t('text_nearby_driver_not_found'), 2);
                        }
                    } else {
                        callback(null, t('text_user_err'), 0);
                    }
                });
            });
        }
    },

    // get customer name
    get_customer_name: function (id, callback) {
        con.query("SELECT name FROM tbl_user WHERE id = '" + id + "'", function (err, result) {
            if (!err && result.length > 0) {
                callback(result[0].name)
            } else {
                callback(undefined)
            }
        })
    },

    // get_fareestimation
    get_fareestimation: function (req, callback) {
        //var split_address_for_city = req.pickup_address.split(',');
        //var city_of_find =  split_address_for_city.pop();
        //console.log('get Address >> ', city_of_find);
        var city_name = req.city != undefined ? req.city : 'Dhaka';
        //Finding Dhaka City
        let pickUpCity = 0;
        let dropOffCity = 0;
        let bangladeshMap = 0;
        /*Synchrously Check pick up in Dhaka City*/
        pickUpCity = common.check_dhaka_city_corporation(req.pickup_longitude, req.pickup_latitude);
        if (pickUpCity == 0) { /*Synchrously Check is within bangladesh*/
            pick_up_bd_check = common.check_bangladesh_map(req.pickup_longitude, req.pickup_latitude);
            if (pick_up_bd_check == 0) {
                return callback(null, t('service_is_not_available_pick_up', 3));
            }
        }
        /*Synchrously Check drop off in Dhaka City*/
        dropOffCity = common.check_dhaka_city_corporation(req.dropoff_longitude, req.dropoff_latitude);
        if (dropOffCity == 0) { /*Synchrously Check drop off within bangladesh*/
            dropoff_up_bd_check = common.check_bangladesh_map(req.dropoff_longitude, req.dropoff_latitude);
            if (dropoff_up_bd_check == 0) {
                return callback(null, t('service_is_not_available_drop_off', 3));
            }
        }

        var is_intercity = 'no';
        if (pickUpCity == 0 || dropOffCity == 0) {
            is_intercity = 'yes';
        }
        Customer.get_fare_with_time(city_name, req.vehicle_id, is_intercity, function (data_result) {
            if (data_result.length <= 0) {
                //If rate is not present in fare with time, find in fare with city
                Customer.get_fare_with_city(city_of_find, req.vehicle_id, function (data_result) {
                    var vehicle_result = data_result;
                });
            } else {
                var vehicle_result = data_result;
            }
            //console.log('here is the output >> ', vehicle_result);
            if (vehicle_result.length > 0) {
                common.get_google_matrix(req, null,function (result) {
                    // console.log(result);
                    if (result == null) {
                        callback(null, t('text_user_err'), 0);
                    } else {
                        var total_distance = result.index === 1 ? ((result.distanceValue) / 1000) : ((result.routes[0].distance) /1000)
                        var total_time = result.index === 1 ? ((result.durationValue) / 60) : ((result.routes[0].duration) /60 );
                        // fix fare estimation
                        var min_amount = (vehicle_result[0].base_fare + (vehicle_result[0].rate_per_km * total_distance) + (vehicle_result[0].rate_per_min * total_time));

                        // Minimum fare
                        if (min_amount < vehicle_result[0].minimum_fare)
                            min_amount = vehicle_result[0].minimum_fare;

                        var max_amount = min_amount + 20;
                        var total_data = {
                            'pickup_address': req.pickup_address,
                            'pickup_latitude': req.pickup_latitude,
                            'pickup_longitude': req.pickup_longitude,
                            'dropoff_address': req.dropoff_address,
                            'dropoff_latitude': req.dropoff_latitude,
                            'dropoff_longitude': req.dropoff_longitude,
                            'selected_image': globals.SELECTED_IMAGE + vehicle_result[0].selected_image,
                            'name': vehicle_result[0].name,
                            'base_fare': ((vehicle_result[0].base_fare).toFixed(2)),
                            'minimum_fare': ((vehicle_result[0].minimum_fare).toFixed(2)),
                            'rate_per_min': ((vehicle_result[0].rate_per_min).toFixed(2)),
                            'rate_per_km': ((vehicle_result[0].rate_per_km).toFixed(2)),
                            'cancellation': ((vehicle_result[0].cancellation).toFixed(2)),
                            'total_distance': ((total_distance).toFixed(2)),
                            'total_time': ((total_time).toFixed(2)),
                            'duration_value': result.durationValue,
                            'min_amount': ((min_amount).toFixed(2)),
                            'max_amount': ((max_amount).toFixed(2)),
                            'description': (vehicle_result[0].description).trim(),
                        };
                        callback(total_data, t('text_estimation_found'), 1);
                    }
                });
            } else {
                callback(null, t('text_estimation_not_found'), 0);
            }
        });
    },

    //check ride status
    check_ride_status: function (user_id, callback) {
        const current_query = "SELECT r.* FROM tbl_ride r WHERE r.customer_id = '" + user_id + "' AND  r.status NOT IN('Cancelled','Confirmed','Not_accepted', 'Fake_Ride') AND (ride_type = 'Now') ORDER BY r.id DESC";
        con.query(current_query, function (err, result, fields) {
            if (!err) {
                    if(result.length > 0){
                        let paramArr = [];
                        const parentRide = "SELECT * from tbl_ride WHERE id = " + result[0].parent_ride_id;
                        con.query(parentRide, (err, parent) => {
                            if (parent.length > 0) {
                                parent[0].vehicle_details = (parent[0].vehicle_details != "" && parent[0].vehicle_details != undefined) ? JSON.parse(parent[0].vehicle_details) : [];
                                parent[0].promocode = (parent[0].promocode != "" && parent[0].promocode != undefined) ? JSON.parse(parent[0].promocode) : [];
                                //get driver details
                                Customer.get_driver_detail(parent[0].driver_id, function (driver_detail) {
                                    parent[0].driver_detail = driver_detail;
                                    paramArr.push(parent[0]);
                                    const selectGroupRides = "SELECT * FROM tbl_ride WHERE parent_ride_id = " + parent[0].id
                                    con.query(selectGroupRides, (err, groupRides) => {
                                        groupRides.map(group => {
                                            group.vehicle_details = (group.vehicle_details != "" && group.vehicle_details != undefined) ? JSON.parse(group.vehicle_details) : [];
                                            group.promocode = (group.promocode != "" && group.promocode != undefined) ? JSON.parse(group.promocode) : [];
                                            //get driver details
                                            Customer.get_driver_detail(group.driver_id, function (driver_detail) {
                                                group.driver_detail = driver_detail;
                                                paramArr.push(group);
                                                if ((groupRides.length + 1) === paramArr.length) {
                                                    callback({multiple_request: paramArr}, t('text_ride_details_found'), '1');
                                                }
                                            })
                                        })
                                    })
                                });
                            } else{
                                result[0].vehicle_details = (result[0].vehicle_details != "" && result[0].vehicle_details != undefined) ? JSON.parse(result[0].vehicle_details) : [];
                                result[0].promocode = (result[0].promocode != "" && result[0].promocode != undefined) ? JSON.parse(result[0].promocode) : [];
                                //get driver details
                                Customer.get_driver_detail(result[0].driver_id, function (driver_detail) {
                                    result[0].driver_detail = driver_detail
                                    callback(result[0], t('text_ride_details_found'), '1');
                                })
                            }
                        });
                    } else {
                        callback(null, t('text_ride_details_not_found'), '2');
                    }
                    }
            else {
                callback(null, t('text_user_err'), '0');
            }
        });
    },

    // add place an order
    add_place_order: function (req, callback) {
        try{
            const selectCustomerRide = "SELECT * FROM tbl_ride WHERE customer_id ="+ req.user_id + " ORDER BY id DESC";
            con.query(selectCustomerRide, (err, ride, fields)=>{
                if(!err){
                    if(ride && ride.length > 0){
                        if((ride[0].status === 'Accepted' || ride[0].status === 'Arrived' || ride[0].status === 'Started' || ride[0].status === 'Pending' || ride[0].status === 'Directcall_pending') && req.ride_type==='Later'){
                            return callback (null, 'Already Schedule Ride Assigned', 2);
                        }
                        else if((ride[0].status === 'Accepted' || ride[0].status === 'Arrived' || ride[0].status === 'Started') && req.ride_type==='Now' && (req.additional_parcel != undefined || req.additional_parcel != 'yes') ){
                            return callback (null, 'Already In a Ride', 2);
                        }
                        else{
                            Customer.customer_placing_order(req, callback);
                        }
                    } else{
                        Customer.customer_placing_order(req, callback);
                    }
                }else{
                    console.log('error------->', err);
                    callback(null, 'Something Went Wrong', 2);
                }
            })
        } catch(err){
            return err;
        }


    },
    //counters: [],
    customer_placing_order: (req, callback) => {
        /*Intercity logic Start*/
        var is_intercity = 'no';

        var vehicle_pickup_lat_long = {
            lat: req.pickup_latitude,
            long: req.pickup_longitude
        }
        var vehicle_drop_off_lat_long = {
            lat: req.dropoff_latitude,
            long: req.dropoff_longitude
        }
        //console.log('req >>> ', req);
        //console.log('vehicle_pickup_lat_long >> ', req.pickup_latitude + ' >> '+ req.pickup_longitude)

        //Finding Dhaka City
        let pickUpCity = 0;
        let dropOffCity = 0;
        let bangladeshMap = 0;
        let directBooking = 'No';
        if ((req.driver_mobile_countrycode != undefined) && (req.driver_mobile != undefined && req.driver_mobile !== "")) {
            directBooking = 'Yes';
        }
        pickUpCity = common.check_dhaka_city_corporation(req.pickup_longitude, req.pickup_latitude);
        dropOffCity = common.check_dhaka_city_corporation(req.dropoff_longitude, req.dropoff_latitude);
        const h3Index = h3.geoToH3(req.pickup_latitude, req.pickup_longitude, 8);
        /*common.check_dhaka_city_corporation(req.pickup_longitude, req.pickup_latitude, function (city_info1) {
            pickUpCity = city_info1;
        });

        common.check_dhaka_city_corporation(req.dropoff_longitude, req.dropoff_latitude, function (city_info2) {
            dropOffCity = city_info2;
        });*/

        //console.log('pickUpCity && dropOffCity >> ', pickUpCity + ' '+dropOffCity);

        /*common.get_district_name(vehicle_pickup_lat_long, function (pick_up_district_info) {
            pickup_city_get = pick_up_district_info;

            common.get_district_name(vehicle_drop_off_lat_long, function (pick_up_district_info) {
                drop_off_city_get = pick_up_district_info;*/
        //console.log('pickUpCity & dropOffCity', pickUpCity +'<< sdfsdf >>'+dropOffCity)
        if (pickUpCity == 0 || dropOffCity == 0) {
            is_intercity = 'yes';
        }
        if(req.parcel_reciver_country_code != undefined && req.parcel_reciver_phone != undefined){
            is_intercity = 'parcel';
        }
        const selectSubZoneFromH3 = "SELECT * FROM tbl_zones_sub WHERE FIND_IN_SET('"+h3Index+"', h3_resolution_8) > 0";
        con.query(selectSubZoneFromH3, (err, subZone)=> {
                let selectPriceRatio = "";
                if (subZone.length > 0) {
                    selectPriceRatio = "SELECT * FROM tbl_price_zone_basis WHERE sub_zone_id=" + subZone[0].id;
                }
                con.query(selectPriceRatio, (err, priceRatio) => {
                    let pricePercentage = 1;
                    if (priceRatio && priceRatio.length > 0) {
                        pricePercentage = (priceRatio[0].price_ratio / 100) + 1;
                    }
                    con.query("SELECT v.*,CONCAT('" + globals.SELECTED_IMAGE + "',v.selected_image) as selected_image,CONCAT('" + globals.UNSELECTED_IMAGE + "',v.unselected_image) as unselected_image  FROM tbl_vehicle as v WHERE v.id = '" + req.vehicle_id + "'", function (err, vehicle_details, fields) {
                        // Fare settings
                        var city_name = req.city != undefined ? req.city : 'Dhaka';
                        Customer.get_fare_with_time(city_name, req.vehicle_id, is_intercity, function (data_result) {
                            if (data_result.length <= 0) {
                                //If rate is not present in fare with time, find in fare with city
                                Customer.get_fare_with_city(city_name, req.vehicle_id, function (data_result) {
                                    var vehicle_result = data_result;
                                });
                            } else {
                                var vehicle_result = data_result;
                            }
                            //console.log('data_result >> ', data_result);
                            var est_amount = 0;
                            let surgeApply = (1 + (vehicle_result[0].surge / 100)).toFixed(2);
                            if ( (req.total_time != undefined || req.total_time != '') && (req.distance != undefined || req.distance != '') ) {
                                if (pricePercentage > 1) {
                                    surgeApply -= 1
                                    est_amount = (vehicle_result[0].base_fare + (vehicle_result[0].rate_per_min * req.total_time) + (vehicle_result[0].rate_per_km * req.distance * (pricePercentage + parseFloat(surgeApply))));
                                }
                                }else{
                                    est_amount = (vehicle_result[0].base_fare + (vehicle_result[0].rate_per_min * req.total_time) + (vehicle_result[0].rate_per_km * req.distance * pricePercentage * surgeApply))
                                }

                            if (vehicle_result[0].minimum_fare > est_amount) {
                                est_amount = vehicle_result[0].minimum_fare;
                            }
                            var totalTimeCalc = 0;
                            if (req.total_time != undefined) {
                                totalTimeCalc = req.total_time
                            }
                            let schedule_payment_amount = 0.00;
                            if(req.ride_type == 'Later' && is_intercity == 'yes'){
                                let got_amount = req.amount ? req.amount : est_amount;
                                schedule_payment_amount = Number (Number(20 * Number(got_amount)) / 100).toFixed(2);
                            }
                            if (vehicle_result.length > 0) {
                                var params = {
                                    customer_id: req.user_id,
                                    vehicle_id: req.vehicle_id,
                                    pickup_address: req.pickup_address,
                                    pickup_latitude: req.pickup_latitude,
                                    pickup_longitude: req.pickup_longitude,
                                    dropoff_address: req.dropoff_address,
                                    dropoff_latitude: req.dropoff_latitude,
                                    dropoff_longitude: req.dropoff_longitude,
                                    ride_type: req.ride_type,
                                    distance: req.distance,
                                    total_time: totalTimeCalc,
                                    base_fare: vehicle_result[0].base_fare,
                                    rate_per_min: vehicle_result[0].rate_per_min,
                                    rate_per_km: vehicle_result[0].rate_per_km,
                                    minimum_fare: vehicle_result[0].minimum_fare,
                                    amount: req.amount ? req.amount : est_amount,
                                    price_ratio: pricePercentage,
                                    surge: surgeApply,
                                    doctor_fee: req.doctor_fee ? req.doctor_fee : 0.00,
                                    cancellation: vehicle_result[0].cancellation,
                                    cancel_time: vehicle_result[0].cancel_time,
                                    payment_type: req.payment_type,
                                    status: req.driver_mobile? 'Directcall_pending' : 'Pending',
                                    is_intercity: is_intercity,
                                    schedule_payment_amount: schedule_payment_amount,
                                    insertdate: dateFormat('yyyy-mm-dd HH:MM:ss'),
                                    updatetime: dateFormat('yyyy-mm-dd HH:MM:ss'),
                                    h3_resolution_8: h3Index,
                                    is_direct_booking : directBooking
                                };
                                params['vehicle_details'] = JSON.stringify(vehicle_details[0]);

                                if(req.admin_id != undefined){
                                    params.admin_id = req.admin_id;
                                }

                                if (req.driver_gender != undefined && req.driver_gender != '') {
                                    params.driver_gender = req.driver_gender
                                }
                                if(req.parcel_reciver_name != undefined && req.parcel_reciver_country_code != undefined && req.parcel_reciver_phone != undefined)
                                {
                                    params.parcel_reciver_name = req.parcel_reciver_name;
                                    params.parcel_reciver_country_code = req.parcel_reciver_country_code;
                                    params.parcel_reciver_phone = req.parcel_reciver_phone;
                                    params.parcel_type = req.parcel_type;
                                    params.parcel_pay_by = req.parcel_pay_by;
                                    params.parcel_weight = req.parcel_weight;
                                }

                                if (req.schedule_date != undefined && req.schedule_time != undefined) {
                                    params.start_datetime = (req.schedule_date + ' ' + req.schedule_time)
                                }

                                if (req.wallet != undefined && req.wallet != '') {
                                    params.wallet = req.wallet
                                }

                                if (req.schedule_date == undefined && req.schedule_time == undefined) {
                                    params.start_datetime = dateFormat('yyyy-mm-dd HH:MM:ss');
                                }

                                if (req.promocode != undefined && req.promocode != '') {
                                    var vehiclecondition = " (vehicle_id is null) ";
                                    if (vehicle_details[0] != undefined && vehicle_details[0].parent_id && req.parcel_reciver_phone == undefined){
                                        vehiclecondition = " (vehicle_id is null OR vehicle_id = '" + vehicle_details[0].parent_id + "') ";
                                    }else{
                                        vehiclecondition = " (vehicle_id is null OR vehicle_id = '30') ";
                                    }

                                    let promoQuery = "SELECT p.*, pt.id as promocodetypeid, pt.name as promocodetypename FROM tbl_promocode as p JOIN tbl_promocode_type as pt on p.promocodetype = pt.id WHERE " + vehiclecondition + " AND UPPER(promocode) = UPPER('" + (req.promocode).trim() + "') AND count > 0 ORDER BY vehicle_id DESC";
                                    //console.log('promoQuery >> ', promoQuery);
                                    con.query(promoQuery, function (err, result, fields) {
                                        if (!err && result.length > 0) {
                                            var resPromocode = result[0];
                                            if (resPromocode.is_active && moment(resPromocode.end_date).format('YYYY-MM-DD') >= dateFormat('yyyy-mm-dd')) {
                                                var promocode_used_num = 0;
                                                con.query('Select count(id) as promocode_used_num FROM tbl_usedpromocode WHERE user_id = "' + req.user_id + '" and promocode_id="' + resPromocode.id + '"', function (err, promoresult, fields) {
                                                    if (!err && promoresult.length > 0) {
                                                        promocode_used_num = promoresult[0].promocode_used_num;
                                                        if (promocode_used_num < resPromocode.per_user_count) {
                                                            params.promocode_amount = req.promocode_amount;
                                                            params.promocode_type = req.promocode_type;
                                                            params.amount_type = req.amount_type;
                                                            params.promocode_id = req.promocode_id;
                                                            params.promocode_name = req.promocode;
                                                            params.max_promocode_amount = resPromocode.max_amount;
                                                        }
                                                    }
                                                });
                                            }
                                        }
                                    });
                                }
                                let keyName = Customer.finding_driver_comission_key(req.vehicle_id); //Statictaly finding vehicle key, To avoid a query
                                //let driver_comission = Customer.finding_driver_owner_percentage(req.vehicle_id);
                                //console.log('driver_comission >> ', driver_comission);
                                const driver_comission_query = "SELECT * FROM tbl_driver_commission where '"+ dateFormat('HH:MM:ss') +"' between start_time and end_time AND parent_id='"+keyName+"'";
                                // console.log('driver_comission_query >> ', driver_comission_query);
                                con.query(driver_comission_query, function (err, driver_comission_results, fields) {
                                    con.query("SELECT * FROM tbl_settings", function (err, user_settings, fields) {
                                        var driver_percent, owner_percent, nearby_radius;
                                        if(driver_comission_results.length > 0){
                                            params.owner_percent = driver_comission_results[0].owner_percent;
                                            params.driver_percent = driver_comission_results[0].driver_percent;
                                        }else{
                                            for (var i = 0, len = user_settings.length; i < len; i++) {
                                                if (user_settings[i]['attribute_name'] === 'owner_percent') {
                                                    owner_percent = user_settings[i]['attribute_value'];
                                                    params.owner_percent = owner_percent;
                                                } else if (user_settings[i]['attribute_name'] === 'driver_percent') {
                                                    driver_percent = user_settings[i]['attribute_value'];
                                                    params.driver_percent = driver_percent;
                                                } else if (user_settings[i]['attribute_name'] === 'distance_radius') {
                                                    nearby_radius = user_settings[i]['attribute_value'];
                                                }
                                            }
                                        }
                                        console.log('params.driver_percent & params.owner_percent', params.driver_percent + ' <<>>> '+ params.owner_percent);

                                        //find driver params
                                        let param = {
                                            latitude: req.pickup_latitude,
                                            longitude: req.pickup_longitude,
                                            dropoff_latitude: req.dropoff_latitude,
                                            dropoff_longitude: req.dropoff_longitude,
                                            vehicle_id: req.vehicle_id,
                                            customer_id: req.user_id,
                                            driver_mobile_countrycode: req.driver_mobile_countrycode,
                                            driver_mobile: req.driver_mobile,
                                            parcel_reciver_phone: req.parcel_reciver_phone,
                                            is_intercity: is_intercity,
                                            distance: req.distance,
                                            additional_parcel : req.additional_parcel
                                        }
                                        // if ride type is now then
                                        if (req.ride_type === "Now") {
                                            /* check if any driver available of not near by driver */
                                            Customer.get_nearby_driver(param, function (driver) {
                                                //console.log('driver >> ', driver);
                                                if (driver != undefined) {
                                                    params.driver_id = driver.id;
                                                    Customer.add_ride(params, function (ride_id, msg, code) {
                                                        var promocode_id_params = {
                                                            'ride_id': ride_id
                                                        }
                                                        con.query('UPDATE tbl_usedpromocode  SET ?  WHERE user_id=?  AND promocode_id=? AND ride_id = 0 ', [promocode_id_params, req.user_id, params.promocode_id], function (err) {
                                                        });

                                                        con.query('UPDATE tbl_user SET is_free = "Busy" WHERE id = "' + driver.id + '"');
                                                        Customer.get_customer_name(req.user_id, function (name) {
                                                            /* Recursive function && not Direct Call*/
                                                            common.prepare_notification({
                                                                sender_id: req.user_id,
                                                                name: name,
                                                                sender_type: 'Customer',
                                                                receiver_type: 'Driver',
                                                                receiver_id: driver.id,
                                                                action_id: ride_id,
                                                                msg: t('push_new_ride_request'),
                                                                tag: 'RideRequest',
                                                                title: 'New',
                                                                status: 'New',
                                                                pickup_address: req.pickup_address,
                                                                dropoff_address: req.dropoff_address,
                                                                add_notification: 1,
                                                            });
                                                            //add ride request
                                                            Customer.add_ride_request({
                                                                ride_id: ride_id,
                                                                driver_id: driver.id,
                                                                status: 'Pending',
                                                                insertdate: dateFormat('yyyy-mm-dd HH:MM:ss')
                                                            });
                                                            //console.log('name-------->', name);
                                                            //if ((req.driver_mobile_countrycode != undefined) && (req.driver_mobile != undefined)) {
                                                            if( directBooking === 'Yes'){
                                                                setTimeout(Customer.for_direct_call_execution, 30000, ride_id);
                                                            } else {
                                                                Customer.send_next_near_driver(ride_id, function (order_status, msg, code) {
                                                                });
                                                            }
                                                            callback({id: ride_id}, t('text_ride_placed'), '1')
                                                        });
                                                    });
                                                } else {
                                                    params.driver_id = 0;
                                                    params.status =  "Not_accepted";
                                                    Customer.add_ride(params, function (ride_id, msg, code) {
                                                        common.prepare_notification({
                                                            sender_id: 0,
                                                            receiver_id: req.user_id,
                                                            msg: t('push_no_nearby_driver_not_founds'),
                                                            tag: 'NoDriverFound',
                                                            title: 'No Driver Found',
                                                            add_notification: 0,
                                                            sender_type: "Admin",
                                                            receiver_type: "Customer"
                                                        });
                                                        callback(null, t('text_nearby_driver_not_found'), 2);
                                                    });
                                                }
                                            });
                                        } else {
                                            var static_url = "https://maps.googleapis.com/maps/api/staticmap?size=250x200&markers=icon:https://bit.ly/2QXMPSx|size:large|" + req.pickup_latitude + "," + req.pickup_longitude + "&path=color:0x1187B9|weight:3|" + req.pickup_latitude + "," + req.pickup_longitude + "|" + req.dropoff_latitude + "," + req.dropoff_longitude + "&markers=icon:https://bit.ly/34lGNi5|size:large|" + req.dropoff_latitude + "," + req.dropoff_longitude + "&style=feature:administrative|element:labels.text.fill|visibility:on|color:0x444444&style=feature:landscape|element:all|visibility:on|color:0xf2f2f2&style=feature:landscape|element:geometry.stroke|visibility:off&style=feature:poi|element:all|visibility:off&style=feature:road|element:all|saturation:100|lightness:45&style=feature:road.highway|element:all|visibility:off&style=feature:road.arterial|element:labels.icon|visibility:off&style=feature:transit|element:all|visibility:off&style=feature:water|element:all|visibility:on|color:0xc1cbcf&key=AIzaSyA8aKiyHWJlh9jKjUGPExUcyfgRJyT0g-E";
                                            common.uploadImageS3(static_url, function (image) {
                                                params.path = (image) ? image + '.png' : '';
                                                //insert ride details into table

                                                con.query('INSERT INTO tbl_ride SET ?', params, function (err, result) {
                                                    if (!err) {
                                                        var ride_id = result.insertId

                                                        var promocode_id_params = {
                                                            'ride_id': ride_id
                                                        }
                                                        con.query('UPDATE tbl_usedpromocode  SET ?  WHERE user_id=?  AND promocode_id=? AND ride_id = 0 ', [promocode_id_params, req.user_id, params.promocode_id], function (err) {
                                                        });
                                                        callback({
                                                            id: ride_id
                                                        }, t('text_ride_placed'), '1')
                                                    } else {
                                                        callback(undefined, t('text_try_again'), '2');
                                                    }
                                                });
                                            });
                                        }
                                    });
                                });
                            }
                        });
                    });
                });
            });

    },
    
    // finding_driver_owner_percentage: function(vehicle_id){
    //     let params = {}
    //     let keyName = Customer.finding_driver_comission_key(vehicle_id); //Statictaly finding vehicle key, To avoid a query
    //     const driver_comission_query = "SELECT * FROM tbl_driver_commission where '"+ dateFormat('HH:MM:ss') +"' between start_time and end_time";
    //     console.log('keyName >> ', keyName);
    //     con.query(driver_comission_query, function (err, driver_comission_results, fields) {
    //         if(!err){
    //             if(driver_comission_results.length > 0){
    //                 params.driver_percent = driver_comission_results[0].driver_percent;
    //                 params.owner_percent = driver_comission_results[0].owner_percent;
    //                 console.log('params >> ', params);
    //                 return params;
    //             }else{
    //                 con.query("SELECT * FROM tbl_settings", function (err, user_settings, fields) {
    //                     var driver_percent, owner_percent, nearby_radius;
    //                     for (var i = 0, len = user_settings.length; i < len; i++) {
    //                         if (user_settings[i]['attribute_name'] === 'owner_percent') {
    //                             params.owner_percent = user_settings[i]['attribute_value'];
    //                             //params.owner_percent = owner_percent;
    //                         } else if (user_settings[i]['attribute_name'] === 'driver_percent') {
    //                             params.driver_percent = user_settings[i]['attribute_value'];
    //                             params.driver_percent = driver_percent;
    //                         } else if (user_settings[i]['attribute_name'] === 'distance_radius') {
    //                             nearby_radius = user_settings[i]['attribute_value'];
    //                         }
    //                     }
    //                     console.log('params >> ', params);
    //                     return params;
    //                 });   
    //             }
    //         }
                 
    //     });    
    // },

    finding_driver_comission_key: function(vehicle_id){
        //console.log('vehicle_id >> ', vehicle_id);
        let keyName = 'no_key';
        if( vehicle_id == "23" || vehicle_id == "24"){
            //keyName = 'driver_comission_Bike';
            keyName = '1';
            return keyName;
        }else if(vehicle_id == "6" || vehicle_id == "7" || vehicle_id == "8"){
            //keyName = 'driver_comission_Car';
            keyName = '2';
            return keyName;
        }else if(vehicle_id == "26"){
            //keyName = 'driver_comission_Cng';
            keyName = '3';
            return keyName;
        }else if(vehicle_id == "14" || vehicle_id == "16" || vehicle_id == "18"){
            //keyName = 'driver_comission_Micro_Bus';
            keyName = '4';
            return keyName;
        }else if(vehicle_id == "19" || vehicle_id == "20" || vehicle_id == "21" || vehicle_id == "22"){
            //keyName = 'driver_comission_Ambulance';
            keyName = '5';
            return keyName;
        }else if(vehicle_id == "38"){
            keyName = 'driver_comission_Cycle';
            keyName = '37';
            return keyName;
        }else{
            keyName = 'no_key';
            return keyName;
        }
    },

    for_direct_call_execution(id) {
        Customer.get_order_detail_check(id, (resRide) => {
            if (resRide.status == 'Cancelled') {
                //update flag no driver is available
                con.query("UPDATE tbl_user SET is_free = 'Free' WHERE id = '" + resRide['driver_id'] + "'", function (error) {
                    con.query('UPDATE tbl_ride_queue  SET ?  WHERE ride_id=? AND status=?', [{status: 'not_responded'}, id, 'pending'], function (error) {
                        return;
                    });//end update query

                });
            }
            if ((resRide.status === "Pending" || resRide.status === 'Directcall_pending') && resRide.ride_type === "Now") {
                con.query('UPDATE tbl_ride  SET ?  WHERE id=?', [{
                    driver_id: 0,
                    status: "Not_accepted"
                }, id]);


                con.query('UPDATE tbl_ride_queue  SET ?  WHERE ride_id=? AND status=? AND status!=?', [{
                    status: 'Auto_rejected', auto_rejected_at: dateFormat('yyyy-mm-dd HH:MM:ss')
                }, id, 'Pending', 'Rejected']);

                con.query("UPDATE tbl_user SET is_free = 'Free' WHERE id = '" + resRide.driver_id + "'", function (err) {
                });

                common.prepare_notification({
                    sender_id: 0,
                    receiver_id: resRide.customer_id,
                    action_id: id,
                    msg: t('push_no_nearby_driver_found_direct_call'),
                    tag: 'NoDriverFoundDirectCall',
                    title: 'No Driver Found',
                    add_notification: 0,
                    sender_type: "Admin",
                    receiver_type: "Customer"
                });
            }
        });
        return;
    },

    //send next near driver request
    send_next_near_driver(id) {
        let interval = setInterval((id) => {
            //get order details
            Customer.get_order_detail_check(id, (resRide) => {
                /*/For Parcel Delivery : get_nearby_driver function: 
                if(resRide.vehicle_id == 31){resRide.vehicle_id = 23}
                //Parcel Delivery condition close*/
                if (resRide.status == 'Cancelled') {
                    //update flag no driver is available
                    con.query("UPDATE tbl_user SET is_free = 'Free' WHERE id = '" + resRide['driver_id'] + "'", function (error) {
                        con.query('UPDATE tbl_ride_queue  SET ?  WHERE ride_id=? AND status=?', [{status: 'Cancelled'}, id, 'pending'], function (error) {
                            clearInterval(interval);
                            return;
                        });//end update query

                    });
                }
                if (resRide.status == "Pending" && resRide.ride_type == "Now") {
                    //update flag no driver is available

                    con.query('UPDATE tbl_ride_queue  SET ?  WHERE ride_id=? AND status=? AND status!=?', [{
                        status: 'Auto_rejected', auto_rejected_at: dateFormat('yyyy-mm-dd HH:MM:ss')
                    }, id, 'Pending', 'Rejected']); //end update query

                    //get all the request which we send
                    Customer.get_sent_requested_ids(id, (resIds) => {
                        //change status as free
                        con.query("UPDATE tbl_user SET is_free = 'Free' WHERE id = '" + resRide.driver_id + "'", function (err) {
                            //find next near driver
                            let param = {
                                latitude: resRide.pickup_latitude,
                                longitude: resRide.pickup_longitude,
                                dropoff_latitude: resRide.dropoff_latitude,
                                dropoff_longitude: resRide.dropoff_longitude,
                                vehicle_id: resRide.vehicle_id,
                                distance: resRide.distance, //For Parcel Vehicle allocation
                                not_in: resIds
                            }
                            //
                            Customer.get_next_free_driver(param, (resDriver, msg, code) => {
                                if (resDriver != undefined) {
                                    /*start counting recursive calling after sending 6 request */
                                    var number_of_request_send = "SELECT COUNT(id) AS number_of_request FROM tbl_ride_queue WHERE ride_id = " + resRide.id + "";
                                    //console.log('number_of_request_send >> ', number_of_request_send);
                                    con.query(number_of_request_send, function (err, request_result) {
                                        if (!err && request_result != undefined) {
                                            //console.log('request_result[0].number_of_request >> ', request_result[0].number_of_request);
                                            if (request_result[0].number_of_request === 6) {
                                                clearInterval(interval);
                                                let user_make_free = "UPDATE tbl_user SET is_free = 'Free' WHERE id = " + resDriver.id + "";
                                                //console.log('user_make_free >> ', user_make_free);
                                                con.query(user_make_free, function (err) {
                                                    if (err) {
                                                        console.log(err)
                                                    }
                                                });

                                                con.query('UPDATE tbl_ride  SET ?  WHERE id=?', [{
                                                    driver_id: 0,
                                                    status: "Not_accepted"
                                                }, id]);

                                                const selectRides = "SELECT id, status FROM tbl_ride WHERE id = " + id;
                                                con.query(selectRides, (err, parent) => {
                                                            const updateParam = {
                                                                status: "Not_accepted"
                                                            }
                                                            const updateChildRides = "UPDATE tbl_ride SET ? WHERE parent_ride_id= " + parent[0].id;
                                                            con.query(updateChildRides, updateParam, (err, result) => {
                                                            });
                                                    }
                                                );

                                                con.query('UPDATE tbl_ride_queue  SET ?  WHERE ride_id=? AND status=? AND status!=?', [{
                                                    status: 'Auto_rejected',
                                                    auto_rejected_at: dateFormat('yyyy-mm-dd HH:MM:ss')
                                                }, id, 'Pending', 'Rejected']);

                                                common.prepare_notification({
                                                    sender_id: 0,
                                                    receiver_id: resRide.customer_id,
                                                    action_id: id,
                                                    msg: t('push_no_nearby_driver_not_founds'),
                                                    tag: 'NoDriverFound',
                                                    title: 'No Driver Found',
                                                    add_notification: 0,
                                                    sender_type: "Admin",
                                                    receiver_type: "Customer"
                                                });
                                                return;
                                                /*stop recursive calling after sending 6 request */
                                            } else {
                                                //get customer details
                                                Customer.get_customer_name(resRide.customer_id, function (name) {
                                                    //prepare and send push notification to driver
                                                    common.prepare_notification({
                                                        sender_id: resRide.customer_id,
                                                        receiver_id: resDriver.id,
                                                        action_id: id,
                                                        msg: t('push_new_ride_request'),
                                                        tag: 'RideRequest',
                                                        title: 'Ride Request',
                                                        add_notification: 1,
                                                        sender_type: "Customer",
                                                        receiver_type: "Driver",
                                                        title: 'New',
                                                        status: 'New',
                                                        name: name
                                                    });
                                                    //add order request
                                                    con.query("UPDATE tbl_ride SET driver_id = '" + resDriver.id + "' WHERE id = '" + resRide.id + "'", function (err) {
                                                        //update driver status as free
                                                        const selectRides = "SELECT id, status FROM tbl_ride WHERE id = " + resRide.id;
                                                        con.query(selectRides, (err, parent) => {
                                                                const updateParam = {
                                                                    driver_id: resDriver.id
                                                                }
                                                                const updateChildRides = "UPDATE tbl_ride SET ? WHERE parent_ride_id= " + parent[0].id;
                                                                con.query(updateChildRides, updateParam, (err, result) => {
                                                                });
                                                            }
                                                        );
                                                        con.query("UPDATE tbl_user SET is_free = 'Busy' WHERE id = '" + resDriver.id + "'");
                                                        Customer.add_ride_request({
                                                            ride_id: id,
                                                            driver_id: resDriver.id,
                                                            status: 'Pending',
                                                            insertdate: dateFormat('yyyy-mm-dd HH:MM:ss')
                                                        })
                                                    });
                                                })
                                            }
                                            //console.log('request_result >> ', request_result[0].number_of_request);
                                        } else {

                                        }
                                    }); //end select query


                                } else {
                                    clearInterval(interval)
                                    //update flag no driver is available
                                    con.query("DELETE FROM tbl_usedpromocode WHERE ride_id = '" + id + "' AND user_id = '" + resRide.customer_id + "' AND promocode_id='" + resRide.promocode_id + "'", function (err, result, fields) {
                                    });

                                    con.query('UPDATE tbl_promocode SET count = count + 1 WHERE id = "' + resRide.promocode_id + '"', function (err) {
                                    });

                                    con.query('UPDATE tbl_ride  SET ?  WHERE id=?', [{
                                        driver_id: 0,
                                        status: "Not_accepted"
                                    }, id]);

                                    const selectRides = "SELECT id FROM tbl_ride WHERE id = " + id;
                                    con.query(selectRides, (err, parent) => {
                                                const updateParam = {
                                                    status: "Not_accepted"
                                                }
                                                const updateChildRides = "UPDATE tbl_ride SET ? WHERE parent_ride_id= " + parent[0].id;
                                                con.query(updateChildRides, updateParam, (err, result) => {
                                                });
                                        }
                                    );

                                    common.prepare_notification({
                                        sender_id: 0,
                                        receiver_id: resRide.customer_id,
                                        action_id: id,
                                        msg: t('push_no_nearby_driver_not_founds'),
                                        tag: 'NoDriverFound',
                                        title: 'No Driver Found',
                                        add_notification: 0,
                                        sender_type: "Admin",
                                        receiver_type: "Customer"
                                    })
                                }
                            })
                        });
                    })
                } else if (resRide.status == "Pending" && resRide.ride_type == "Later") {
                    //update flag no driver is available
                    con.query('UPDATE tbl_ride_queue  SET ?  WHERE ride_id=? AND status=?', [{status: 'Auto_rejected'}, id, 'Pending']); //end update query
                    //get all the
                    Customer.get_sent_requested_ids(id, (resIds) => {
                        //find next near driver
                        let param = {
                            latitude: resRide.pickup_latitude,
                            longitude: resRide.pickup_longitude,
                            dropoff_latitude: resRide.dropoff__latitude,
                            dropoff_longitude: resRide.dropoff__longitude,
                            parcel_reciver_phone: resRide.parcel_reciver_phone,
                            car_id: resRide.car_id,
                            limit: 1,
                            category: resRide.category,
                            no_of_person: resRide.no_of_person,
                            not_in: resIds
                        }
                        Customer.get_next_free_driver(param, (resDriver, msg, code) => {
                            if (resDriver != undefined) {
                                //get customer detaisl
                                Customer.get_customer_name(resRide['customer_id'], function (name) {
                                    //prepare and send push notification to driver
                                    common.prepare_notification({
                                        sender_id: resRide['customer_id'],
                                        receiver_id: resDriver.id,
                                        action_id: id,
                                        msg: t('push_msg_ride_request', {field: name}),
                                        tag: 'RideRequest',
                                        title: 'Ride Request',
                                        add_notification: 1,
                                        'sender': "Customer",
                                    })
                                    //add order request
                                    con.query("UPDATE tbl_ride SET driver_id = '" + resDriver.id + "' WHERE id = '" + resRide.id + "'", function (err) {
                                        Customer.add_ride_request({
                                            ride_id: id,
                                            driver_id: resDriver.id,
                                            status: 'pending',
                                            request_type: resDriver.type
                                        })
                                    });
                                })
                            } else {
                                //console.log("No Driver Founds")
                                clearInterval(interval)
                                //update flag no driver is available
                                con.query('UPDATE tbl_ride  SET ?  WHERE id=?', [{
                                    driver_id: 0,
                                    status: "Not_accepted"
                                }, id]);
                                const selectRides = "SELECT id, status FROM tbl_ride WHERE id = " + id;
                                con.query(selectRides, (err, parent) => {
                                        if(parent[0].status === "Not_accepted") {
                                            const updateParam = {
                                                status: "Not_accepted"
                                            }
                                            const updateChildRides = "UPDATE tbl_ride SET ? WHERE parent_ride_id= " + parent;
                                            con.query(updateChildRides, updateParam, (err, result) => {
                                            });
                                        }
                                    }
                                );
                                common.prepare_notification({
                                    sender_id: 0,
                                    receiver_id: resRide['user_id'],
                                    action_id: id,
                                    msg: t('push_no_nearby_driver_not_founds'),
                                    tag: 'NoDriverFound',
                                    title: 'No Driver Found',
                                    add_notification: 0,
                                    'sender': "Admin"
                                })
                            }
                        })
                    })
                } else {
                    clearInterval(interval)
                    return
                    Customer.get_driver_detail(resRide.driver_id, (resDriver) => {
                        resRide.driver_detail = resDriver
                        cb(resRide, t('data_found'), '1')
                    })
                }

            })
        }, 30000, id);
    },

    //get_next_free_driver
    get_next_free_driver: function (req, callback) {
        var parcel = 'off';
        /*/For Parcel Delivery : get_nearby_driver function: 
        if(req.vehicle_id == 31 && parseFloat(req.distance) < 3){
            req.vehicle_id = 38; //request to Cysle
            parcel = 'On';
        }
        else if(req.vehicle_id == 31 && parseFloat(req.distance) > 3){
            req.vehicle_id = 23; //request to Bike
            parcel = 'On';
        }else{
            req.vehicle_id = req.vehicle_id;
        }
        //Parcel Delivery condition close*/
        common.get_vehicle(req.vehicle_id, function (vehicle_result) {
            var attribute_value = '';
            if (vehicle_result.vehicle_type == 'Car') {
                attribute_value = 'car_distance_data';
            } else if (vehicle_result.vehicle_type == 'Bike') {
                attribute_value = 'bike_distance_data';
            } else if (vehicle_result.vehicle_type == 'Micro bus') {
                attribute_value = 'microbus_distance_data';
            } else if (vehicle_result.vehicle_type == 'CNG') {
                attribute_value = 'cng_distance_data';
            } else if (vehicle_result.vehicle_type == 'Ambulance') {
                attribute_value = 'ambulance_distance_data';
            }else if (vehicle_result.vehicle_type == 'Cycle') {
                attribute_value = 'cycle_distance_data';
            }


            common.get_settings(attribute_value, function (distance_radius) {
                var distance_data = JSON.parse(distance_radius.attribute_value);
                var pre_distance = '';
                var distance = ", round(('6371' * acos (cos ( radians(" + req.latitude + ") ) * cos( radians( d.latitude ) ) * cos( radians( d.longitude ) - radians(" + req.longitude + ") )" + " + sin ( radians(" + req.latitude + ") )* sin( radians( d.latitude ) ) ) ),2) AS distance";
                var sql_search = ' d.login="Online" AND d.vehicle_id is not null AND d.is_service = "On" AND d.is_free= "Free" AND d.is_verified = "Verified" AND d.status = "Active" AND d.currently_online = 1 AND d.user_type = "Driver" AND d.vehicle_id = "' + req.vehicle_id + '"';
                if(req.parcel_reciver_phone != undefined){ parcel = 'On'}
                if (req.not_in != undefined)
                    sql_search += ' AND d.id NOT IN (SELECT driver_id FROM tbl_ride WHERE status IN ("Accepted","Started","Arrived")) AND d.id NOT IN (' + req.not_in + ')';

                if((req.vehicle_id == 23 || req.vehicle_id == 6 || req.vehicle_id == 7 || req.vehicle_id == 38) && parcel == 'On'){sql_search += " And d.is_parcel = 'yes' AND d.parcel='On'"; }

                sql_search += " having distance <= " + distance_data.distance_radius + " ";

                var query = 'SELECT d.id, d.vehicle_id, d.latitude, d.longitude ' + distance + ' ' + pre_distance + ' FROM tbl_user d WHERE ' + sql_search + ' ORDER BY distance LIMIT 1';
                console.log("Driver Searching >> ", query);
                con.query(query, function (err, result) {
                    if (!err && result[0] != undefined) {
                        callback(result[0], t('text_near_by_driver_found'), '1')
                    } else {
                        callback(undefined, t('text_near_by_driver_not_found'), '2');
                    }
                });
            });
        });
    },

    // get_driver_lat long
    get_drivers_latlong: function (req, callback) {
        var params = {};
        if (req.latitude != undefined && req.latitude != '') {
            params.pre_latitude = req.latitude;
        }
        if (req.longitude != undefined && req.longitude != '') {
            params.pre_longitude = req.longitude;
        }
        con.query("SELECT * FROM tbl_user WHERE id = '" + req.driver_id + "' and user_type = 'Driver' ", params, function (err, result_2, fields) {
            var resResult = result_2[0];
            if (resResult.latitude != undefined && resResult.latitude != '') {
                params.latitude = resResult.latitude;
            }
            if (resResult.longitude != undefined && resResult.longitude != '') {
                params.longitude = resResult.longitude;
            }
            callback(params, t('text_driver_detail'), 1);
        });
    },

    //get order details
    get_order_detail_check: function (id, callback) {
        con.query('SELECT * FROM tbl_ride WHERE id=' + id, function (err, result) {
            if (!err && result[0] != undefined) {
                callback(result[0], t('data_found'), '1')
            } else {
                callback(null, t('data_not_found'), '2');
            }
        }); //end select query
    },

    //get ids those already received order request.
    get_sent_requested_ids: function (id, callback) {
        con.query('SELECT driver_id FROM tbl_ride_queue WHERE ride_id=' + id,
            function (err, result) {
                if (!err && result[0] != undefined) {
                    callback(result.map((item) => {
                        return item.driver_id
                    }).toString(), t('data_found'), '1')
                } else {
                    callback(undefined, t('no_data_found'), '2');
                }
            }); //end select query
    },

    // get ride details
    get_ride_details: function (req, callback) {
        con.query("SELECT r.*,CONCAT('" + globals.PATH_IMAGE + "',r.path) as path  FROM tbl_ride r WHERE r.id =" + req.ride_id + " AND r.customer_id=" + req.user_id, function (err, result, fields) {
            if (!err) {
                if (result.length > 0) {
                    let rides = [];
                    result[0].vehicle_details = (result[0].vehicle_details != "" && result[0].vehicle_details != undefined) ? JSON.parse(result[0].vehicle_details) : [];
                    result[0].promocode = (result[0].promocode != "" && result[0].promocode != undefined) ? JSON.parse(result[0].promocode) : [];
                    //get driver details

                    result[0].base_fare = (result[0].base_fare).toFixed(2);
                    result[0].amount = (result[0].amount).toFixed(2);
                    result[0].doctor_fee = (result[0].doctor_fee).toFixed(2);
                    result[0].total_amount = (result[0].total_amount).toFixed(2);
                    result[0].wallet = (result[0].wallet).toFixed(2);
                    result[0].driver_earning = (result[0].driver_earning).toFixed(2);
                    result[0].owner_earning = (result[0].owner_earning).toFixed(2);
                    result[0].promocode_amount = (result[0].promocode_amount).toFixed(2);

                    Customer.get_driver_detail_for_ride(result[0].driver_id, function (driver_detail) {
                        result[0].driver_detail = driver_detail;
                        rides.push(result[0]);
                        const selectChildRides = "SELECT * FROM tbl_ride WHERE parent_ride_id = " + result[0].id;
                        con.query(selectChildRides, (err, childRides) => {
                            if (childRides.length > 0) {
                                childRides.map(childRide => {
                                    childRide.vehicle_details = (childRide.vehicle_details != "" && childRide.vehicle_details != undefined) ? JSON.parse(childRide.vehicle_details) : [];
                                    childRide.promocode = (childRide.promocode != "" && childRide.promocode != undefined) ? JSON.parse(childRide.promocode) : [];
                                    //get driver details

                                    childRide.base_fare = (childRide.base_fare).toFixed(2);
                                    childRide.amount = (childRide.amount).toFixed(2);
                                    childRide.doctor_fee = (childRide.doctor_fee).toFixed(2);
                                    childRide.total_amount = (childRide.total_amount).toFixed(2);
                                    childRide.wallet = (childRide.wallet).toFixed(2);
                                    childRide.driver_earning = (childRide.driver_earning).toFixed(2);
                                    childRide.owner_earning = (childRide.owner_earning).toFixed(2);
                                    childRide.promocode_amount = (childRide.promocode_amount).toFixed(2);

                                    Customer.get_driver_detail_for_ride(childRide.driver_id, function (driver_detail) {
                                        childRide.driver_detail = driver_detail;
                                        rides.push(childRide);
                                        if(rides.length === (childRides.length+1)){
                                            callback({multiple_request: rides}, t('text_ride_details_found'), 1);
                                        }
                                    })
                                })
                            }else{
                                callback(result[0], t('text_ride_details_found'), 1);
                            }
                        })
                    })
                } else {
                    callback(null, t('text_ride_details_not_found'), 2);
                }
            } else {
                callback(null, t('text_user_err'), 0);
            }
        });
    },

    // get_driver_detail
    get_driver_detail_for_ride: function (id, callback) {
        var driver_details_with_vehicle = "SELECT t.id, t.`country_code`,t.`phone`, t.name, t.latitude, t.longitude, CONCAT('" + globals.DRIVER_IMAGE + "',t.profile_image) as profile_image," +
            " t.`rating`, tdv.make, tdv.model FROM tbl_user AS t" +
            " LEFT JOIN tbl_driver_vehicle AS tdv ON t.id = tdv.`driver_id` WHERE t.id = " + id + "";
        con.query(driver_details_with_vehicle, function (err, result) {
            if (!err && result.length > 0) {
                callback(result[0]);
            } else {
                callback({})
            }
        })
    },

    // get_driver_detail
    get_driver_detail: function (id, callback) {
        con.query("SELECT *, CONCAT('" + globals.DRIVER_IMAGE + "',profile_image) as profile_image FROM tbl_user WHERE id = '" + id + "'", function (err, result) {
            if (!err && result.length > 0) {
                callback(result[0]);
            } else {
                callback({})
            }
        })
    },

    // get my rides
    get_my_rides: function (req, callback) {
        var rideType = req.ride_type == 'Past' ? "'Now'" : "'Later'";
        var completedCondition = req.ride_type == 'Past' ? "AND r.status IN ('Completed','Confirmed', 'Cancelled')" : "";
        if (req.ride_type == 'Past') {
            var sql = "SELECT r.id, r.start_datetime, r.end_datetime, r.total_time, r.total_amount, r.amount, r.pickup_address, r.actual_dropoff_address as dropoff_address, r.dropoff_address as request_dropoff_address," +
                " CONVERT(r.vehicle_details USING utf8) as vehicle_details, r.promocode_amount, r.base_fare, r.status, r.pickup_latitude," +
                " r.dropoff_latitude as request_dropoff_latitude, r.dropoff_longitude as request_dropoff_longitude," +
                " r.pickup_longitude, r.actual_dropoff_latitude as dropoff_latitude, r.actual_dropoff_longitude as dropoff_longitude, r.payment_type, r.ride_type, r.wallet, " +
                " IFNULL(r.doctor_fee, 0) AS doctor_fee, r.actual_pickup_address, r.actual_pickup_latitude, r.actual_pickup_longitude," +
                " d.name, d.rating, CONCAT('" + globals.DRIVER_IMAGE + "',d.profile_image) as profile_image," +
                " CONCAT('" + globals.PATH_IMAGE + "',r.path) as path" +
                " FROM tbl_ride as r LEFT JOIN tbl_user as d ON r.driver_id = d.id" +
                " WHERE r.customer_id = " + req.user_id + " AND r.ride_type = " + rideType + " " +
                completedCondition +
                " ORDER BY r.id DESC LIMIT " + ((req.page - 1) * globals.per_page) + "," + globals.per_page + "";
        } else {
            var sql = "SELECT r.id, r.start_datetime, r.end_datetime, r.total_time, r.total_amount, r.amount, r.pickup_address, r.dropoff_address, r.dropoff_address as request_dropoff_address," +
                " CONVERT(r.vehicle_details USING utf8) as vehicle_details, r.promocode_amount, r.base_fare, r.status, r.pickup_latitude," +
                " r.dropoff_latitude as request_dropoff_latitude, r.dropoff_longitude as request_dropoff_longitude," +
                " r.pickup_longitude, r.dropoff_latitude, r.dropoff_longitude, r.payment_type, r.ride_type," +
                " IFNULL(r.doctor_fee, 0) AS doctor_fee, r.actual_pickup_address, r.actual_pickup_latitude, r.actual_pickup_longitude," +
                " d.name, d.rating, CONCAT('" + globals.DRIVER_IMAGE + "',d.profile_image) as profile_image," +
                " CONCAT('" + globals.PATH_IMAGE + "',r.path) as path" +
                " FROM tbl_ride as r LEFT JOIN tbl_user as d ON r.driver_id = d.id" +
                " WHERE r.customer_id = " + req.user_id + " AND r.ride_type = " + rideType + " " +
                completedCondition +
                " ORDER BY r.id DESC LIMIT " + ((req.page - 1) * globals.per_page) + "," + globals.per_page + "";
        }
        //console.log(sql);
        con.query(sql, function (err, myrides, fields) {
            if (!err) {
                if (myrides.length > 0) {
                    callback(myrides, t('ride_past_list'), '1');
                } else {
                    callback(null, t('past_ride_list_not_found'), '2');
                }
            } else {
                callback(null, t('text_user_err'), 0);
            }
        });
        /*
        if (req.ride_type == 'Future') {
            var currentdatetime = dateFormat('yyyy-mm-dd HH:MM:ss');
            var sql = "SELECT m.*, (CASE WHEN (r.id IS NULL AND b.id IS NULL) THEN '1' ELSE '0' END) AS is_avail  FROM tbl_ride_mapping as m LEFT JOIN tbl_ride r ON m.ride_id = r.id LEFT JOIN tbl_bus_booking b ON m.ride_id = b.id WHERE m.user_id = "+req.user_id+" AND m.order_datetime > '"+currentdatetime+"'  HAVING is_avail = 0 ORDER BY m.id DESC LIMIT " + ((req.page - 1) * globals.per_page) + "," + globals.per_page + "";
            con.query(sql, function(err, result, fields) {
                if(!err){
                    if (result.length > 0) {
                        var row=0;
                        var myFutureRides = [];
                        asyncLoop(result, function (item, next) {
                            if (item.type == 'Taxi') {
                                Customer.get_taxi_details(item,req.ride_type, function(taxiResult){
                                    if (typeof taxiResult == 'undefined') {
                                        next();
                                    }
                                    else {
                                        taxiResult.id = item.id;
                                        taxiResult.ride_id = item.ride_id;
                                        taxiResult.ride_type = item.type;
                                        myFutureRides[row] = taxiResult;
                                        row++;
                                        next();
                                    }
                                });
                            }
                            else {
                                Customer.get_bus_details(item,req.ride_type, function(busResult){
                                    if (typeof busResult == 'undefined') {
                                        next();
                                    }
                                    else {
                                        busResult.id = item.id;
                                        busResult.ride_id = item.ride_id;
                                        busResult.ride_type = item.type;
                                        myFutureRides[row] = busResult;
                                        row++;
                                        next();
                                    }
                                });
                            }
                        }, function () {
                            if (myFutureRides.length > 0) {
                                callback(myFutureRides, t('future_ride_list'), '1');
                            }
                            else {
                                callback(null, t('future_ride_list_not_found'), '2');
                            }
                        });
                    }
                    else {
                        callback(null, t('future_ride_list_not_found'), '2');
                    }
                }
                else {
                    callback(null, t('text_user_err'), 0);
                }
            });
        }
        else if(req.ride_type == 'Past') {
            var sql = "SELECT m.*,r.ride_type, (CASE WHEN (r.id IS NULL AND b.id IS NULL) THEN '1' ELSE '0' END) AS is_avail  FROM tbl_ride_mapping as m LEFT JOIN tbl_ride r ON m.ride_id = r.id LEFT JOIN tbl_bus_booking b ON m.ride_id = b.id WHERE m.user_id = "+req.user_id+" AND m.order_datetime < '"+currentdatetime+"'  HAVING is_avail = 0 ORDER BY m.id DESC LIMIT " + ((req.page - 1) * globals.per_page) + "," + globals.per_page + "";
            con.query(sql, function(err, result, fields) {
                if(!err){
                    if (result.length > 0) {
                        var row=0;
                        var myrides = [];
                        asyncLoop(result, function (item, next) {
                            if (item.type == 'Taxi') {
                                Customer.get_taxi_details(item,req.ride_type, function(taxiResult){
                                    if (typeof taxiResult == 'undefined') {
                                        next();
                                    }
                                    else {
                                        taxiResult.id = item.id;
                                        taxiResult.ride_id = item.ride_id;
                                        taxiResult.ride_type = item.type;
                                        myrides[row] = taxiResult;
                                        row++;
                                        next();
                                    }
                                });
                            }
                            else {
                                Customer.get_bus_details(item,req.ride_type, function(busResult){
                                    if (typeof busResult == 'undefined') {
                                        next();
                                    }
                                    else {
                                        busResult.id = item.id;
                                        busResult.ride_id = item.ride_id;
                                        busResult.ride_type = item.type;
                                        myrides[row] = busResult;
                                        row++;
                                        next();
                                    }
                                });
                            }
                        }, function () {
                            // console.log(myrides);
                            if (myrides.length > 0) {
                                callback(myrides, t('ride_past_list'), '1');
                            }
                            else {
                                callback(null, t('past_ride_list_not_found'), '2');
                            }

                        });
                    }
                    else {
                        callback(null, t('past_ride_list_not_found'), '2');
                    }
                }
                else {
                    callback(null, t('text_user_err'), 0);
                }
            });
        }
        else {
            callback(null, t('text_user_err'), '0');
        }*/
    },

    // get taxi details
    get_taxi_details: function (req, ride_type, callback) {
        var status = '';
        if (ride_type == 'Future') {
            status = "AND r.status IN ('Pending','Accepted','Arrived','Started')";
        } else if (ride_type == 'Past') {
            status = "AND r.status IN ('Completed','Confirmed')";
        }

        var sql = "SELECT r.*,d.name,d.rating,CONVERT(r.vehicle_details USING utf8) as vehicle_details, CONVERT(r.promocode USING utf8) as promocode ,CONCAT('" + globals.DRIVER_IMAGE + "',d.profile_image) as profile_image,CONCAT('" + globals.PATH_IMAGE + "',r.path) as path FROM tbl_ride as r LEFT JOIN tbl_user as d ON r.driver_id = d.id WHERE r.id= " + req.ride_id + " AND  r.customer_id = " + req.user_id + " " + status + ""
        con.query(sql, function (err, result, fields) {
            if (!err) {
                if (result.length > 0) {
                    var taxi_result = result[0];
                    taxi_result.vehicle_details = (taxi_result.vehicle_details !== "" && taxi_result.vehicle_details != undefined) ? JSON.parse(taxi_result.vehicle_details) : {};
                    taxi_result.promocode = (taxi_result.promocode !== "" && taxi_result.promocode != undefined) ? JSON.parse(taxi_result.promocode) : {};

                    callback(taxi_result);
                } else {
                    callback(undefined);
                }
            } else {
                callback(undefined);
            }
        });
    },

    // get_bus_details
    get_bus_details: function (req, ride_type, callback) {
        var status = "AND status IN ('Completed','Confirmed')";
        con.query("SELECT *,CONVERT(bus_details USING utf8) as bus_details,CONVERT(promocode USING utf8) as promocode FROM tbl_bus_booking WHERE id = " + req.ride_id + "  AND user_id='" + req.user_id + "' " + status + "  ", function (err, result, fields) {
            if (!err) {
                if (result.length > 0) {
                    var busResult = result[0];
                    var params = {
                        'bus_details': (busResult.bus_details !== "" && busResult.bus_details != undefined) ? JSON.parse(busResult.bus_details) : {},
                        'promocode': (busResult.promocode !== "" && busResult.promocode != undefined) ? JSON.parse(busResult.promocode) : {},
                        'date_time': busResult.date_time,
                        'total_seat': busResult.bus_seats,
                        'seat_choice': busResult.seat_choice,
                        'per_seat_amount': busResult.per_seat_amount,
                        'service_charge': (busResult.service_charge).toFixed(2),
                        'processing_charge': (busResult.processing_charge).toFixed(2),
                        'payment_type': (busResult.payment_type),
                        'base_fare': (busResult.base_fare).toFixed(2),
                        'amount': (busResult.amount).toFixed(2),
                        'wallet': (busResult.wallet).toFixed(2),
                        'bus_company_earning': (busResult.bus_company_earning).toFixed(2),
                        'owner_earning': (busResult.owner_earning).toFixed(2),
                        'promocode_amount': (busResult.promocode_amount).toFixed(2),
                        // 'route_details' : routeResult,
                    }
                    delete params.bus_details.seat_layout;
                    delete params.bus_details.working_days;

                    // console.log(params.bus_details); return false;
                    // route remaining
                    con.query("SELECT * FROM tbl_bus_route WHERE id = " + busResult.route_id + "", function (err, routeResult, fields) {
                        if (!err) {
                            if (routeResult.length > 0) {
                                var routeResult = {
                                    'start_point': routeResult[0].start_point,
                                    'end_point': routeResult[0].end_point,
                                    'start_time': routeResult[0].start_time,
                                    'end_time': routeResult[0].end_time,
                                    'total_time': routeResult[0].total_time,
                                }
                                params.routeResult = routeResult;
                                callback(params);
                            } else {
                                callback(busResult);
                            }
                        } else {
                            callback(busResult);
                        }
                    });
                } else {
                    callback(undefined);
                }
            } else {
                callback(undefined);
            }
        });
    },

    // cancel request
    cancel_request: function (req, callback) {
        con.query("SELECT * FROM tbl_ride WHERE id =" + req.ride_id + " AND customer_id='" + req.user_id + "'", function (err, result, fields) {
            if (!err) {
                if (result.length > 0) {
                    const resRide = result[0];
                        const driver_id = resRide.driver_id;
                        if (resRide.status === "Accepted" || resRide.status === "Arrived" || resRide.status === "Pending" || resRide.status === "Directcall_pending") {
                            // const selectChildRides = "SELECT id FROM tbl_ride WHERE parent_ride_id = " + resRide.id;
                            // con.query(selectChildRides, (err, childRides) => {
                            //     if(childRides.length > 0){
                            //         childRides.map( childRide => {
                            //             con.query("UPDATE tbl_ride_queue  SET ?  WHERE ride_id= " + childRide.id +" AND driver_id= " + driver_id , {
                            //                 "status": 'Cancelled'
                            //             },function(err){
                            //                 const currentTime = new Date();
                            //                 var param = {
                            //                     status: 'Cancelled',
                            //                     cancel_by: 'Customer',
                            //                     cancel_reason: req.reason,
                            //                     cancelled_at: currentTime
                            //                 }
                            //
                            //                 if (req.feedback != undefined && req.feedback != '') {
                            //                     param['feedback'] = req.feedback;
                            //                 }
                            //                 let waiting_time = 0;
                            //                 if(result[0].accepted_at){
                            //                     const acceptTime = new Date(result[0].accepted_at);
                            //                     const diff =  currentTime.getTime() - acceptTime.getTime();
                            //                     waiting_time = diff / 1000;
                            //                 }
                            //                 if (resRide.cancel_time < waiting_time) {
                            //                     Customer.get_customer_name_image(req.user_id, function (userResult) {
                            //                         con.query("UPDATE tbl_user SET ? WHERE id = " + req.user_id, {wallet: (parseFloat(userResult.wallet) - parseFloat(result[0].cancellation))}, function (err, cancelresult, fields) {
                            //                         });
                            //                         common.add_to_table("tbl_wallet", {
                            //                             ride_id: resRide.id,
                            //                             customer_id: req.user_id,
                            //                             amount: resRide.cancellation,
                            //                             type: 'Debited',
                            //                             description: 'Cancellation amount',
                            //                             status: 'Ride',
                            //                             currentdate: dateFormat('yyyy-mm-dd')
                            //                         }, function (result) {
                            //                         });
                            //                     });
                            //                 }
                            //
                            //                 con.query("DELETE FROM tbl_usedpromocode WHERE ride_id = '" + resRide.id + "' AND user_id = '" + resRide.customer_id + "' AND promocode_id='" + resRide.promocode_id + "'", function (err, result, fields) {
                            //                 });
                            //
                            //                 con.query('UPDATE tbl_promocode SET count = count + 1 WHERE id = "' + resRide.promocode_id + '"', function (err) {
                            //                 });
                            //                 // var promocode_params = {
                            //                 // 'status' : 'Verified'
                            //                 // }
                            //                 // con.query('UPDATE tbl_promocode_request  SET ?  WHERE user_id=? AND ride_id=? AND name=? AND promocodetype=?', [promocode_params, result[0].customer_id,result[0].id, result[0].promocode_name, result[0].promocode_type],function(err){  });
                            //
                            //                 Customer.update_free_status(driver_id, "Free", function (result) {
                            //                     con.query("UPDATE tbl_ride SET ? WHERE id = " + resRide.id, param, function (err, result_ord, fields) {
                            //                         // console.log(this.sql)
                            //                         const selectChildRides = "SELECT id FROM tbl_ride WHERE parent_ride_id = " + resRide.id;
                            //                         con.query(selectChildRides, (err, childRides) => {
                            //                             if(childRides.length > 0){
                            //                                 childRides.map( childRide => {
                            //                                     con.query("UPDATE tbl_ride  SET ?  WHERE id= " + childRide.id, param,function(err){
                            //                                     });
                            //                                 })
                            //                             }
                            //                         })
                            //                         if (!err) {
                            //                             // console.log('holla');
                            //                         }
                            //                     });
                            //                 });
                            //             });
                            //         })
                            //     }
                            // })
                            con.query("UPDATE tbl_ride_queue SET ? WHERE ride_id = " + resRide.id + " AND driver_id = " + driver_id, {
                                "status": 'Cancelled'
                            }, function (err, result_req, fields) {
                                if (!err) {
                                    const currentTime = new Date();
                                    var param = {
                                        status: 'Cancelled',
                                        cancel_by: 'Customer',
                                        cancel_reason: req.reason,
                                        cancelled_at: currentTime
                                    }

                                    if (req.feedback != undefined && req.feedback != '') {
                                        param['feedback'] = req.feedback;
                                    }
                                    let waiting_time = 0;
                                    if(result[0].accepted_at){
                                        const acceptTime = new Date(result[0].accepted_at);
                                        const diff =  currentTime.getTime() - acceptTime.getTime();
                                        waiting_time = diff / 1000;
                                    }
                                    if (resRide.cancel_time < waiting_time) {
                                        Customer.get_customer_name_image(req.user_id, function (userResult) {
                                            con.query("UPDATE tbl_user SET ? WHERE id = " + req.user_id, {wallet: (parseFloat(userResult.wallet) - parseFloat(result[0].cancellation))}, function (err, cancelresult, fields) {
                                            });
                                            common.add_to_table("tbl_wallet", {
                                                ride_id: resRide.id,
                                                customer_id: req.user_id,
                                                amount: resRide.cancellation,
                                                type: 'Debited',
                                                description: 'Cancellation amount',
                                                status: 'Ride',
                                                currentdate: dateFormat('yyyy-mm-dd')
                                            }, function (result) {
                                            });
                                        });
                                    }

                                    con.query("DELETE FROM tbl_usedpromocode WHERE ride_id = '" + resRide.id + "' AND user_id = '" + resRide.customer_id + "' AND promocode_id='" + resRide.promocode_id + "'", function (err, result, fields) {
                                    });

                                    con.query('UPDATE tbl_promocode SET count = count + 1 WHERE id = "' + resRide.promocode_id + '"', function (err) {
                                    });
                                    // var promocode_params = {
                                    // 'status' : 'Verified'
                                    // }
                                    // con.query('UPDATE tbl_promocode_request  SET ?  WHERE user_id=? AND ride_id=? AND name=? AND promocodetype=?', [promocode_params, result[0].customer_id,result[0].id, result[0].promocode_name, result[0].promocode_type],function(err){  });

                                    Customer.update_free_status(driver_id, "Free", function (result) {
                                        con.query("UPDATE tbl_ride SET ? WHERE id = " + resRide.id, param, function (err, result_ord, fields) {
                                            const selectChildRides = "SELECT id FROM tbl_ride WHERE parent_ride_id = " + resRide.id;
                                            con.query(selectChildRides, (err, childRides) => {
                                                if (childRides.length > 0) {
                                                    childRides.map(childRide => {
                                                        const updateChildRide = "UPDATE tbl_ride SET ? WHERE id = " + childRide.id;
                                                        con.query(updateChildRide, param, (err, result)=>{});
                                                    })
                                                }
                                            })
                                            // console.log(this.sql)
                                            if (!err) {
                                                // console.log('holla');
                                                Customer.get_customer_name(req.user_id, function (name) {
                                                    common.prepare_notification({
                                                        sender_id: req.user_id,
                                                        receiver_id: driver_id,
                                                        action_id: resRide.id,
                                                        msg: t('push_msg_ride_canceled', {field: name}),
                                                        tag: 'RideCancelled',
                                                        title: 'Ride Cancelled',
                                                        add_notification: 1,
                                                        'receiver_type': 'Driver',
                                                        'sender_type': "Customer"
                                                    })
                                                    callback(true, t('ride_canceled'), '1');
                                                })
                                            } else {
                                                callback(null, t('text_user_err'), '0');
                                            }
                                        });
                                    });
                                } else {
                                    callback(null, t('text_user_err'), '0');
                                }
                            });
                        } else if (resRide.status == "Cancelled") {
                            callback(null, t('text_ride_already_cancelled'), '0');
                        } else if (result[0].status == "Not_accepted") {
                            callback(true, t('text_driver_didnt_accept_your_call'), '1');
                        } else {
                            callback(null, t('text_ride_not_cancelled'), '0');
                        }
                } else {
                    callback(null, t('text_ride_not_found'), '0');
                }
            } else {
                callback(null, t('text_user_err'), '0');
            }
        });
    },


    /* confirm ride */
    confirm_ride: function (req, callback) {
        con.query("SELECT * FROM tbl_ride WHERE id = " + req.ride_id + " AND status='Completed' AND customer_id=" + req.user_id, function (err, result, fields) {
            if (!err) {
                if (result[0] != undefined) {
                    var rideResult = result[0];
                    if(req.additional_parcel === 'yes'){
                        con.query("UPDATE tbl_ride SET ? WHERE id = " + req.ride_id, {
                            payment_type: req.payment_type, /*'Card', transaction_id:req.transaction_id,*/
                            status: 'Confirmed',
                            payment_status: "Paid"/*, wallet: wallet_amount*/
                        }, function (err, result_ord, fields) {
                            if (!err) {
                                const selectChildRides = "SELECT id FROM tbl_ride WHERE parent_ride_id = " + req.ride_id;
                                con.query(selectChildRides, (err, childRides) => {
                                    if(childRides.length > 0){
                                        childRides.map( childRide => {
                                            con.query("UPDATE tbl_ride  SET ?  WHERE id=  " + childRide.id, {
                                                payment_type: req.payment_type,
                                                status: 'Confirmed',
                                                payment_status: "Paid",
                                            },function(err){});
                                        })
                                    }
                                });
                                common.prepare_notification({
                                    sender_id: req.user_id,
                                    sender_type: 'Customer',
                                    receiver_type: 'Driver',
                                    receiver_id: rideResult.driver_id,
                                    action_id: req.ride_id,
                                    msg: t('push_msg_ride_confirmed'),
                                    tag: 'RideConfirmed',
                                    title: 'Ride Confirmed',
                                    status: 'Confirmed',
                                    add_notification: 1
                                })
                                callback(true, t('text_ride_confirmed'), '1');
                            }
                        })
                    }
                    else if(rideResult.distance === 0.00 || rideResult.total_time === 0.00){
                        const fake_ride_param = {
                            ride_id: rideResult.id,
                            updated_by: 63,
                            status: 'Fake_Ride'
                        }
                        Customer.fake_ride(fake_ride_param, (result)=>{
                            if(result){
                                callback(true, t('text_ride_confirmed'), '1');
                            }
                        });
                    }
                    else{
                        //payment type check
                        if (req.payment_type == 'Wallet') {
                            Customer.get_driver_total_amount(rideResult.driver_id, function (driverResult) {
                                Customer.get_customer_name_image(req.user_id, function (userResult) {
                                    if (parseFloat(userResult.wallet) >= parseFloat(rideResult.total_amount)) {
                                        con.query("UPDATE tbl_ride SET ? WHERE id = " + req.ride_id, {
                                            payment_type: 'Wallet',
                                            status: 'Confirmed',
                                            payment_status: "Paid",
                                            wallet: rideResult.total_amount
                                        }, function (err, result_ord, fields) {
                                            if (!err) {
                                                //add wallet history
                                                var params = {
                                                    customer_id: req.user_id,
                                                    ride_id: req.ride_id,
                                                    driver_id: rideResult.driver_id,
                                                    amount: rideResult.total_amount,
                                                    description: 'Pay amount for ride',
                                                    transaction_id: '',
                                                    status: 'Ride',
                                                    type: 'Debited',
                                                    currentdate: dateFormat('yyyy-mm-dd')
                                                };
                                                con.query('INSERT INTO tbl_wallet SET ?', params, function (err, result, fields) {
                                                    con.query("UPDATE tbl_user SET ? WHERE id = " + req.user_id, {wallet: (parseFloat(userResult.wallet) - parseFloat(rideResult.total_amount))}, function (err, result, fields) {
                                                        con.query("UPDATE tbl_user SET ? WHERE id = " + rideResult.driver_id, {total_driver_earning: (parseFloat(driverResult.total_driver_earning) + parseFloat(rideResult.driver_earning))}, function (err, result, fields) {

                                                            //For settlement table
                                                            if (rideResult.payment_type == 'Cash') {
                                                                var query = "SELECT * FROM tbl_driver_settlement_amount WHERE driver_id=" + rideResult.driver_id;
                                                                con.query(query, function (err, settlementresult, fields) {
                                                                    if (!err) {
                                                                        var adjustAmount = 0;
                                                                        var last_adjust_amount = 0;
                                                                        if (settlementresult.length > 0) {
                                                                            //Reverse with previous adjust amount for that driver
                                                                            last_adjust_amount = Number(rideResult.driver_earning).toFixed(2) * Number(-1);
                                                                            adjustAmount = (Number(settlementresult[0].current_adjust_amount) - Number(rideResult.owner_earning) - Number(rideResult.driver_earning)).toFixed(2);
                                                                            var params = {
                                                                                driver_id: rideResult.driver_id,
                                                                                current_adjust_amount: adjustAmount,
                                                                                last_adjust_amount: last_adjust_amount,
                                                                                last_ride_adjust_date_time: dateFormat('yyyy-mm-dd HH:MM:ss'),
                                                                            };

                                                                            //now update into the database
                                                                            con.query("UPDATE tbl_driver_settlement_amount SET ? WHERE driver_id = " + rideResult.driver_id, params);
                                                                        }
                                                                    }
                                                                });
                                                                //Settlement table data update finish
                                                            }

                                                            Customer.get_customer_name(req.user_id, function (name) {
                                                                if (rideResult.ride_type == 'Now') {
                                                                    var mapping_params = {
                                                                        user_id: req.user_id,
                                                                        ride_id: req.ride_id,
                                                                        order_datetime: dateFormat('yyyy-mm-dd HH:MM:ss'),
                                                                        type: 'Taxi',
                                                                    }
                                                                    con.query('INSERT INTO tbl_ride_mapping SET ?', mapping_params, function (err, result, fields) {
                                                                        common.prepare_notification({
                                                                            sender_id: req.user_id,
                                                                            name: name,
                                                                            sender_type: 'Customer',
                                                                            receiver_type: 'Driver',
                                                                            receiver_id: rideResult.driver_id,
                                                                            action_id: req.ride_id,
                                                                            msg: t('push_msg_ride_confirmed'),
                                                                            tag: 'RideConfirmed',
                                                                            title: 'Ride Confirmed',
                                                                            status: 'Confirmed',
                                                                            add_notification: 1
                                                                        })
                                                                        callback(true, t('text_ride_confirmed'), '1');
                                                                    });
                                                                } else {
                                                                    common.prepare_notification({
                                                                        sender_id: req.user_id,
                                                                        name: name,
                                                                        sender_type: 'Customer',
                                                                        receiver_type: 'Driver',
                                                                        receiver_id: rideResult.driver_id,
                                                                        action_id: req.ride_id,
                                                                        msg: t('push_msg_ride_confirmed'),
                                                                        tag: 'RideConfirmed',
                                                                        title: 'Ride Confirmed',
                                                                        status: 'Confirmed',
                                                                        add_notification: 1
                                                                    })
                                                                    callback(true, t('text_ride_confirmed'), '1');
                                                                }
                                                            })
                                                        });
                                                    });
                                                });
                                            } else {
                                                callback(null, t('text_user_err'), '0');
                                            }
                                        });
                                    } else {
                                        callback(null, t('ride_unavailable_balance'), '0');
                                    }
                                })
                            });

                        } else if (req.payment_type == 'Cash') {
                            Customer.get_driver_total_amount(rideResult.driver_id, function (userResult) {
                                con.query("UPDATE tbl_ride SET ? WHERE id = " + req.ride_id, {
                                    payment_type: 'Cash',
                                    status: 'Confirmed',
                                    payment_status: "Paid"/*, wallet: wallet_amount*/
                                }, function (err, result_ord, fields) {
                                    if (!err) {
                                        con.query("UPDATE tbl_user SET ? WHERE id = " + rideResult.driver_id, {total_driver_earning: parseFloat(userResult.total_driver_earning) + parseFloat(rideResult.driver_earning)}, function (err, result_ord, fields) {

                                            //For settlement table
                                            if (rideResult.payment_type != 'Cash') {
                                                var query = "SELECT * FROM tbl_driver_settlement_amount WHERE driver_id=" + rideResult.driver_id;
                                                con.query(query, function (err, settlementresult, fields) {
                                                    if (!err) {
                                                        var adjustAmount = 0;
                                                        var last_adjust_amount = 0;
                                                        if (settlementresult.length > 0) {
                                                            //Reverse with previous adjust amount for that driver
                                                            last_adjust_amount = Number(rideResult.owner_earning).toFixed(2);
                                                            adjustAmount = (Number(settlementresult[0].current_adjust_amount) + Number(rideResult.owner_earning) + Number(rideResult.driver_earning)).toFixed(2);
                                                            var params = {
                                                                driver_id: rideResult.driver_id,
                                                                current_adjust_amount: adjustAmount,
                                                                last_adjust_amount: last_adjust_amount,
                                                                last_ride_adjust_date_time: dateFormat('yyyy-mm-dd HH:MM:ss'),
                                                            };
                                                            //now update into the database
                                                            con.query("UPDATE tbl_driver_settlement_amount SET ? WHERE driver_id = " + rideResult.driver_id, params);
                                                        }
                                                    }
                                                });
                                                //Settlement table data update finish
                                            }

                                            Customer.get_customer_name(req.user_id, function (name) {
                                                if (rideResult.ride_type == 'Now') {
                                                    var mapping_params = {
                                                        user_id: req.user_id,
                                                        ride_id: req.ride_id,
                                                        order_datetime: dateFormat('yyyy-mm-dd HH:MM:ss'),
                                                        type: 'Taxi',
                                                    }
                                                    con.query('INSERT INTO tbl_ride_mapping SET ?', mapping_params, function (err, result, fields) {
                                                        common.prepare_notification({
                                                            sender_id: req.user_id,
                                                            name: name,
                                                            sender_type: 'Customer',
                                                            receiver_type: 'Driver',
                                                            receiver_id: rideResult.driver_id,
                                                            action_id: req.ride_id,
                                                            msg: t('push_msg_ride_confirmed'),
                                                            tag: 'RideConfirmed',
                                                            title: 'Ride Confirmed',
                                                            status: 'Confirmed',
                                                            add_notification: 1
                                                        })
                                                        callback(true, t('text_ride_confirmed'), '1');
                                                    });
                                                } else {
                                                    common.prepare_notification({
                                                        sender_id: req.user_id,
                                                        name: name,
                                                        sender_type: 'Customer',
                                                        receiver_type: 'Driver',
                                                        receiver_id: rideResult.driver_id,
                                                        action_id: req.ride_id,
                                                        msg: t('push_msg_ride_confirmed'),
                                                        tag: 'RideConfirmed',
                                                        title: 'Ride Confirmed',
                                                        status: 'Confirmed',
                                                        add_notification: 1
                                                    })
                                                    callback(true, t('text_ride_confirmed'), '1');
                                                }
                                            })
                                        });
                                    } else {
                                        callback(null, t('text_user_err'), '0');
                                    }
                                });
                            });

                        } else if (req.payment_type == 'Card' || req.payment_type == 'MobileBanking') {
                            Customer.get_driver_total_amount(rideResult.driver_id, function (driverResult) {
                                con.query("UPDATE tbl_ride SET ? WHERE id = " + req.ride_id, {
                                    payment_type: req.payment_type, /*'Card', transaction_id:req.transaction_id,*/
                                    status: 'Confirmed',
                                    payment_status: "Paid"/*, wallet: wallet_amount*/
                                }, function (err, result_ord, fields) {
                                    if (!err) {
                                        con.query("UPDATE tbl_user SET ? WHERE id = " + rideResult.driver_id, {total_driver_earning: parseFloat(driverResult.total_driver_earning) + parseFloat(rideResult.driver_earning)}, function (err, result_ord, fields) {

                                            //For settlement table
                                            if (rideResult.payment_type == 'Cash') {
                                                var query = "SELECT * FROM tbl_driver_settlement_amount WHERE driver_id=" + rideResult.driver_id;
                                                con.query(query, function (err, settlementresult, fields) {
                                                    if (!err) {
                                                        var adjustAmount = 0;
                                                        var last_adjust_amount = 0;
                                                        if (settlementresult.length > 0) {
                                                            //Reverse with previous adjust amount for that driver
                                                            last_adjust_amount = Number(rideResult.driver_earning).toFixed(2) * Number(-1);
                                                            adjustAmount = (Number(settlementresult[0].current_adjust_amount) - Number(rideResult.owner_earning) - Number(rideResult.driver_earning)).toFixed(2);
                                                            var params = {
                                                                driver_id: rideResult.driver_id,
                                                                current_adjust_amount: adjustAmount,
                                                                last_adjust_amount: last_adjust_amount,
                                                                last_ride_adjust_date_time: dateFormat('yyyy-mm-dd HH:MM:ss'),
                                                            };

                                                            //now update into the database
                                                            con.query("UPDATE tbl_driver_settlement_amount SET ? WHERE driver_id = " + rideResult.driver_id, params);
                                                        }
                                                    }
                                                });
                                                //Settlement table data update finish
                                            }

                                            Customer.get_customer_name(req.user_id, function (name) {
                                                if (rideResult.ride_type == 'Now') {
                                                    var mapping_params = {
                                                        user_id: req.user_id,
                                                        ride_id: req.ride_id,
                                                        order_datetime: dateFormat('yyyy-mm-dd HH:MM:ss'),
                                                        type: 'Taxi',
                                                    }
                                                    con.query('INSERT INTO tbl_ride_mapping SET ?', mapping_params, function (err, result, fields) {
                                                        common.prepare_notification({
                                                            sender_id: req.user_id,
                                                            name: name,
                                                            sender_type: 'Customer',
                                                            receiver_type: 'Driver',
                                                            receiver_id: rideResult.driver_id,
                                                            action_id: req.ride_id,
                                                            msg: t('push_msg_ride_confirmed'),
                                                            tag: 'RideConfirmed',
                                                            title: 'Ride Confirmed',
                                                            status: 'Confirmed',
                                                            add_notification: 1
                                                        })
                                                        callback(true, t('text_ride_confirmed'), '1');
                                                    });
                                                } else {
                                                    common.prepare_notification({
                                                        sender_id: req.user_id,
                                                        name: name,
                                                        sender_type: 'Customer',
                                                        receiver_type: 'Driver',
                                                        receiver_id: rideResult.driver_id,
                                                        action_id: req.ride_id,
                                                        msg: t('push_msg_ride_confirmed'),
                                                        tag: 'RideConfirmed',
                                                        title: 'Ride Confirmed',
                                                        status: 'Confirmed',
                                                        add_notification: 1
                                                    })
                                                    callback(true, t('text_ride_confirmed'), '1');
                                                }
                                            })
                                        });
                                    } else {
                                        callback(null, t('text_user_err'), '0');
                                    }
                                });
                            });
                        } else {
                            callback(null, t('text_user_err'), '0');
                        }
                    }
                } else {
                    callback(null, t('text_ride_detail_notfound'), '2');
                }
            } else {
                callback(null, t('text_user_err'), '0');
            }
        });
    },

    /* get_customer_name_image */
    get_driver_total_amount: function (id, callback) {
        con.query("SELECT total_driver_earning FROM tbl_user WHERE id = '" + id + "'", function (err, result) {
            if (!err && result.length > 0) {
                callback(result[0])
            } else {
                callback(undefined)
            }
        })
    },

    /* get_customer_name_image */
    get_customer_name_image: function (id, callback) {
        con.query("SELECT wallet,total_driver_earning,CONCAT('" + globals.CUSTOMER_IMAGE + "',profile_image) as profile_image,name FROM tbl_user WHERE id = '" + id + "'", function (err, result) {
            if (!err && result.length > 0) {
                callback(result[0])
            } else {
                callback(undefined)
            }
        })
    },

    // get promocode type list
    get_promocode_type_list: function (req, callback) {
        var lang = req.headers['accept-language'];
        var query = "";
        if (lang == 'English') {
            query = "SELECT id, name as title FROM tbl_promocode_type where name != 'Common' AND status = 'Active'";
        } else {
            query = "SELECT id, name_bn as title FROM tbl_promocode_type where name != 'Common' AND status = 'Active'";
        }
        con.query(query, function (err, result, fields) {
            if (!err) {
                if (result.length > 0) {
                    callback(result, t('promocode_typelist_found'), 1);
                } else {
                    callback(null, t('promocode_typelist_notfound'), 1);
                }
            } else {
                callback(null, t('text_user_err'), 0);
            }
        });
    },


    // add_ride
    add_ride: function (req, callback) {
        con.query('INSERT INTO tbl_ride SET ?', req, function (err, result, fields) {
            if (!err) {
                callback(result.insertId, t('ride_added_successfully'), 1);
            } else {
                callback(null, t('ride_fails_to_added'), 0);
            }
        });
    },

    //add request in table
    add_ride_request(data) {
        con.query('INSERT INTO tbl_ride_queue SET ?', data, function (err, result) {
        }); //end insert query
    },

    // Add Device Info
    add_device_info: async function (req, user_id, callback) {
        let token;

        try {
            token = await randomHash.sha256("base64urlsafe");

            if (typeof token !== 'string' || token.length === 0) {
                throw new Error('Invalid generated session token');
            }
        } catch (error) {
            console.error('Customer session token generation failed');
            return callback(null);
        }

        con.query(
            'DELETE FROM tbl_user_device WHERE user_id = ?',
            [user_id],
            function (err) {
                if (err) {
                    console.error('Customer device deletion failed:', err.code);
                    return callback(null);
                }

                var params = {
                    user_id: user_id,
                    user_type: 'Customer',
                    token: token,
                    device_type: (req.device_type) ? req.device_type : '',
                    device_token: (req.device_token) ? req.device_token : '',
                    os_version: (req.os_version) ? req.os_version : '',
                    device_name: (req.device_name) ? req.device_name : '',
                    api_version: "v1"
                };

                if (req.ip != undefined && req.ip != '') {
                    params.ip = req.ip;
                }

                if (req.uuid != undefined && req.uuid != '') {
                    params.uuid = req.uuid;
                }

                con.query(
                    'INSERT INTO tbl_user_device SET ?',
                    params,
                    function (err) {
                        if (err) {
                            console.error(
                                'Customer device insertion failed:',
                                err.code
                            );
                            return callback(null);
                        }

                        callback(token);
                    }
                );
            }
        );
    },

    // add support_us
    add_support_us: function (req, callback) {
        var params = {
            user_id: req.user_id,
            name: req.name,
            country_code: req.country_code,
            phone: parseInt(req.phone),
            email: req.email,
            message: req.comment,
            insertdate : dateFormat('yyyy-mm-dd HH:MM:ss')
        };
        con.query('INSERT INTO tbl_contactus SET ?', params, function (err, result, fields) {
            if (!err) {
                callback(result, t('contact_us_added'), 1);
            } else {
                callback(null, t('contact_us_added_fails'), 0);
            }
        });
    },

    // add feedback
    add_feedback: function (req, callback) {
        var params = {
            user_id: req.user_id,
            name: req.name,
            country_code: req.country_code,
            phone: parseInt(req.phone),
            email: req.email,
            message: req.comment,
            insertdate : dateFormat('yyyy-mm-dd HH:MM:ss')
        };
        con.query('INSERT INTO tbl_feedback SET ?', params, function (err, result, fields) {
            if (!err) {
                callback(result, t('feedback_added'), 1);
            } else {
                callback(null, t('feedback_added_fails'), 0);
            }
        });
    },

    // add_address_details
    add_address_details: function (req, callback) {
        var params = {
            user_id: req.user_id,
            house_number: req.house_number,
            road_number: req.road_number,
            location: req.location,
            latitude: req.latitude,
            longitude: req.longitude,
            city: req.city,
            country: req.country,
            postal_code: req.postal_code,
            address_type: req.address_type,
        };
        con.query('INSERT INTO tbl_customer_address SET ?', params, function (err, result, fields) {
            if (!err) {
                callback(result, t('add_address_success'), 1);
            } else {
                callback(null, t('failed_to_add_address'), 0);
            }
        });
    },

    add_card_details: function (req, callback) {
        var card_number = (req.card_number).replace(/ /g, '');
        var params = {
            user_id: req.user_id,
            user_type: "Customer",
            cardholder_name: req.cardholder_name,
            mask_number: (card_number).replace(/\d(?=\d{4})/g, "*").trim(),
            expiry_date: req.expiry_month + "/" + req.expiry_year,
        };
        con.query('INSERT INTO tbl_cardinfo SET ?', params, function (err, result, fields) {
            if (!err && result.insertId > 0) {
                callback(result.insertId, t('add_card_success'), 1);
            } else {
                callback(null, t('failed_to_add_card'), 0);
            }
        });
    },

    //add rate data
    add_rate: function (req, callback) {
        var params = {
            customer_id: req.user_id,
            driver_id: req.driver_id,
            ride_id: req.ride_id,
            rate_to: "Driver",
            rate: req.rate,
        };
        if (req.review != undefined) {
            params['review'] = req.review
        }
        con.query('INSERT INTO tbl_rate_review SET ?', params, function (err, result, fields) {
            if (!err) {
                con.query('SELECT  CAST(AVG(rate) as decimal(18,2)) as rate from tbl_rate_review where driver_id = "' + req.driver_id + '" AND rate_to = "Driver"', function (err, rate, fields) {
                    con.query("UPDATE tbl_user SET ? WHERE id = '" + req.driver_id + "' ", {rating: rate[0].rate}, function (err, result, fields) {
                        if (!err) {
                            //1. Now check for referrad by some one
                            con.query('SELECT user_id FROM tbl_referral_use WHERE user_id = ' + req.user_id + '', function (err, customerExist, fields) {
                                if (!err) {
                                    //customerExist.length > 0
                                    if (customerExist.length > 0 && customerExist[0].user_id == req.user_id) {
                                        //2. Now select ride amount from tbl_ride
                                        var rideAmountQuery = 'SELECT amount FROM tbl_ride WHERE id = ' + req.ride_id + '';
                                        con.query(rideAmountQuery, function (err, ride_result, fields) {
                                            if (!err) {
                                                //3. Now Update referral amount and
                                                var query = "UPDATE tbl_referral_use SET current_ride_amount = current_ride_amount + " + ride_result[0].amount + " , current_no_of_ride = current_no_of_ride + 1 WHERE user_id = '" + req.user_id + "'";
                                                con.query(query, function (err, result_data, fields) {
                                                    //callback(result, t('rate_added_success'), '1');
                                                });
                                            }
                                        });
                                    }
                                }
                            });
                            callback(result, t('rate_added_success'), '1');
                        } else {
                            callback(result, t('rate_insert_err'), '0');
                        }
                    });
                });
            } else {
                callback(null, t('rate_insert_err'), '0');
            }
        });
    },

    /* Add amount into wallet*/
    add_amount: function (req, callback) {
        var params = {
            customer_id: req.user_id,
            amount: req.amount,
            transaction_id: req.transaction_id,
            type: 'Credited',
            description: 'Add amount in wallet',
            currentdate: dateFormat('yyyy-mm-dd')
        }
        con.query("INSERT INTO tbl_wallet SET ?", params, function (err, result, fields) {
            if (!err) {
                con.query("UPDATE tbl_user SET wallet = wallet + " + req.amount + " WHERE id = '" + req.user_id + "' ", function (err, result, fields) {
                    if (!err) {
                        callback(result, t('amount_added_success'), '1');
                    } else {
                        callback(result, t('amount_insert_err'), '0');
                    }
                });
            } else {
                callback(null, t('amount_insert_err'), '0');
            }
        });
    },

    // add_promocode_document
    add_promocode_document: function (req, callback) {
        var doc_params = {
            user_id: req.user_id,
            /*name : req.promocode,*/
            document: (req.document).trim(),
            promocodetype: (req.promocode_type).trim(),
            status: 'Pending',
            insertdate: dateFormat('yyyy-mm-dd HH:MM:ss')
        }
        var QueryRandomNumber = "CALL GenerateUniqueValue ('tbl_promocode', 'promocode')";
        con.query(QueryRandomNumber, doc_params, function (err, randomResult, fields) {
            if (randomResult[0][0].uniqueValue != '') {
                doc_params['name'] = randomResult[0][0].uniqueValue;
                //console.log('doc_params >> ', doc_params);
                var isExistPromocodeRequest = "SELECT id FROM tbl_promocode_request where user_id='" + req.user_id + "' AND status = 'Pending'";
                //console.log('query >> ', isExistPromocodeRequest);
                con.query(isExistPromocodeRequest, doc_params, function (err, isExistResult, fields) {
                    if (isExistResult.length <= 0) {
                        con.query('INSERT INTO tbl_promocode_request SET ?', doc_params, function (err, result, fields) {
                            if (!err && result.insertId > 0) {
                                callback(result.insertId, t('add_promocode_document_success'), 1);
                            } else {
                                callback(null, t('failed_to_add_promocode_document'), 0);
                            }
                        });
                    } else {
                        callback(null, t('already_exists'), 0);
                    }
                });
            } else {
                callback(null, t('code_generate_fail'), 0);
            }
        });

        /*
        //console.log('doc_params >> ', doc_params);
        var query = "SELECT * FROM tbl_promocode WHERE promocode = '" + req.promocode + "' AND promocodetype = '"+doc_params.promocodetype+"'  ORDER BY id DESC ";
        //console.log(query);
        con.query("SELECT * FROM tbl_promocode WHERE promocode = '" + req.promocode + "' AND promocodetype = '"+doc_params.promocodetype+"'  ORDER BY id DESC ", function(err, typeResult) {
            if (!err) {
                if (typeResult.length > 0) {
                    var end_date = moment(typeResult[0].end_date).format('YYYY-MM-DD');
                    var start_date = moment(typeResult[0].start_date).format('YYYY-MM-DD');
                    var currentdate = dateFormat('yyyy-mm-dd');
                    if (end_date >= currentdate) {
                        con.query("SELECT * FROM tbl_promocode_request WHERE name = '" + req.promocode + "' AND promocodetype = '"+doc_params.promocodetype+"' AND user_id='"+req.user_id+"' AND status != 'Deleted' ORDER BY id DESC ", function(err, promocodeResult) {
                            if (!err) {
                                if (promocodeResult.length > 0) {
                                    con.query("SELECT count(id) as total_uses FROM tbl_promocode_request WHERE name = '" + req.promocode + "' AND promocodetype = '"+doc_params.promocodetype+"' AND status != 'Declined' AND user_id='"+req.user_id+"' ", function(err, total_result) {
                                        var total_count = total_result[0].total_uses;
                                        var per_user_count = typeResult[0].per_user_count;
                                        if (total_count >= per_user_count) {
                                            callback(null, t('ride_usedpromocode'), 0);
                                        }
                                        else {
                                            var requestResult = promocodeResult[0];
                                            if (requestResult.status == 'Pending') {
                                                callback(null, t('promocode_not_verified'), 0);
                                            }
                                            else if (requestResult.status == 'Verified') {
                                                callback(null, t('already_exists'), 0);
                                            }
                                            else if (requestResult.status == 'Declined') {
                                                // con.query("SELECT * FROM tbl_promocode_request WHERE name = '" + req.promocode + "' AND promocodetype = '"+doc_params.promocodetype+"' AND status IN ('Pending', 'Verified')", function (err, result, fields) {
                                                    // if (result.length > 0) {

                                                    // }
                                                    // else {
                                                        con.query('INSERT INTO tbl_promocode_request SET ?', doc_params, function (err, result, fields) {
                                                            if (!err && result.insertId > 0) {
                                                                callback(result.insertId, t('add_promocode_document_success'), 1);
                                                            }
                                                            else {
                                                                callback(null, t('failed_to_add_promocode_document'), 0);
                                                            }
                                                        });
                                                    // }
                                                // });
                                            }
                                            else {
                                                next();
                                            }
                                        }
                                    });
                                }
                                else {
                                    con.query("SELECT count(id) as total_uses FROM tbl_promocode_request WHERE name = '" + req.promocode + "' AND promocodetype = '"+doc_params.promocodetype+"' AND user_id='"+req.user_id+"' AND status != 'Declined' ", function(err, total_result) {
                                        var total_count = total_result[0].total_uses;
                                        var per_user_count = typeResult[0].per_user_count;
                                        if (total_count >= per_user_count) {
                                            callback(null, t('ride_usedpromocode'), 0);
                                        }
                                        else {
                                            con.query('INSERT INTO tbl_promocode_request SET ?', doc_params, function (err, result, fields) {
                                                if (!err && result.insertId > 0) {
                                                    callback(result.insertId, t('add_promocode_document_success'), 1);
                                                }
                                                else {
                                                    callback(null, t('failed_to_add_promocode_document'), 0);
                                                }
                                            });
                                        }
                                    });
                                }
                            }
                        });
                    }
                    else {
                        callback(null, t('ride_promocodeexpired'), '0');
                    }
                }
                else {
                    callback(null, t('text_selected_promocode_type_wrong'), 0);
                }
            }
            else {
                callback(null, t('text_user_err'), 0);
            }
        });*/
    },

    /* add sos request */
    add_sosrequest: function (req, callback) {
        var params = {
            user_id: req.user_id,
            ride_id: req.ride_id,
            user_latitude: req.latitude,
            user_longitude: req.longitude,
            request_by: req.request_by,
        }
        con.query("SELECT * FROM tbl_user where id =" + req.user_id, function (err, user_result, fields) {
            if (!err) {
                if (user_result.length > 0) {
                    var userinfo = user_result[0];
                    var sos_params = {
                        country_code: userinfo.emergency_country_code,
                        phone: parseInt(userinfo.emergency_phone),
                    };
                    if (userinfo.user_type == 'Customer') {
                        con.query("SELECT r.*,u.name as username,u.latitude as userlatitude,u.longitude as userlongitude, u.id as userid FROM tbl_ride as r join tbl_user as u on r.driver_id = u.id where r.id =" + req.ride_id, function (err, ride_result, fields) {
                            sos_params['message'] = "Hello, Im in danger! driver name is " + ride_result[0].username + " and latitutde-longitude is https://www.digitalrideglobal.com/show-maps/" + ride_result[0].userlatitude + "/" + ride_result[0].userlongitude;
                            con.query("INSERT INTO tbl_sos_request SET ?", params, function (err, result, fields) {
                                if (!err) {
                                    common.send_sms(sos_params, function (sms_status) {
                                        if (sms_status == true) {
                                            callback(null, "This sms sent successfully", '1');
                                        } else {
                                            callback(null, "Sorry! The sms could not be sent", '0');
                                        }
                                    });
                                } else {
                                    callback(null, t('text_user_err'), '0');
                                }
                            });
                        });
                    } else {
                        con.query("SELECT r.*,u.name as username,u.latitude as userlatitude,u.longitude as userlongitude, u.id as userid FROM tbl_ride as r join tbl_user as u on r.driver_id = u.id  where r.id =" + req.ride_id, function (err, ride_result, fields) {
                            sos_params['message'] = "Hello, Im in danger! customer name is " + ride_result[0].username + " and latitutde-longitude is https://www.digitalrideglobal.com/show-maps/" + ride_result[0].userlatitude + "/" + ride_result[0].userlongitude;
                            con.query("INSERT INTO tbl_sos_request SET ?", params, function (err, result, fields) {
                                if (!err) {
                                    common.send_sms(sos_params, function (sms_status) {
                                        if (sms_status == true) {
                                            callback(null, "This sms sent successfully", '1');
                                        } else {
                                            callback(null, "Sorry! The sms could not be sent", '0');
                                        }
                                    });
                                } else {
                                    callback(null, t('text_user_err'), '0');
                                }
                            });
                        });
                    }
                } else {
                    callback(null, t('text_user_not_found'), 2);
                }
            } else {
                callback(null, t('text_user_err'), 0);
            }
        });
        return false;

    },


    /* get_wallet_listing*/
    get_wallet_listing: function (req, id, callback) {
        var wallet_query = "SELECT wallet FROM tbl_user WHERE user_type='Customer' AND (id= '" + req.user_id + "' OR id= '" + id + "') ";
        //console.log(wallet_query);
        con.query(wallet_query, function (err, user_result, fields) {
            if (!err && user_result.length > 0) {
                var wallet_amount = user_result[0].wallet;
            }
            var sql_search = "";
            if (req.from_date != undefined && req.to_date != undefined)
                sql_search += "AND currentdate between '" + req.from_date + "' and '" + req.to_date + "'";
            var queryWalletHistory = "SELECT * FROM tbl_wallet WHERE (customer_id= '" + req.user_id + "' OR customer_id= '" + id + "') " + sql_search + " ORDER BY id DESC LIMIT " + ((req.page - 1) * globals.per_page) + "," + globals.per_page + " ";
            //console.log(queryWalletHistory);
            con.query(queryWalletHistory, function (err, result, fields) {
                if (!err) {
                    callback(result, wallet_amount, t('wallet_found'), 1);
                }
            });

        });
    },

    // get verified promocode list
    get_verified_promocode_list: function (id, req, callback) {
        var promoRequestListquery = "SELECT pr.id, pr.user_id, pr.name, pr.status, pr.insertdate, tpt.name AS title" +
            " FROM tbl_promocode_request AS pr" +
            " LEFT JOIN tbl_promocode_type AS tpt ON pr.`promocodetype` = tpt.id" +
            " WHERE pr.user_id = " + id + " AND pr.status !='Deleted' ORDER BY pr.id DESC";
        //console.log(promoRequestListquery);
        con.query(promoRequestListquery, function (err, result) {
            if (!err) {
                if (result.length > 0) {
                    callback(result, "Promocode document list found!", 1);
                } else {
                    callback(null, "Promocode document list not found!", '2');
                }
            } else {
                callback(null, t('text_user_err'), '0');
            }
        });
        /*con.query("SELECT pr.*,CONCAT('" + globals.PROMOCODE_DOCUMENT_IMAGE + "',document) as document FROM tbl_promocode_request as pr WHERE pr.user_id = '"+id+"' AND pr.status !='Deleted' ORDER BY pr.id desc", function(err, verified_result) {
            if (!err) {
                if (verified_result.length > 0) {
                    var verified_list = [];

                    var row = 0;
                    asyncLoop(verified_result, function (type, next)
                    {
                        //Get sub category list
                        const lang = localizify.detectLocale(req.headers['accept-language']) || "en";
                        var query = "";
                        if (lang == 'en') {
                            query = "SELECT id,name as title FROM tbl_promocode_type where id = '"+type.promocodetype+"'";
                        }
                        else if (lang == 'bn') {
                            query = "SELECT id,name_bn as title FROM tbl_promocode_type where id = '"+type.promocodetype+"'";
                        }
                        con.query(query, function (err, lang_result, fields) {
                            type['title'] = lang_result[0].title;
                            verified_list[row] = type;
                            row++;
                            next();

                        });
                    }, function ()
                    {
                        callback(verified_list, "Promocode document list found!", 1);
                    });
                }
                else {
                    callback(null, "Promocode document list not found!", '2');
                }
            }
            else {
                callback(null, t('text_user_err'), '0');
            }
        })*/
    },

    // Edit profile
    edit_profile: function (req, callback) {
        var params = {
            name: req.name,
            email: req.email,
            country_code: req.country_code,
            phone: parseInt(req.phone),
            emergency_country_code: req.emergency_country_code,
            emergency_phone: parseInt(req.emergency_phone),
        };
        if (req.profile_image != undefined && req.profile_image != '') {
            params.profile_image = req.profile_image;
        }
        con.query("UPDATE tbl_user SET ? WHERE id = '" + req.user_id + "' ", params, function (err, result, fields) {
            if (!err) {
                Customer.details(req.user_id, function (response, msg, code) {
                    callback(response, t('text_customer_edit_success'), 1);
                });
            } else {
                callback(null, t('text_customer_edit_profile_fail'), 0);
            }
        });
    },

    // Forgot Password
    forgot_password: function (req, callback) {
        con.query("SELECT * FROM tbl_user WHERE email = '" + req.email + "' ", function (err, result, fields) {
            if (!err) {
                if (result[0] != undefined) {
                    if (result[0].status == 'Active') {
                        var params = {
                            // changepwdate: datetime.create().epoch()
                            changepwdate: dateFormat('yyyy-mm-dd HH:MM:ss')
                        };
                        var d = new Date(params.changepwdate);
                        con.query("UPDATE tbl_user SET ? WHERE id = '" + result[0].id + "' ", params, function (err, result, fields) {
                        });
                        callback(result, t('text_customer_forgotpassword_success'), 1);
                    } else {
                        callback(null, t('text_customer_login_inactive'), 3);
                    }

                } else {
                    callback(null, t('text_customer_forgotpassword_fail'), 0);
                }
            } else {
                callback(null, t('text_user_err'), 0);
            }
        });
    },

    // Change Password
    change_password: function (req, callback) {
        con.query("SELECT * FROM tbl_user WHERE id = '" + req.user_id + "' ", function (err, result, fields) {
            if (!err) {
                if (result[0] != undefined) {
                    var dec_password = cryptoLib.decrypt(result[0].password, shaKey, globals.iv);
                    if (dec_password == req.old_password) {
                        var user = {
                            password: cryptoLib.encrypt(req.new_password, shaKey, globals.iv),
                        };
                        con.query("UPDATE tbl_user SET ? WHERE id = '" + req.user_id + "'", user);
                        callback(true, t('text_customer_changepassword_success'), 1);
                    } else {
                        callback(null, t('text_customer_old_password_notmatch'), 0);
                    }
                } else {
                    callback(null, t('text_customer_old_password_notmatch'), 0);
                }
            } else {
                callback(null, t('text_user_err'), 0);
            }
        });
    },

    //api user list
    // Local developer diagnostic user list.
    api_user_list: function (callback) {
        const sql = `
            SELECT
                us.id,
                us.name,
                us.email,
                us.user_type,
                us.country_code,
                us.phone,
                us.city_id,
                us.status,
                us.login,
                us.is_verified,
                us.last_login,
                us.insertdate,
                EXISTS (
                    SELECT 1
                    FROM tbl_user_device ud
                    WHERE ud.user_id = us.id
                      AND ud.user_type = us.user_type
                      AND ud.token IS NOT NULL
                      AND ud.token <> ''
                ) AS has_session
            FROM tbl_user us
            WHERE us.email LIKE ?
            ORDER BY us.id DESC
            LIMIT 10
        `;

        con.query(
            sql,
            ['recovery.%@example.invalid'],
            function (err, result) {
                if (err) {
                    console.error(
                        'Developer user list query failed:',
                        err.code
                    );

                    return callback(err, null);
                }

                return callback(null, result);
            }
        );
    },

    //update status
    update_free_status: function (driver_id, status, callback) {
        con.query('UPDATE tbl_user SET ?  WHERE id= ?', [{
            is_free: status
        }, driver_id], (err, result) => {
            callback(true);
        });
    },
    // update cistomer
    update_customer: function (user_id, params) {
        // console.log(user_id);
        con.query("UPDATE tbl_user SET ? WHERE user_type = 'Customer' AND id = " + user_id, params);
    },

    // update user device
    update_user_device: function (user_id, params) {
        con.query("UPDATE tbl_user_device SET ? WHERE user_type = 'Customer' AND  user_id = " + user_id, params);
    },

    /* update user location */
    update_location: function (req, callback) {
        var params = {};
        if (req.location != undefined && req.location != '') {
            params.location = req.location;
        }
        if (req.latitude != undefined && req.latitude != '') {
            params.latitude = req.latitude;
        }
        if (req.longitude != undefined && req.longitude != '') {
            params.longitude = req.longitude;
        }
        // No field to update: return the same code/message as a failed update
        // instead of running UPDATE ... SET (empty), which is an SQL error (KI-DEF-025).
        if (Object.keys(params).length === 0) {
            callback(null, t('customer_location_updated_fails'), 0);
            return;
        }
        con.query("UPDATE tbl_user SET ? WHERE id = '" + req.user_id + "' ", params, function (err, result_2, fields) {
            if (!err) {
                callback(params, t('customer_location_updated'), 1);
            } else {
                callback(null, t('customer_location_updated_fails'), 0);
            }
        });
    },

    // update device
    update_device: function (req, callback) {
        var params = {
            device_type: req.device_type,
            device_token: req.device_token,
        }
        if (req.device_name != undefined) {
            params['device_name'] = req.device_name
        }
        if (req.uuid != undefined) {
            params['uuid'] = req.uuid
        }
        if (req.os_version != undefined) {
            params['os_version'] = req.os_version
        }
        if (req.model_name != undefined) {
            params['model_name'] = req.model_name
        }
        if (req.ip != undefined) {
            params['ip'] = req.ip
        }
        if (req.api_version != undefined) {
            params['api_version'] = req.api_version
        }
        // Wait for the update and report its result, instead of answering success
        // before the write runs (KI-DEF-024). Parameterised (KI-SEC class).
        // Only the authenticated customer's own Customer device row is updated, so a
        // driver session cannot change its push token through this endpoint
        // (REC-REV-006). affectedRows counts matched rows (the mysql driver sets
        // CLIENT_FOUND_ROWS by default): 0 means no such row. An identical update still
        // matches 1 row and succeeds; changedRows would be 0, so it is not used.
        con.query("UPDATE tbl_user_device SET ? WHERE user_type = 'Customer' AND user_id = ?", [params, req.user_id], function (err, result, fields) {
            if (err || !result || result.affectedRows === 0) {
                callback(null, t('text_user_err'), 0);
            } else {
                callback(true, t('device_updated_success'), 1);
            }
        });
    },

    // Delete address
    delete_address: function (req, callback) {
        con.query("UPDATE tbl_customer_address SET ? WHERE id = '" + req.address_id + "' ", {status: 'Deleted'}, function (err, result, fields) {
            if (!err) {
                Customer.get_address_list(req.user_id, function (response, msg, code) {
                    callback(response, t('text_customer_delete_address_success'), 1);
                });
            } else {
                callback(null, t('text_customer_delete_address_fails'), 0);
            }
        });
    },

    /* Notification list */
    notification_list: function (req, callback) {
        con.query("UPDATE tbl_notification SET is_read = 'Read' WHERE receiver_id = '" + req.user_id + "' AND receiver_type = 'Customer'")
        con.query("SELECT n.*,CONCAT('" + globals.DRIVER_IMAGE + "',u.profile_image) as driver_image FROM tbl_notification as n JOIN tbl_user as u ON n.sender_id = u.id WHERE n.receiver_id = '" + req.user_id + "' AND receiver_type = 'Customer' ORDER BY n.insertdate DESC LIMIT " + ((req.page - 1) * globals.per_page) + "," + globals.per_page + " ", function (err, result, fields) {
            if (!err) {
                if (result[0] != undefined) {
                    //console.log('Datas: ', result);
                    var unread_messages = '';
                    callback(result, t('text_notification_list'), '1');
                    /*customer.count_unread_messages(result[0].receiver_id, function (count_data) {
                        callback(result, count_data, t('text_notification_list'), '1');
                    });*/
                } else {
                    callback(null, {unread_messages: '0'}, t('text_empty_notification_list'), '2');
                }
            } else {
                // console.log(err)
                callback(null, t('text_user_err'), '0');
            }
        });
    },

    /* count unread messages */
    count_unread_messages: function (receiver_id, callback) {
        con.query("SELECT COUNT(id) as total_unread_messages FROM tbl_notification where is_read = 'Unread' AND receiver_id = '" + receiver_id + "'", function (err, result, field) {
            if (!err) {
                if (result.length > 0) {
                    callback(result[0].total_unread_messages)
                } else {
                    callback(undefined)
                }
            } else {
                // console.log(err)
                callback(undefined)
            }
        })
    },

    /* send message */
    send_message: function (req, callback) {
        var params = {
            'ride_id': req.ride_id,
            'sender_id': req.user_id,
            'sender_type': req.sender_type,
            'receiver_id': req.receiver_id,
            'receiver_type': req.receiver_type,
            'message': req.message,
        }
        if (req.imgUrl != undefined && req.imgUrl != '') {
            params.imgUrl = req.imgUrl;
        }
        con.query("INSERT INTO tbl_chat SET ?", params, function (err, result, fields) {
            if (!err) {
                if (result.insertId > 0) {
                    Customer.get_sender_name(params, function (name) {

                        //prepare and send push notification to driver
                        common.prepare_notification({
                            sender_id: params.sender_id,
                            receiver_id: params.receiver_id,
                            action_id: params.ride_id,
                            msg: params.message,
                            tag: 'NewMessage',
                            title: 'New Message',
                            sender_type: params.sender_type,
                            receiver_type: params.receiver_type,
                            title: 'NewMessage',
                            status: 'NewMessage',
                            field: name
                        })
                        callback(null, t('text_message_send'), '1');
                    });
                } else {
                    //console.log(err)
                    callback(null, t('text_user_err'), '0');
                }
            } else {
                //console.log(err)
                callback(null, t('text_user_err'), '0');
            }
        });
    },

    /* get sender name */
    get_sender_name: function (params, callback) {
        con.query('Select name FROM tbl_user WHERE id="' + params.sender_id + '"', function (err, result, fields) {
            if (!err && result.length > 0) {
                callback(result[0].name)
            } else {
                callback(undefined)
            }
        })
    },

    /*chat_history */
    chat_history: function (req, callback) {
        con.query("SELECT *,CONVERT(message USING utf8) as message FROM tbl_chat where ride_id = '" + req.ride_id + "'", function (err, result, field) {
            if (!err) {
                if (result.length > 0) {
                    callback(result, t('text_recent_chat_found'), '1');
                } else {
                    callback(null, t('text_recent_chat_not_found'), '2')
                }
            } else {
                // console.log(err)
                callback(null, t('text_user_err'), '0')
            }
        })
    },

    // Logout
    // user_id is req.user_id, set by common.validate_token from the session token.
    // Clearing the session/push tokens and marking the customer Offline run in one
    // transaction on one pooled connection: success is returned only after both
    // writes commit, and any failure rolls both back, so the token is never left
    // valid behind a success response and no partial state is kept (KI-DEF-027,
    // REC-REV-005). Both writes are limited to user_type 'Customer', so a driver
    // session cannot log out through this endpoint.
    logout: function (user_id, callback) {
        const fail = function () {
            callback(null, t('text_user_err'), 0);
        };
        if (!Number.isInteger(Number(user_id)) || Number(user_id) <= 0) {
            return fail();
        }
        con.getConnection(function (err, connection) {
            if (err) {
                return fail();
            }
            const rollback = function () {
                connection.rollback(function () {
                    connection.release();
                    fail();
                });
            };
            connection.beginTransaction(function (err) {
                if (err) {
                    connection.release();
                    return fail();
                }
                // affectedRows counts matched rows (the mysql driver sets CLIENT_FOUND_ROWS
                // by default), so 0 means there is no such Customer row.
                connection.query(
                    "UPDATE tbl_user_device SET ? WHERE user_type = 'Customer' AND user_id = ?",
                    [{ token: '', device_token: '' }, user_id],
                    function (err, result) {
                        if (err || !result || result.affectedRows === 0) {
                            return rollback();
                        }
                        connection.query(
                            "UPDATE tbl_user SET ? WHERE user_type = 'Customer' AND id = ?",
                            [{ login: 'Offline' }, user_id],
                            function (err, result) {
                                if (err || !result || result.affectedRows === 0) {
                                    return rollback();
                                }
                                connection.commit(function (err) {
                                    if (err) {
                                        return rollback();
                                    }
                                    connection.release();
                                    callback(true, t('customer_logout'), 1);
                                });
                            }
                        );
                    }
                );
            });
        });
    },

    /*
    @user_type, Whether Driver, Customer, Android and Ios
    For app Notification Lists
    */
    app_notifications: async function (req, callback) {
        let notResult = '';
        let parseNotResult;
        /*
        //Try to get data from Redis cache
        //android_customer,android_driver,ios_customer,ios_driver => deveice type
        //notification,advert =>notification type
        */
        switch (req.user_type) {
            //android_customer,android_driver,ios_customer,ios_driver
            case 'android_customer':
                switch (req.notification_type) {
                    case 'notification':
                        notResult = await Client.get('android_customer_notification');
                        parseNotResult = JSON.parse(notResult);
                        callback(parseNotResult, t('notifications_list_found'), 1);
                        break;
                    case 'advert':
                        notResult = await Client.get('android_customer_advert');
                        parseNotResult = JSON.parse(notResult);
                        callback(parseNotResult, t('notifications_list_found'), 1);
                        break;
                    default:
                        break;
                }
                break;
            case 'ios_customer':
                switch (req.notification_type) {
                    case 'notification':
                        notResult = await Client.get('ios_customer_notification');
                        parseNotResult = JSON.parse(notResult);
                        callback(parseNotResult, t('notifications_list_found'), 1);
                        break;
                    case 'advert':
                        notResult = await Client.get('ios_customer_advert');
                        parseNotResult = JSON.parse(notResult);
                        callback(parseNotResult, t('notifications_list_found'), 1);
                        break;
                    default:
                        break;
                }
                break;
            default:
                notResult='';
                break;
        }//if not get response from redis cache
        if(notResult ===''){
            var query = "SELECT title, content, image_url, insert_date FROM tbl_app_notifications WHERE FIND_IN_SET('" + req.user_type + "', user_type) AND status = 'active' AND type = '" + req.notification_type + "' ORDER BY id DESC LIMIT " + ((req.page - 1) * globals.per_page) + "," + globals.per_page + "";
            //console.log(query);
            con.query(query, function (err, result, fields) {
                if (!err) {
                    if (result.length > 0) {
                        callback(result, t('notifications_list_found'), 1);
                        //callback(result);
                    } else {
                        callback(null, t('notifications_list_notfound'), 2);
                    }
                } else {
                    callback(null, t('notifications_list_notfound'), 2);
                }
            });
        }
    },

    /* get get_fare_with_time by vehicle id, City and current Time */
    get_fare_with_time: function (city_of_find, vehicle_id, is_intercity, callback) {
        var query_fare_with_time = "SELECT * FROM `tbl_fare_with_time` WHERE" +
            " city_name = '" + city_of_find.trim() + "'" +
            " AND STATUS = 'Active'" +
            " AND vehicle_id = " + vehicle_id + "" +
            " AND intercity_fare = '" + is_intercity + "'" +
            //vehicleQuery+
            " AND '" + dateFormat('HH:MM:ss') + "' between start_time and end_time";
        //console.log(query_fare_with_time);
        con.query(query_fare_with_time, function (err, result, fields) {
            if (!err && result.length > 0) {
                //return result[0];
                callback(result, t('text_estimation_found'), 1)
            } else {
                //return null;
                callback({}, t('text_estimation_not_found'), 2)
            }
        });
    },

    /* get get_fare_with_time by vehicle id, City */
    get_fare_with_city: function (city_of_find, vehicle_id, callback) {
        var query_fare_with_city = "SELECT * FROM `tbl_city_wise_fare` WHERE" +
            " city_name = '" + city_of_find.trim() + "'" +
            " AND STATUS = 'Active'" +
            " AND vehicle_id = " + vehicle_id + "";
        con.query(query_fare_with_city, function (err, result, fields) {
            if (!err && result.length > 0) {
                //return result[0];
                callback(result, t('text_estimation_found'), 1)
            } else {
                //return null;
                callback({}, t('text_estimation_not_found'), 2)
            }
        });
    },

    /* Estimated fare to search result */
    vehicle_details_with_fare_by_city: function (req, callback) {
        var intercity_rule = '';
        var intercity = 0;
        var rate_per_kilometer = '';
        var driverVehicleForDirectBooking = 0;

        //Finding Dhaka City
        let pickUpCity = 0;
        let dropOffCity = 0;
        let pick_up_bd_check = 0;
        let dropoff_up_bd_check = 0;
        let pickUpWithinIntercity = 0;
        let dropOffWithinIntercity = 0;
        /*Synchrously Check pick up in Dhaka City*/

        pickUpWithinIntercity = common.intercity_check_for_car(req.pickup_longitude, req.pickup_latitude);
        if(pickUpWithinIntercity === 0){
            pickUpCity = common.check_dhaka_city_corporation(req.pickup_longitude, req.pickup_latitude);
            if (pickUpCity === 0) { /*Synchrously Check is within bangladesh*/
                pickUpWithinIntercity = 1;
                pick_up_bd_check = common.check_bangladesh_map(req.pickup_longitude, req.pickup_latitude);
                if (pick_up_bd_check === 0) {
                    return callback(null, t('service_is_not_available_pick_up', 3));
                }
            }
        }else{
            pickUpCity = 1;
        }

        /*Synchrously Check drop off in Dhaka City*/
        dropOffWithinIntercity = common.intercity_check_for_car(req.dropoff_longitude, req.dropoff_latitude);
        if(dropOffWithinIntercity === 0){
            dropOffCity = common.check_dhaka_city_corporation(req.dropoff_longitude, req.dropoff_latitude);
            if (dropOffCity === 0) { /*Synchrously Check drop off within bangladesh*/
                dropOffWithinIntercity = 1;
                dropoff_up_bd_check = common.check_bangladesh_map(req.dropoff_longitude, req.dropoff_latitude);
                if (dropoff_up_bd_check === 0) {
                    return callback(null, t('service_is_not_available_drop_off', 3));
                }
            }
        }else{
            dropOffCity = 1;
        }



        /*For Direct Booking check*/
        var vehicleQuery = "";
        var exceptionParcelActive = " tcwv.`status` = 'Active' AND";
        var DriverVehicleFindQuery = "SELECT vehicle_id, login, is_service, is_free, status, is_verified from tbl_user where country_code='" + req.driver_mobile_countrycode + "' AND phone='" + parseInt(req.driver_mobile) + "' AND user_type = 'Driver'";
        //console.log('DriverVehicleFindQuery >> ', DriverVehicleFindQuery);
        con.query(DriverVehicleFindQuery, function (err, directDriverResult, fields) {
            if (!err) {
                if (directDriverResult.length > 0) {
                    driverVehicleForDirectBooking = directDriverResult[0].vehicle_id;
                } else {
                    driverVehicleForDirectBooking = 0;
                }
            } else {
                driverVehicleForDirectBooking = 0;
            }
            if (driverVehicleForDirectBooking > 0) {
                vehicleQuery = " AND tfwt.vehicle_id = " + driverVehicleForDirectBooking + "";
            }
            /*For Direct Booking check finish*/

            /*For Parcel Delivery*/
            if (req.parcel_reciver_country_code != undefined && req.parcel_reciver_phone) {
                vehicleQuery = " AND tfwt.vehicle_id = 31";
                exceptionParcelActive = "";
            }
            /*Parcel Delivery Close*/

            //console.log('pick & Drop', pickup_city_get + ' >> '+ drop_off_city_get);
            if(pickUpWithinIntercity === 0 || dropOffWithinIntercity === 0){
                intercity_rule = " AND tfwt.intercity_fare='yes'";
            }
            else if (pickUpCity === 0 || dropOffCity === 0) {
                intercity_rule = " AND tcwv.intercity='yes' AND tfwt.intercity_fare='yes'";
                intercity = 1;
            }
            else {
                intercity_rule = " AND tfwt.intercity_fare='no'";
            }
            /*Intercity logic Finish*/
            //console.log('intercity_rule >> ', intercity_rule);
            var city_name = req.city != undefined ? req.city : 'Dhaka';
            var query = "SELECT" +
                " tv.`id`, tv.name, tv.`vehicle_type`, tv.`vehicle_gender`, tv.`sub_title`,tv.`capacity`, tv.`level`, tv.`selected_image`, tv.`unselected_image`, tv.`parent_id` AS pid," +
                " tfwt.`base_fare`, tfwt.`minimum_fare`,tfwt.`rate_per_km`,tfwt.`rate_per_min`, tfwt.`cancellation`, tfwt.surge" +
                " FROM `tbl_fare_with_time` AS tfwt" +
                " LEFT JOIN `tbl_vehicle` AS tv ON tfwt.`vehicle_id` = tv.`id`" +
                " LEFT JOIN tbl_city_wise_vehicle AS tcwv ON tfwt.`vehicle_id` = tcwv.`vehicle_id`" +
                " WHERE" +
                exceptionParcelActive +
                //" tcwv.`status` = 'Active' AND" +
                " (tcwv.`city_name` = '" + city_name + "' OR tcwv.`city_name_bn` = '" + city_name + "') AND" +
                " '" + dateFormat('HH:MM:ss') + "' BETWEEN tfwt.start_time AND tfwt.end_time " +
                intercity_rule + vehicleQuery +
                " ORDER BY tv.parent_id, tv.order_in";

            const h3Index = h3.geoToH3(req.pickup_latitude, req.pickup_longitude, 8);
            // console.log('h3 index------>', h3Index);
            const selectSubZoneFromH3 = "SELECT * FROM tbl_zones_sub WHERE FIND_IN_SET('"+h3Index+"', h3_resolution_8) > 0";
            con.query(selectSubZoneFromH3, (err, subZone)=>{
                let selectPriceRatio = "";
                if(subZone.length > 0){
                    selectPriceRatio="SELECT price_ratio FROM tbl_price_zone_basis WHERE sub_zone_id="+subZone[0].id;
                }
                con.query(selectPriceRatio,  (err, priceRatio)=>{
                    let pricePercentage = 1;
                    if(priceRatio && priceRatio.length > 0){
                        pricePercentage = (priceRatio[0].price_ratio / 100) + 1;
                    }
                        con.query(query, function (err, sub_category, fields) {
                            if (!err) {
                                if (sub_category.length <= 0) {
                                    callback(null, t('driver_not_found'), 3);
                                } else if ((req.driver_mobile_countrycode != undefined) && (req.driver_mobile != undefined) && driverVehicleForDirectBooking == 0) {
                                    callback(null, t('driver_not_found'), 3);
                                } else if ((req.driver_mobile_countrycode != undefined) && (req.driver_mobile != undefined) && directDriverResult[0].login == 'Offline') {
                                    callback(null, t('driver_is_offline'), 3);
                                } else if ((req.driver_mobile_countrycode != undefined) && (req.driver_mobile != undefined) && directDriverResult[0].is_service == 'Off') {
                                    callback(null, t('driver_service_off'), 3);
                                } else if ((req.driver_mobile_countrycode != undefined) && (req.driver_mobile != undefined) && directDriverResult[0].is_free == 'Busy') {
                                    callback(null, t('driver_is_busy'), 3);
                                } else if ((req.driver_mobile_countrycode != undefined) && (req.driver_mobile != undefined) && directDriverResult[0].status != 'Active') {
                                    callback(null, t('driver_status_not_active'), 3);
                                } else if ((req.driver_mobile_countrycode != undefined) && (req.driver_mobile != undefined) && directDriverResult[0].is_verified != 'Verified') {
                                    callback(null, t('driver_not_verified'), 3);
                                }
                                else if((req.parcel_weight > 10) && (req.driver_mobile_countrycode != undefined) && (req.driver_mobile != undefined) && (driverVehicleForDirectBooking === 23)){
                                    callback(null, "Driver vehicle is Bike, Not able to carry weight more than 10 kg", 3);
                                }
                                else if((req.parcel_weight > 3) && (req.driver_mobile_countrycode != undefined) && (req.driver_mobile != undefined) && (driverVehicleForDirectBooking === 38 || driverVehicleForDirectBooking === 31)){
                                    callback(null, "Driver vehicle is Cycle, Not able to carry weight more than 10 kg", 3);
                                }
                                else {
                                    //Distance Matrix
                                    var vehicleTypeIndex = [];
                                    var row = 0;
                                    var MainCategory = [];
                                    var VehicleMainCategoryActive = [];

                                    common.get_google_matrix(req, null, function (result) {
                                        if (result == null) {
                                            callback(null, t('text_user_err'), 0);
                                        }
                                        //console.log('Google Distance', result);
                                        var total_distance = result.index===1 ?  ((result.distanceValue) / 1000) : ((result.routes[0].distance)/1000);
                                        var total_time = result.index===1 ?  ((result.durationValue) / 60) : ((result.routes[0].duration) / 60);
                                        //Distance Matrix Finish
                                        if((total_distance > 3) && (req.driver_mobile_countrycode != undefined) && (req.driver_mobile != undefined) && (driverVehicleForDirectBooking === 38 || driverVehicleForDirectBooking === 31)){
                                            callback(null, "Driver vehicle is Cycle, Not able to carry Parcel outside of 3 km", 3);
                                        }else {
                                            //Process Return Data from database
                                            asyncLoop(sub_category, function (subcategory, next) {
                                                //Get sub category list
                                                let min_amount;
                                                let surgeApply = (1 + (subcategory.surge / 100)).toFixed(2);
                                                min_amount = (subcategory.base_fare + (subcategory.rate_per_km * total_distance * surgeApply) + (subcategory.rate_per_min * total_time));
                                                if (priceRatio && priceRatio.length > 0) {
                                                    surgeApply -= 1;
                                                    min_amount = (subcategory.base_fare + ((subcategory.rate_per_km * total_distance) * (pricePercentage + parseFloat(surgeApply))) + (subcategory.rate_per_min * total_time));
                                                }

                                                //First 2 Kilometer will be base Fare for Parcel Delivery
                                                if (req.parcel_reciver_country_code != undefined && req.parcel_reciver_phone != undefined) {
                                                    var distanceForParcel = Number(total_distance - 2);
                                                    if (distanceForParcel < 0) distanceForParcel = 0;
                                                    min_amount = (subcategory.base_fare + (subcategory.rate_per_km * distanceForParcel) + (subcategory.rate_per_min * total_time));
                                                }
                                                //First 2 Kilometer will be base Fare for Parcel Delivery Finish
                                                // Minimum fare
                                                if (min_amount < subcategory.minimum_fare) min_amount = subcategory.minimum_fare;
                                                // if(priceRatio){
                                                //     if(priceRatio[0].price_ratio >= 10) {
                                                //         min_amount *= pricePercentage;
                                                //     }
                                                // };
                                                var max_amount = (Number(min_amount) + 20).toFixed(2);
                                                //Getting Active Parent ID
                                                if (VehicleMainCategoryActive.indexOf(subcategory.pid) == -1) {
                                                    VehicleMainCategoryActive.push(subcategory.pid);
                                                }
                                                /*if (intercity == 1) {
                                                    rate_per_kilometer = (Number(subcategory.rate_per_km) * Number(1.7)).toFixed(2);
                                                } else {
                                                    rate_per_kilometer = subcategory.rate_per_km;
                                                }*/
                                                //console.log('subcategory.pid >> ', subcategory.id);
                                                /*
                                                **For Changing vehicle name when intercity
                                                **no need now
                                                let vehicle_name = subcategory.name;
                                                if (intercity == 1 && (subcategory.id == 7 || subcategory.id == 8)) {
                                                    vehicle_name = subcategory.name + 'Intercity';
                                                }*/

                                                rate_per_kilometer = subcategory.rate_per_km;
                                                //console.log('rate_per_kilometer >> ', subcategory.id + ' >>> ' + rate_per_kilometer);
                                                vehicleTypeIndex[row] = {
                                                    id: subcategory.id,
                                                    pid: subcategory.pid,
                                                    name: subcategory.name,//vehicle_name,
                                                    vehicle_gender: subcategory.vehicle_gender,
                                                    sub_title: subcategory.sub_title,
                                                    capacity: subcategory.capacity,
                                                    selected_image: globals.SELECTED_IMAGE + subcategory.selected_image,
                                                    unselected_image: globals.UNSELECTED_IMAGE + subcategory.unselected_image,
                                                    estimation_data: {
                                                        base_fare: subcategory.base_fare,
                                                        minimum_fare: subcategory.minimum_fare,
                                                        rate_per_km: rate_per_kilometer,//subcategory.rate_per_km,
                                                        rate_per_min: subcategory.rate_per_min,
                                                        cancellation: subcategory.cancellation,
                                                        duration_value: result.durationValue ? result.durationValue : result.routes[0].duration,
                                                        total_distance: total_distance,
                                                        //doctor_fee: doctor_fee,
                                                        min_amount: min_amount.toFixed(2),
                                                        max_amount: max_amount
                                                    }
                                                };
                                                row++
                                                next();
                                            });
                                            // Process Data Finish
                                            //console.log(vehicleTypeIndex);
                                            for (let val of VehicleMainCategoryActive) {
                                                if (val == 1) {
                                                    MainCategory.push({id: 1, name: 'Bike', 'pid': 0})
                                                } else if (val == 2) {
                                                    MainCategory.push({id: 2, name: 'Car', 'pid': 0})
                                                } else if (val == 3) {
                                                    MainCategory.push({id: 3, name: 'Cng', 'pid': 0})
                                                } else if (val == 4) {
                                                    MainCategory.push({id: 4, name: 'Micro', 'pid': 0})
                                                } else if (val == 5) {
                                                    MainCategory.push({id: 5, name: 'Ambulance', 'pid': 0})
                                                } else if (val == 30) {
                                                    MainCategory.push({id: 30, name: 'Parcel', 'pid': 0})
                                                } else {
                                                    MainCategory.push(null)
                                                }
                                            }
                                            /*var MainCategory = [
                                                                {id:1, name: 'Bike', 'pid':0},
                                                                {id:2, name: 'Car', 'pid':0},
                                                                {id:3, name: 'Cng', 'pid':0},
                                                                {id:4, name: 'Micro', 'pid':0},
                                                                {id:5, name: 'Ambulance', 'pid':0},
                                                                {id:25, name: 'Bus', 'pid':0}
                                                                ];*/
                                            //var StringData = JSON.stringify(sub_category);
                                            //var SubCategory = JSON.parse(StringData);
                                            var nodes = MainCategory.concat(vehicleTypeIndex);

                                            //Creating tree list from Single Flat Data
                                            tree = function (data, root) {
                                                var r = [], o = {};
                                                data.forEach(function (a) {
                                                    if (o[a.id] && o[a.id].sub_vehicle_category) {
                                                        a.sub_vehicle_category = o[a.id] && o[a.id].sub_vehicle_category;
                                                    }
                                                    o[a.id] = a;
                                                    if (intercity === 1 && a.pid === 4 && req.driver_mobile_countrycode == undefined && req.driver_mobile == undefined) {
                                                        a.pid = 2;
                                                    }
                                                    if (a.pid === root) {
                                                        r.push(a);
                                                        if (a.id === 4 && intercity === 1 && req.driver_mobile_countrycode == undefined && req.driver_mobile == undefined) {
                                                            r.splice(a.id === 4, 1);
                                                        }
                                                    } else {
                                                        o[a.pid] = o[a.pid] || {};
                                                        o[a.pid].sub_vehicle_category = o[a.pid].sub_vehicle_category || [];
                                                        o[a.pid].sub_vehicle_category.push(a);
                                                    }
                                                });
                                                return r;
                                            }(nodes, 0);
                                            //tree Structure Finish
                                            //console.log(tree);
                                            if (tree.length > 0) {
                                                if (tree != undefined) {
                                                    callback(tree, t('text_referral_code_is_available', {field: req.referral_code}), 1);
                                                } else {
                                                    callback(null, t('text_referral_coder_invalid', {field: req.referral_code}), 0);
                                                }
                                            }
                                        }
                                    }); //Finish Distance Matrix Block
                                }
                            } else {
                                callback(null, t('text_user_err'), 0);
                            }
                        });
                    });

            });
        });
        /*});
    });*/
    },

    //get promocode type list
    get_complain_type_list: function (req, callback) {
        var language = req.headers['accept-language'];
        var userTypeQuery = "SELECT user_type FROM tbl_user WHERE id = " + req.user_id;
        con.query(userTypeQuery, function (err, UserTyperesult, fields) {
            var userType = UserTyperesult[0].user_type;
            var selectType = (userType == 'Driver') ? 'is_driver' : 'is_customer';
            var query = "";
            if (language === 'en' || language === 'English') {
                query = "SELECT id, category_name as title FROM tbl_complain_category where isActive = 'Active' AND " + selectType + " = 'yes'";
            } else {
                query = "SELECT id, category_name_bn as title FROM tbl_complain_category where isActive = 'Active' AND " + selectType + " = 'yes'";
            }
            //console.log(query);
            con.query(query, function (err, result, fields) {
                if (!err) {
                    if (result.length > 0) {
                        callback(result, t('complain_typelist_found'), 1);
                    } else {
                        callback(null, t('complain_typelist_notfound'), 2);
                    }
                } else {
                    callback(null, t('text_user_err'), 0);
                }
            });
        });
    },

    /* Add complain into tbl_complain*/
    add_complain: function (req, callback) {
        var params = {
            customer_id: req.user_id,
            category_id: req.category_id,
            ride_id: req.ride_id,
            //driver_id : req.driver_id,
            //customer_id : req.customer_id,
            description: req.description,
            document: req.document,
            insertdate: dateFormat('yyyy-mm-dd HH:MM:ss'),
        }
        if (req.driver_id !== undefined && req.driver_id !== '') {
            params.driver_id = req.driver_id
        }
        if (req.customer_id !== undefined && req.customer_id !== '') {
            params.customer_id = req.customer_id
        }
        //console.log('param', params);
        con.query("INSERT INTO tbl_complain SET ?", params, function (err, result, fields) {
            if (!err) {
                callback(result, t('complain_added_success'), '1');
            } else {
                callback(null, t('complain_insert_err'), '0');
            }
        });
    },

    /* Add complain into tbl_complain*/
    terms_and_condition: function (req, callback) {
        var query = '';
        var language = req.headers['accept-language'];
        if (language === 'English' || language === 'en') {
            query = "SELECT title, CONVERT(contents USING utf8) as contents FROM tbl_cms_pages WHERE id = 1";
        } else {
            query = "SELECT title, CONVERT(contents_bn USING utf8) as contents FROM tbl_cms_pages WHERE id = 1";
        }
        con.query(query, function (err, result, fields) {
            if (!err) {
                callback(result[0], t('complain_added_success'), '1');
            } else {
                callback(null, t('complain_insert_err'), '0');
            }
        });
    },

    /* Estimated fare to parcel search result */
    vehicle_details_with_fare_by_city_parcel: function (req, callback) {
        var intercity_rule = '';
        var intercity = 0;
        var rate_per_kilometer = '';
        var driverVehicleForDirectBooking = 0;

        //Finding Dhaka City
        let pickUpCity = 0;
        let dropOffCity = 0;

        /*Synchrously Check pick up in Dhaka City*/
        pickUpCity = common.check_dhaka_city_corporation(req.pickup_longitude, req.pickup_latitude);
        if (pickUpCity == 0) { /*Synchrously Check is within bangladesh*/
            return callback(null, t('service_is_not_available_pick_up', 3));
            /*pick_up_bd_check = common.check_bangladesh_map(req.pickup_longitude, req.pickup_latitude);
            if (pick_up_bd_check == 0) {
                return callback(null, t('service_is_not_available_pick_up', 3));
            }*/
        }
        /*Synchrously Check drop off in Dhaka City*/
        dropOffCity = common.check_dhaka_city_corporation(req.dropoff_longitude, req.dropoff_latitude);
        if (dropOffCity == 0) { /*Synchrously Check drop off within bangladesh*/
            return callback(null, t('service_is_not_available_drop_off', 3));
            /*dropoff_up_bd_check = common.check_bangladesh_map(req.dropoff_longitude, req.dropoff_latitude);
            if (dropoff_up_bd_check == 0) {
                return callback(null, t('service_is_not_available_drop_off', 3));
            }*/
        }
        common.get_google_matrix(req, null,function (result) {
            let vehicleQuery="";
            let directBooking = 0;
            if (result == null) {
                callback(null, t('text_user_err'), 0);
            }
            //console.log('Google Distance', result);
            var total_distance = result.index===1 ? ((result.distanceValue) / 1000) : ((result.routes[0].distance)/1000);

            /*For Parcel Delivery*/
            if (req.parcel_reciver_country_code != undefined && req.parcel_reciver_phone) {
                let driverVehicleId;
                if (req.driver_mobile != undefined && req.driver_mobile_countrycode != undefined) {
                    driverVehicleId = "SELECT vehicle_id, login, is_service, is_free, status,  is_verified, is_parcel, parcel FROM tbl_user WHERE user_type='Driver' AND phone=" + parseInt(req.driver_mobile) + " AND currently_online=1";
                } else {
                    driverVehicleId = "";
                }
                con.query(driverVehicleId, (err, driverVehicle) => {
                    if (!err) {
                        if (driverVehicle.length > 0) {
                            directBooking = 0;
                            if (driverVehicle[0].login == 'Offline') {
                                directBooking = 1;
                                callback(null, t('driver_is_offline'), 3);
                            } else if ( driverVehicle[0].is_service == 'Off') {
                                directBooking = 1;
                                callback(null, t('driver_service_off'), 3);
                            } else if ( driverVehicle[0].is_free == 'Busy') {
                                directBooking = 1;
                                callback(null, t('driver_is_busy'), 3);
                            } else if ( driverVehicle[0].status != 'Active') {
                                directBooking = 1;
                                callback(null, t('driver_status_not_active'), 3);
                            } else if ( driverVehicle[0].is_verified != 'Verified') {
                                directBooking = 1;
                                callback(null, t('driver_not_verified'), 3);
                            } else if ( driverVehicle[0].is_parcel != 'yes') {
                                directBooking = 1;
                                callback(null, t('parcel_not_verified'), 3);
                            } else if ( driverVehicle[0].parcel != 'On') {
                                directBooking = 1;
                                callback(null, t('driver_parcel_off'), 3);
                            }
                            else if (req.parcel_weight > 10 && driverVehicle[0].vehicle_id === 6) {
                                vehicleQuery = " AND tfwt.vehicle_id = 6  AND tfwt.intercity_fare='parcel'";
                            } else if(req.parcel_weight > 10 && driverVehicle[0].vehicle_id === 7){
                                vehicleQuery = " AND tfwt.vehicle_id = 7  AND tfwt.intercity_fare='parcel'";
                            }else if (total_distance < 3 && req.parcel_weight <= 3 && driverVehicle[0].vehicle_id === 38) { //to byCycle
                                vehicleQuery = " AND tfwt.vehicle_id = 38 AND tfwt.intercity_fare='parcel'";
                            } else if (driverVehicle[0].vehicle_id === 23 && req.parcel_weight <= 10) {
                                vehicleQuery = " AND tfwt.vehicle_id = 23 AND tfwt.intercity_fare='parcel'";
                            } else if ((req.parcel_weight > 10) && (req.driver_mobile_countrycode != undefined) && (req.driver_mobile != undefined) && (driverVehicle[0].vehicle_id === 23)) {
                                directBooking = 1;
                                callback(null, "Your desired Driver's vehicle is Bike, Not able to carry weight more than 10 kg", 3);
                            } else if ((req.parcel_weight > 3) && (req.driver_mobile_countrycode != undefined) && (req.driver_mobile != undefined) && (driverVehicle[0].vehicle_id === 38 || driverVehicle[0].vehicle_id === 31)) {
                                directBooking = 1;
                                callback(null, "Your desired Driver's vehicle is Cycle, Not able to carry weight more than 3 kg", 3);
                            } else if ((total_distance > 3) && (req.driver_mobile_countrycode != undefined) && (req.driver_mobile != undefined) && (driverVehicleForDirectBooking === 38 || driverVehicle[0].vehicle_id === 31)) {
                                directBooking = 1;
                                callback(null, "Your desired Driver's vehicle is Cycle, Not able to carry Parcel outside of 3 km", 3);
                            } else {
                                vehicleQuery = "";
                            }
                        }else{
                            callback(null, t('driver_not_found'), 0);
                        }
                    } else {
                        if (req.parcel_weight > 10) {
                            vehicleQuery = " AND tfwt.vehicle_id IN (6,7) AND tfwt.intercity_fare='parcel'";
                        } else if (total_distance < 3 && req.parcel_weight <= 3) { //to byCycle
                            vehicleQuery = " AND tfwt.vehicle_id = 38 AND tfwt.intercity_fare='parcel'";
                        } else {
                            vehicleQuery = " AND tfwt.vehicle_id = 23 AND tfwt.intercity_fare='parcel'";
                        }
                    }
                    if (directBooking === 0) {
                        exceptionParcelActive = "";


                        /*Parcel Delivery Close*/


                        //console.log('pick & Drop', pickup_city_get + ' >> '+ drop_off_city_get);
                        /*if (pickUpCity == 0 || dropOffCity == 0) {
                            intercity_rule = " AND tcwv.intercity='yes' AND tfwt.intercity_fare='yes'";
                            intercity = 1;
                        } else {
                            intercity_rule = " AND tfwt.intercity_fare='no'";
                        }*/
                        /*Intercity logic Finish*/
                        //console.log('intercity_rule >> ', intercity_rule);
                        if (vehicleQuery === "") {
                            callback(null, t('driver_not_found'), 3);
                        } else {
                            var city_name = req.city != undefined ? req.city : 'Dhaka';
                            var query = "SELECT" +
                                " tv.`id`, tv.name, tv.`vehicle_type`, tv.`vehicle_gender`, tv.`sub_title`,tv.`capacity`, tv.`level`, tv.`selected_image`, tv.`unselected_image`, tv.`parent_id` AS pid," +
                                " tfwt.`base_fare`, tfwt.`minimum_fare`,tfwt.`rate_per_km`,tfwt.`rate_per_min`, tfwt.`cancellation`, tfwt.surge" +
                                " FROM `tbl_fare_with_time` AS tfwt" +
                                " LEFT JOIN `tbl_vehicle` AS tv ON tfwt.`vehicle_id` = tv.`id`" +
                                " LEFT JOIN tbl_city_wise_vehicle AS tcwv ON tfwt.`vehicle_id` = tcwv.`vehicle_id`" +
                                " WHERE" +
                                exceptionParcelActive +
                                //" tcwv.`status` = 'Active' AND" +
                                " (tcwv.`city_name` = '" + city_name + "' OR tcwv.`city_name_bn` = '" + city_name + "') AND" +
                                " '" + dateFormat('HH:MM:ss') + "' BETWEEN tfwt.start_time AND tfwt.end_time " +
                                intercity_rule + vehicleQuery +
                                " ORDER BY tv.`parent_id`, tv.`id`";
                            const h3Index = h3.geoToH3(req.pickup_latitude, req.pickup_longitude, 8);
                            // console.log('h3 index------>', h3Index);
                            const selectSubZoneFromH3 = "SELECT * FROM tbl_zones_sub WHERE FIND_IN_SET('"+h3Index+"', h3_resolution_8) > 0";
                            con.query(selectSubZoneFromH3, (err, subZone)=> {
                                let selectPriceRatio = "";
                                if (subZone.length > 0) {
                                    selectPriceRatio = "SELECT price_ratio FROM tbl_price_zone_basis WHERE sub_zone_id=" + subZone[0].id;
                                }
                                con.query(selectPriceRatio, (err, priceRatio) => {
                                    let pricePercentage = 1;
                                    if (priceRatio && priceRatio.length > 0) {
                                        pricePercentage = (priceRatio[0].price_ratio / 100) + 1;
                                    }
                                    //console.log('query >> ', query);
                                    con.query(query, function (err, sub_category, fields) {
                                        if (!err) {
                                            if (sub_category.length <= 0) {
                                                callback(null, t('driver_not_found'), 3);
                                            } else {
                                                //Distance Matrix
                                                var vehicleTypeIndex = [];
                                                var row = 0;
                                                var MainCategory = [];
                                                var VehicleMainCategoryActive = [];

                                                var total_time = result.index === 1 ? ((result.durationValue) / 60) : ((result.routes[0].duration) / 60);
                                                //Distance Matrix Finish

                                                //Process Return Data from database
                                                asyncLoop(sub_category, function (subcategory, next) {
                                                    //Get sub category list
                                                    //First 2 Kilometer will be base Fare for Parcel Delivery
                                                    let min_amount;
                                                    let surgeApply = (1 + (subcategory.surge / 100)).toFixed(2);

                                                    if (req.parcel_reciver_country_code != undefined && req.parcel_reciver_phone != undefined) {
                                                        var distanceForParcel = Number(total_distance - 2);
                                                        if (distanceForParcel < 0) distanceForParcel = 0;
                                                        min_amount = (subcategory.base_fare + (subcategory.rate_per_km * distanceForParcel * surgeApply) + (subcategory.rate_per_min * total_time));
                                                        if (priceRatio && priceRatio.length > 0) {
                                                            surgeApply -= 1;
                                                            min_amount = (subcategory.base_fare + ((subcategory.rate_per_km * distanceForParcel) * (pricePercentage + parseFloat(surgeApply))) + (subcategory.rate_per_min * total_time));
                                                        }
                                                    }
                                                    //First 2 Kilometer will be base Fare for Parcel Delivery Finish
                                                    // Minimum fare
                                                    if (min_amount < subcategory.minimum_fare)
                                                        min_amount = subcategory.minimum_fare;

                                                    var max_amount = (Number(min_amount) + 20).toFixed(2);
                                                    //Getting Active Parent ID
                                                    if (VehicleMainCategoryActive.indexOf(subcategory.pid) == -1) {
                                                        VehicleMainCategoryActive.push(subcategory.pid);
                                                    }

                                                    /*console.log('subcategory.pid >> ', subcategory.id);
                                                    **No need to change vehicle name when intercity
                                                    let vehicle_name = subcategory.name;
                                                    if (intercity == 1 && (subcategory.id == 7 || subcategory.id == 8)) {
                                                        vehicle_name = subcategory.name + 'Intercity';
                                                    }*/

                                                    rate_per_kilometer = subcategory.rate_per_km;
                                                    //console.log('rate_per_kilometer >> ', subcategory.id + ' >>> ' + rate_per_kilometer);
                                                    let vehicleCategoryName = '';
                                                    if(subcategory.id === 6){
                                                        vehicleCategoryName = ' (General)';
                                                    }else if(subcategory.id === 7){
                                                        vehicleCategoryName = ' (AC)';
                                                    }
                                                    vehicleTypeIndex[row] = {
                                                        id: subcategory.id,
                                                        pid: subcategory.pid,
                                                        name: 'Parcel',//vehicle_name,
                                                        vehicle_gender: subcategory.vehicle_gender,
                                                        sub_title: 'Delivery' + vehicleCategoryName,//subcategory.sub_title,
                                                        capacity: subcategory.capacity,
                                                        selected_image: globals.SELECTED_IMAGE + subcategory.selected_image,
                                                        unselected_image: globals.UNSELECTED_IMAGE + subcategory.unselected_image,
                                                        estimation_data: {
                                                            base_fare: subcategory.base_fare,
                                                            minimum_fare: subcategory.minimum_fare,
                                                            rate_per_km: rate_per_kilometer,//subcategory.rate_per_km,
                                                            rate_per_min: subcategory.rate_per_min,
                                                            cancellation: subcategory.cancellation,
                                                            duration_value: result.durationValue ? result.durationValue : result.routes[0].duration,
                                                            total_distance: total_distance,
                                                            //doctor_fee: doctor_fee,
                                                            min_amount: min_amount,
                                                            max_amount: max_amount
                                                        }
                                                    };
                                                    row++;
                                                    next();
                                                });
                                                // Process Data Finish
                                                //console.log(vehicleTypeIndex);
                                                for (let val of VehicleMainCategoryActive) {
                                                    if (val == 1) {
                                                        MainCategory.push({id: 1, name: 'Bike', 'pid': 0})
                                                    } else if (val == 2) {
                                                        MainCategory.push({id: 2, name: 'Car', 'pid': 0})
                                                    } else if (val == 3) {
                                                        MainCategory.push({id: 3, name: 'Cng', 'pid': 0})
                                                    } else if (val == 4) {
                                                        MainCategory.push({id: 4, name: 'Micro', 'pid': 0})
                                                    } else if (val == 5) {
                                                        MainCategory.push({id: 5, name: 'Ambulance', 'pid': 0})
                                                    } else if (val == 30) {
                                                        MainCategory.push({id: 30, name: 'Parcel', 'pid': 0})
                                                    } else if (val == 37) {
                                                        MainCategory.push({id: 37, name: 'Cycle', 'pid': 0})
                                                    } else {
                                                        MainCategory.push(null)
                                                    }
                                                }
                                                //var StringData = JSON.stringify(sub_category);
                                                //var SubCategory = JSON.parse(StringData);
                                                var nodes = MainCategory.concat(vehicleTypeIndex);

                                                //Creating tree list from Single Flat Data
                                                tree = function (data, root) {
                                                    var r = [], o = {};
                                                    data.forEach(function (a) {
                                                        if (o[a.id] && o[a.id].sub_vehicle_category) {
                                                            a.sub_vehicle_category = o[a.id] && o[a.id].sub_vehicle_category;
                                                        }
                                                        o[a.id] = a;
                                                        if (a.pid === root) {
                                                            r.push(a);
                                                        } else {
                                                            o[a.pid] = o[a.pid] || {};
                                                            o[a.pid].sub_vehicle_category = o[a.pid].sub_vehicle_category || [];
                                                            o[a.pid].sub_vehicle_category.push(a);
                                                        }
                                                    });
                                                    return r;
                                                }(nodes, 0);
                                                //tree Structure Finish
                                                //console.log(tree);
                                                if (tree.length > 0) {
                                                    if (tree != undefined) {
                                                        callback(tree, t('text_referral_code_is_available', {field: req.referral_code}), 1);
                                                    } else {
                                                        callback(null, t('text_referral_coder_invalid', {field: req.referral_code}), 0);
                                                    }
                                                }
                                            }
                                        } else {
                                            callback(null, t('text_user_err'), 0);
                                        }
                                    }); //Finish Distance Matrix Block
                                })
                            })
                        }
                    }
                });
            }
    })
    },


    /* select home pages promotions*/
    get_current_promotions_home_pages: async function (req, callback) {
        const promotions = await Client.get("promotions");
        if(promotions){
            const parsePromotion = JSON.parse(promotions);
                callback(parsePromotion, t('promotion_home_found'), '1');
        }else{
            var query = "SELECT id, CONCAT('" + globals.HOME_PAGE_PROMOTIONS_PATH_IMAGE + "',image_path) as path, version FROM tbl_promotions WHERE is_active = 'yes' ORDER BY id DESC";
            //console.log(query);
            con.query(query, function (err, result, fields) {
                if (!err) {
                    callback(result, t('promotion_home_found'), '1');
                } else {console.log(err);
                    callback(null, t('promotion_home_not_found'), '0');
                }
            });
        }

    },

    /* select home pages promotions*/
    h3_lookup: function (req, callback) {
        const res = 8;
        // const h3OutPut =  h3.polyfill(mirpur7, res);

        const boundaryDataQuery = "SELECT id, boundary from tbl_zones_sub";
        con.query(boundaryDataQuery, function(err, result, fields) {
            if (!err) {
                let h3OutPut;
                asyncLoop(result, function (item, next)
                    {
                        let boundary = JSON.parse("[" + item.boundary + "]");
                        for(let i=0; i< boundary.length; i++){
                            [ boundary[i][0], boundary[i][1] ] = [ boundary[i][1], boundary[i][0] ];
                        }
                        // console.log('boundary-------->', boundary);
                       //then swap coording and pass it
                        h3OutPut =  h3.polyfill(boundary, res);
                        const stringOutputH3 = JSON.stringify(h3OutPut);
                        // console.log('string-------->', stringOutputH3);
                       //update tbl_zones_sub h3_resolution_8
                        const updateH3_resolution_8 = "UPDATE tbl_zones_sub SET h3_resolution_8=? WHERE id="+item.id;
                        con.query(updateH3_resolution_8, stringOutputH3, (err, result)=>{});
                        next();
                    });
                callback(h3OutPut.length, t('text_user_err'), 1);    
            }else{console.log('System error!!');}
        });
        

    },

    /* Ride modification to Fake Ride */
    fake_ride: function (req, callback) {
        const selectRideQuery = "SELECT status FROM tbl_ride WHERE id="+ req.ride_id;
        con.query(selectRideQuery, (err, rideStatus)=>{
            if(rideStatus[0].status!=='Fake_Ride' && req.status === 'Fake_Ride'){

                        const selectAdminQuery = "SELECT * FROM tbl_admin WHERE id="+req.updated_by;
                        const selectRideDataQuery = "SELECT * FROM tbl_ride WHERE id="+req.ride_id;
                        con.query(selectRideDataQuery, (err, result, fields)=>{
                            if(!err){
                                const rideData = result[0];
                                con.query(selectAdminQuery, (err, result, fields)=>{
                                    if(!err){
                                        const admin = result[0];
                                        const insertParam = {
                                            module: 'FakeRide',
                                            action: 'Create',
                                            operation_id: req.ride_id,
                                            data: JSON.stringify(rideData),
                                            insert_by: admin.id,
                                            insert_by_email: admin.email,
                                            insert_date: dateFormat('yyyy-mm-dd HH:MM:ss'),
                                        };
                                        const systemLogInsertQuery="INSERT INTO tbl_system_logs SET ?";
                                        con.query(systemLogInsertQuery, insertParam, (err, result, fields)=> {
                                            if(!err){
                                                console.log("Fake Ride, data saved to database");
                                            }
                                        })
                                        const selectSettlementAmount = "SELECT * FROM tbl_driver_settlement_amount WHERE driver_id="+ rideData.driver_id;
                                        const selectCustomerWallet = "SELECT wallet from tbl_user WHERE id="+rideData.customer_id;
                                        con.query(selectSettlementAmount, (err, settlementData)=> {
                                            if(!err){
                                                const settlement = settlementData[0];
                                                const ownerEarning = rideData.owner_earning;
                                                const settlementAmount = settlement.current_adjust_amount - ownerEarning;
                                                const updateSettlementQuery = "UPDATE tbl_driver_settlement_amount SET ? WHERE driver_id="+rideData.driver_id;
                                                const deleteWallet = "DELETE FROM tbl_wallet where ride_id="+ rideData.id;
                                                con.query(deleteWallet, (err, walletPoint) => {});
                                                con.query(updateSettlementQuery, {current_adjust_amount: settlementAmount}, (err, result)=>{});
                                                if(rideData.payment_type === 'Wallet'){
                                                    con.query(selectCustomerWallet, (err, wallet)=> {
                                                        if(!err){
                                                            if(wallet.length > 0){
                                                                const walletAmountUpdate = wallet[0].wallet + Number(rideData.wallet);
                                                                const walletUpdateParam = {
                                                                    wallet: walletAmountUpdate
                                                                }
                                                                const updateCustomerWallet = "UPDATE tbl_user SET ? WHERE id="+rideData.customer_id;
                                                                con.query(updateCustomerWallet, walletUpdateParam, (err, result)=>{});
                                                                const deleteWalletQuery = "DELETE FROM tbl_wallet WHERE ride_id="+rideData.id;
                                                                con.query(deleteWalletQuery, (err, result)=>{})
                                                            }
                                                        }
                                                    })
                                                }
                                            } else{
                                                callback(0, 'Settlement Unsuccessful', 0);
                                            }
                                        });
                                        const selectWalletAmountFromRide = "SELECT amount FROM tbl_wallet WHERE ride_id = " + rideData.id + " AND customer_id = " + rideData.customer_id;
                                        con.query(selectWalletAmountFromRide, (err, walletAmount)=> {
                                            if(!err){
                                                if(walletAmount.length > 0){
                                                    con.query(selectCustomerWallet, (err, userWallet)=>{
                                                        const walletAmountUser = userWallet[0].wallet;
                                                        const walletAmountUpdate = walletAmountUser - walletAmount[0].amount;
                                                        const walletUpdateParam = {
                                                            wallet: walletAmountUpdate
                                                        }
                                                        const updateCustomerWallet = "UPDATE tbl_user SET ? WHERE id="+rideData.customer_id;
                                                        con.query(updateCustomerWallet, walletUpdateParam, (err, result)=>{});
                                                        const deleteWalletQuery = "DELETE FROM tbl_wallet WHERE ride_id="+rideData.id;
                                                        con.query(deleteWalletQuery, (err, result)=>{})
                                                    })

                                                }
                                            }
                                        })
                                        const selectRideTarget = "SELECT start_date, end_date FROM tbl_ride_target WHERE driver_id="+rideData.driver_id;
                                        con.query(selectRideTarget, (err,rideTargetData)=>{
                                            if(!err && rideTargetData.length > 0){
                                                const selectRideTargetAchievement = "SELECT * FROM tbl_ride_target_achivement WHERE driver_id="+rideData.driver_id+" AND '"+dateFormat(rideData.insertdate, "yyyy-mm-dd HH:MM:ss")+"' BETWEEN '" + dateFormat(rideTargetData[0].start_date, "yyyy-mm-dd HH:MM:ss")+"' AND '" + dateFormat(rideTargetData[0].end_date, "yyyy-mm-dd HH:MM:ss")+"'";
                                                con.query(selectRideTargetAchievement, (err, achievedAmount)=>{
                                                    if(!err && achievedAmount.length > 0){
                                                        const updateParams = {
                                                            achive_no_of_ride: achievedAmount[0].achive_no_of_ride - 1,
                                                            achive_ride_amount: achievedAmount[0].achive_ride_amount - rideData.amount,
                                                        }
                                                        const updateRideTarget="UPDATE tbl_ride_target_achivement SET ? WHERE driver_id="+rideData.driver_id;
                                                        con.query(updateRideTarget, updateParams, (err,result)=>{});
                                                    }
                                                })
                                            }
                                        })
                                        const selectReferralUser = "SELECT * FROM tbl_referral_use WHERE user_id="+rideData.driver_id+" OR user_id="+rideData.customer_id;
                                        con.query(selectReferralUser, (err, referralUsers)=>{
                                            if(!err && referralUsers.length > 0){
                                                referralUsers.map(referralUser => {
                                                    referralUser.current_no_of_ride -= 1;
                                                    referralUser.current_ride_amount -= rideData.amount;
                                                    if(referralUser.current_no_of_ride <= 0 && referralUser.current_ride_amount <= 0.00){
                                                        referralUser.current_no_of_ride = 0;
                                                        referralUser.current_ride_amount = 0.00;
                                                    }
                                                    con.query("UPDATE tbl_referral_use SET current_ride_amount ="+referralUser.current_ride_amount+ " , current_no_of_ride ="+referralUser.current_no_of_ride+" WHERE user_id="+referralUser.user_id, (err, result)=>{})
                                                })
                                            }
                                        })
                                        const selectUsedPromocode = "SELECT * FROM tbl_usedpromocode WHERE user_id="+rideData.customer_id+" AND ride_id="+req.ride_id;
                                        con.query(selectUsedPromocode, (err, result)=>{
                                            if(!err && result.length > 0){
                                                const promocode = result[0];
                                                const deleteUsedPromocodeQuery="DELETE from tbl_usedpromocode WHERE id="+promocode.id;
                                                con.query(deleteUsedPromocodeQuery, (err, result)=>{})
                                            }
                                        })

                                    } else{
                                        callback(0, 'Fetching Admin Unsuccessful', 0);
                                    }

                                });
                            } else{
                                callback(0, 'Find Ride Unsuccessful', 0);
                            }

                        })
                con.query("UPDATE tbl_ride SET ? WHERE id = '"+req.ride_id+"'", {status: 'Fake_Ride'}, function (err, result, fields) {
                    if(!err){
                        callback(1, t('fake_update_success'), 1);
                    }else{
                        callback(0, t('fake_update_unsuccess'), 0);
                    }
                });
            }
            else if( rideStatus[0].status === 'Fake_Ride' && req.status === 'Confirmed'){
                        const selectAdminQuery = "SELECT * FROM tbl_admin WHERE id="+req.updated_by;
                        const selectRideDataQuery = "SELECT * FROM tbl_ride WHERE id="+req.ride_id;
                        con.query(selectRideDataQuery, (err, result, fields)=>{
                            if(!err){
                                const rideData = result[0];
                                con.query(selectAdminQuery, (err, result, fields)=>{
                                    if(!err){
                                        const admin = result[0];
                                        const insertParam = {
                                            module: 'FakeRide',
                                            action: 'Create',
                                            operation_id: req.ride_id,
                                            data: JSON.stringify(rideData),
                                            insert_by: admin.id,
                                            insert_by_email: admin.email,
                                            insert_date: dateFormat('yyyy-mm-dd HH:MM:ss'),
                                        };
                                        const systemLogInsertQuery="INSERT INTO tbl_system_logs SET ?";
                                        con.query(systemLogInsertQuery, insertParam, (err, result, fields)=> {
                                            if(!err){
                                                console.log("data saved to database");
                                            }
                                        })
                                        const selectSettlementAmount = "SELECT * FROM tbl_driver_settlement_amount WHERE driver_id="+ rideData.driver_id;
                                        con.query(selectSettlementAmount, (err, settlementData)=> {
                                            if(!err){
                                                const settlement = settlementData[0];
                                                const ownerEarning = rideData.owner_earning;
                                                const settlementAmount = settlement.current_adjust_amount + ownerEarning;
                                                const updateSettlementQuery = "UPDATE tbl_driver_settlement_amount SET ? WHERE driver_id="+rideData.driver_id;
                                                con.query(updateSettlementQuery, {current_adjust_amount: settlementAmount}, (err, result)=>{});
                                            } else{
                                                callback(0, 'Fetching Settlement Unsuccessful', 0);
                                            }

                                        });
                                        const selectRideTarget = "SELECT start_date, end_date FROM tbl_ride_target WHERE driver_id="+rideData.driver_id;
                                        con.query(selectRideTarget, (err,rideTargetData)=>{
                                            if(!err && rideTargetData.length > 0){
                                                const selectRideTargetAchievement = "SELECT * FROM tbl_ride_target_achivement WHERE driver_id="+rideData.driver_id+" AND '"+dateFormat(rideData.insertdate, "yyyy-mm-dd HH:MM:ss")+"' BETWEEN '" + dateFormat(rideTargetData[0].start_date, "yyyy-mm-dd HH:MM:ss")+"' AND '" + dateFormat(rideTargetData[0].end_date, "yyyy-mm-dd HH:MM:ss")+"'";
                                                con.query(selectRideTargetAchievement, (err, achievedAmount)=>{
                                                    if(!err && achievedAmount.length > 0){
                                                        const updateParams = {
                                                            achive_no_of_ride: achievedAmount[0].achive_no_of_ride + 1,
                                                            achive_ride_amount: achievedAmount[0].achive_ride_amount + rideData.amount,
                                                        }
                                                        const updateRideTarget="UPDATE tbl_ride_target_achivement SET ? WHERE driver_id="+rideData.driver_id;
                                                        con.query(updateRideTarget, updateParams, (err,result)=>{});
                                                    }
                                                })
                                            }
                                        })
                                        const selectReferralUser = "SELECT * FROM tbl_referral_use WHERE user_id="+rideData.driver_id+" OR user_id="+rideData.customer_id;
                                        con.query(selectReferralUser, (err, referralUsers)=>{
                                            if(!err && referralUsers.length > 0){
                                                referralUsers.map(referralUser => {
                                                    referralUser.current_no_of_ride += 1;
                                                    referralUser.current_ride_amount += rideData.amount;
                                                    con.query("UPDATE tbl_referral_use SET current_ride_amount ="+referralUser.current_ride_amount+ " , current_no_of_ride ="+referralUser.current_no_of_ride+" WHERE user_id="+referralUser.user_id, (err, result)=>{})
                                                })
                                            }
                                        })
                                        const selectUsedPromocode = "SELECT * FROM tbl_ride WHERE customer_id="+rideData.customer_id+" AND id="+req.ride_id;
                                        con.query(selectUsedPromocode, (err, result)=>{
                                            if(!err && result.length > 0){
                                                const ride = result[0];
                                                const insertParam = {
                                                    user_id: ride.customer_id,
                                                    promocode_id: ride.promocode_id,
                                                    ride_id: ride.id,
                                                    promocode: ride.promocode_name,
                                                    amount: ride.promocode_amount,
                                                    is_active: 1,
                                                    insertdate: ride.insertdate,
                                                }
                                                const insertUsedPromocodeQuery="INSERT INTO tbl_usedpromocode SET ?";
                                                con.query(insertUsedPromocodeQuery, insertParam, (err, result)=>{})
                                            }
                                        })
                                    } else{
                                        callback(0, 'Fetching Admin Unsuccessful', 0);
                                    }

                                });
                            } else{
                                callback(0, 'Find Ride Unsuccessful', 0);
                            }

                        })
                con.query("UPDATE tbl_ride SET ? WHERE id = '"+req.ride_id+"'", {status: 'Confirmed'}, function (err, result, fields) {
                    if(!err){
                        callback(1, 'Ride Updated to Confirmed Success', 1);
                    }else{
                        callback(0, 'Ride Updated to Confirmed Unsuccessful', 0);
                    }
                });
            }
            else{
                if(rideStatus[0].status==='Fake_Ride') callback(0, 'Ride Already in Fake State', 0);
                else{
                    callback(0, 'Ride Already in Confirmed State', 0);
                }
            }
        })

    },

    /* List of referrer users name with no of ride*/
    referer_user_list: (req,callback) => {
        const selectReferralUserWithNoOfRide = "SELECT tu.id, tu.name FROM tbl_referral_use AS tru " +
        " LEFT JOIN tbl_user AS tu ON tru.user_id = tu.id " +
        " WHERE referral_user= "+ req.user_id +" AND tru.insertdate >= '2022-01-15 00:00:01' " +
        " AND tru.user_type= 'Customer'  GROUP BY tru.user_id ORDER BY tru.user_id DESC " +
            "LIMIT "+((req.page - 1) * globals.per_page)+","+ globals.per_page +"";


        // const selectTotalReferralUserWithNoOfRide = "SELECT tu.name, " +
        //     "tr.is_direct_booking FROM tbl_user AS tu " +
        //     "LEFT JOIN tbl_referral_use AS tru " +
        //     "ON tu.id = tru.user_id " +
        //     "LEFT JOIN tbl_ride tr " +
        //     "ON tu.id = tr.customer_id " +
        //     "WHERE tru.referral_user = " + req.user_id +
        //     " AND tr.status IN ('Completed', 'Confirmed') AND tu.insertdate > '2021-12-01 00:00:00' "+
        //     "GROUP BY tu.id " +
        //     "ORDER BY tr.id, tu.id ASC ";
        const totalBonusPoint = "SELECT SUM(amount) AS amount FROM tbl_wallet WHERE customer_id = "+ req.user_id +" AND campaign_id = 1";
        // con.query(selectTotalReferralUserWithNoOfRide, (err, totalNoOfRide)=> {
        //     if (!err) {
        //         if (totalNoOfRide.length > 0) {
        con.query(totalBonusPoint, (err, totalPoint) => {
            con.query(selectReferralUserWithNoOfRide, (err, referralUserWithNoOfRide)=> {
                if(!err){
                    if(referralUserWithNoOfRide.length > 0){
                        const rideTargets = [];
                        let rideWithPoints;
                        let point = (totalPoint.length > 0 && totalPoint[0].amount != undefined)? totalPoint[0].amount : 0;
                        referralUserWithNoOfRide.map(ride => {
                            const selectNoOfRide = "SELECT COUNT(tr.id) AS no_of_ride, tv.vehicle_type FROM tbl_ride AS tr " +
                            "LEFT JOIN tbl_vehicle AS tv ON tr.vehicle_id = tv.id " +
                            " WHERE tr.customer_id = "+ ride.id+ " AND tr.STATUS IN('Completed', 'Confirmed') ";

                            con.query(selectNoOfRide, (err, noOfRide)=> {
                                let rideTarget
                                delete ride.id;
                                if(noOfRide.length > 0){
                                    rideTarget = {
                                            ...ride,
                                            number_of_ride: noOfRide[0].no_of_ride,
                                            vehicle_type: noOfRide[0].vehicle_type,
                                            ride_target: 1,
                                        }

                                } else{
                                    rideTarget = {
                                        ...ride,
                                        number_of_ride: 0,
                                        vehicle_type: "No Ride Yet",
                                        ride_target: 1,
                                    }
                                }
                                rideTargets.push(rideTarget);
                                if(referralUserWithNoOfRide.length === rideTargets.length){
                                    rideWithPoints ={
                                        rides: rideTargets,
                                        total_point: point
                                    }
                                    callback(rideWithPoints, 'Fetching Referred Users List successful', 1);
                                }
                            });
                            })
                    } else if(referralUserWithNoOfRide.length <= 0 && req.page == 1){
                        callback({ total_point: totalPoint[0].amount }, 'Yet you did not refer anyone! Refer \'Digital Ride\' to your friends and family and earn 20 bonus points upon completion of your referee\'s first bike or car ride', 2);
                    }else{
                        callback(null, 'No data found', 2);
                    }
                } else{
                    console.log('error--------->', err);
                    callback(0, 'Something Went Wrong', 0);
                }
            })
        })

        //         } else if(totalNoOfRide.length == undefined && req.page == 1){
        //             callback(null, 'Yet you did not make any new customer direct booking! Ask your customer, if he/she is not registered with digital ride, hire him with direct call and earn extra 50 bonus points for all any new customer.', 2);
        //         }else{
        //             callback(null, 'No data found', 2);
        //         }
        //     } else{
        //         console.log('error--------->', err);
        //         callback(0, 'Something Went Wrong', 0);
        //     }
        // })

    },


    /* List of referrer drivers name with no of ride*/
    referrer_user_driver_list: (req,callback) => {
        const selectReferralUserWithNoOfRide = "SELECT tu.id, tu.name FROM tbl_referral_use AS tru " +
            " LEFT JOIN tbl_user AS tu ON tru.user_id = tu.id " +
            " WHERE referral_user= "+ req.user_id +" AND tru.insertdate >= '2022-01-15 00:00:01' " +
            " AND tru.user_type= 'Driver'  GROUP BY tru.user_id ORDER BY tru.user_id DESC " +
            "LIMIT "+((req.page - 1) * globals.per_page)+","+ globals.per_page +"";


        // const selectTotalReferralUserWithNoOfRide = "SELECT tu.name, " +
        //     "tr.is_direct_booking FROM tbl_user AS tu " +
        //     "LEFT JOIN tbl_referral_use AS tru " +
        //     "ON tu.id = tru.user_id " +
        //     "LEFT JOIN tbl_ride tr " +
        //     "ON tu.id = tr.customer_id " +
        //     "WHERE tru.referral_user = " + req.user_id +
        //     " AND tr.status IN ('Completed', 'Confirmed') AND tu.insertdate > '2021-12-01 00:00:00' "+
        //     "GROUP BY tu.id " +
        //     "ORDER BY tr.id, tu.id ASC ";
        const totalBonusPoint = "SELECT SUM(amount) AS amount FROM tbl_wallet WHERE customer_id = "+ req.user_id +" AND campaign_id = 1";
        // con.query(selectTotalReferralUserWithNoOfRide, (err, totalNoOfRide)=> {
        //     if (!err) {
        //         if (totalNoOfRide.length > 0) {
        con.query(totalBonusPoint, (err, totalPoint) => {
            con.query(selectReferralUserWithNoOfRide, (err, referralUserWithNoOfRide)=> {
                if(!err){
                    if(referralUserWithNoOfRide.length > 0){
                        const rideTargets = [];
                        let rideWithPoints;
                        let point = (totalPoint.length > 0 && totalPoint[0].amount != undefined)? totalPoint[0].amount : 0;
                        referralUserWithNoOfRide.map(ride => {
                            const selectNoOfRide = "SELECT COUNT(tr.id) AS no_of_ride, tv.vehicle_type FROM tbl_ride AS tr " +
                                "LEFT JOIN tbl_vehicle AS tv ON tr.vehicle_id = tv.id " +
                                " WHERE tr.driver_id = "+ ride.id+ " AND tr.STATUS IN('Completed', 'Confirmed') ";

                            con.query(selectNoOfRide, (err, noOfRide)=> {
                                let rideTarget
                                delete ride.id;
                                if(noOfRide.length > 0){
                                    rideTarget = {
                                        ...ride,
                                        number_of_ride: noOfRide[0].no_of_ride,
                                        vehicle_type: noOfRide[0].vehicle_type,
                                        ride_target: 1,
                                    }

                                } else{
                                    rideTarget = {
                                        ...ride,
                                        number_of_ride: 0,
                                        vehicle_type: "No Ride Yet",
                                        ride_target: 1,
                                    }
                                }
                                rideTargets.push(rideTarget);
                                if(referralUserWithNoOfRide.length === rideTargets.length){
                                    rideWithPoints ={
                                        rides: rideTargets,
                                        total_point: point
                                    }
                                    callback(rideWithPoints, 'Fetching Referred Users List successful', 1);
                                }
                            });
                        })
                    } else if(referralUserWithNoOfRide.length <= 0 && req.page == 1){
                        callback({ total_point: totalPoint[0].amount }, 'Yet you did not refer anyone! Refer \'Digital Ride\' to your friends and family and earn 20 bonus points upon completion of your referee\'s first bike or car ride', 2);
                    }else{
                        callback(null, 'No data found', 2);
                    }
                } else{
                    console.log('error--------->', err);
                    callback(0, 'Something Went Wrong', 0);
                }
            })
        })

        //         } else if(totalNoOfRide.length == undefined && req.page == 1){
        //             callback(null, 'Yet you did not make any new customer direct booking! Ask your customer, if he/she is not registered with digital ride, hire him with direct call and earn extra 50 bonus points for all any new customer.', 2);
        //         }else{
        //             callback(null, 'No data found', 2);
        //         }
        //     } else{
        //         console.log('error--------->', err);
        //         callback(0, 'Something Went Wrong', 0);
        //     }
        // })

    },

    multiple_parcel_request: (req, callback) => {
        if(req.parcel_list.length > 0){
            let driverOrderList = [];
            let parent_ride_id = 0;
            /*for First One to detect the parent id*/
            let first_parcel_obj = req.parcel_list[0];
            let firstParcelParam = {
                latitude: first_parcel_obj.pickup_latitude,
                longitude: first_parcel_obj.pickup_longitude,
                dropoff_latitude: first_parcel_obj.dropoff_latitude,
                dropoff_longitude: first_parcel_obj.dropoff_longitude,
                vehicle_id: first_parcel_obj.vehicle_id,
                customer_id: first_parcel_obj.user_id,
                driver_mobile_countrycode: req.driver_mobile_countrycode,
                driver_mobile: req.driver_mobile,
                vehicle_id: first_parcel_obj.vehicle_id,
                parcel_reciver_phone: first_parcel_obj.parcel_reciver_phone,
                is_intercity: 'parcel',
                distance: first_parcel_obj.distance,
                additional_parcel : 'yes'
            };
            Customer.add_parcel_order_from_multiple(req, first_parcel_obj, 0, (parent) => {

                let driverNotify = {
                    pickup_address: first_parcel_obj.pickup_address,
                    dropoff_address: first_parcel_obj.dropoff_address,
                    amount: first_parcel_obj.amount,
                    ride_id: parent,
                    parent_ride_id: parent,
                }
                // driverDropoff.push(driverNotify.dropoff_address);

                Customer.get_nearby_driver(firstParcelParam, function (driver) {
                    console.log('driver------>', driver);
                    if(driver != undefined){
                        const selectRide = "SELECT id FROM tbl_ride WHERE id = " + parent;
                        con.query(selectRide, (err, ride) => {
                            let driverId = {
                                driver_id: 0
                            }
                            if(driver != undefined){
                                driverId = {
                                    driver_id: driver.id
                                }
                            }
                            const updateRideDriver = "UPDATE tbl_ride SET ? WHERE id = " + ride[0].id;
                            con.query(updateRideDriver, driverId, (err, ride) => {
                            });
                        })

                        driverOrderList.push(driverNotify);

                        if (parent >= 0) {
                            for (var i = 1; i < req.parcel_list.length; i++) {
                                let parcel_obj = req.parcel_list[i];
                                let param = {
                                    latitude: parcel_obj.pickup_latitude,
                                    longitude: parcel_obj.pickup_longitude,
                                    dropoff_latitude: parcel_obj.dropoff_latitude,
                                    dropoff_longitude: parcel_obj.dropoff_longitude,
                                    vehicle_id: parcel_obj.vehicle_id,
                                    customer_id: parcel_obj.user_id,
                                    driver_mobile_countrycode: req.driver_mobile_countrycode,
                                    driver_mobile: req.driver_mobile,
                                    vehicle_id: parcel_obj.vehicle_id,
                                    parcel_reciver_phone: parcel_obj.parcel_reciver_phone,
                                    is_intercity: 'parcel',
                                    distance: parcel_obj.distance,
                                    additional_parcel : ''
                                };

                                Customer.add_parcel_order_from_multiple(req, parcel_obj, parent, (ride_id) => {
                                    driverNotify = {
                                        pickup_address: parcel_obj.pickup_address,
                                        dropoff_address: parcel_obj.dropoff_address,
                                        amount: parcel_obj.amount,
                                        ride_id: ride_id,
                                        parent_ride_id: parent,
                                    }
                                    // driverDropoff.push(driverNotify.dropoff_address);
                                    Customer.get_nearby_driver(firstParcelParam, function (driver) {
                                        const selectRide = "SELECT id FROM tbl_ride WHERE id = " + ride_id;
                                        con.query(selectRide, (err, ride) => {
                                            let driverId = {
                                                driver_id: 0
                                            }
                                            if(driver != undefined){
                                                driverId = {
                                                    driver_id: driver.id
                                                }
                                                if(i === req.parcel_list.length){
                                                    con.query('UPDATE tbl_user SET is_free = "Busy" WHERE id = ' + driver.id);
                                                }
                                            }
                                            const updateRideDriver = "UPDATE tbl_ride SET ? WHERE id = " + ride[0].id;
                                            con.query(updateRideDriver, driverId, (err, ride) => {
                                            });
                                        })
                                    })
                                    driverOrderList.push(driverNotify);
                                    if ((req.parcel_list.length) === driverOrderList.length) {
                                        //find driver params
                                        Customer.get_nearby_driver(param, function (driver) {
                                            // let param = {
                                            //     latitude: first_parcel_obj.pickup_latitude,
                                            //     longitude: first_parcel_obj.pickup_longitude,
                                            //     dropoff_latitude: first_parcel_obj.dropoff_latitude,
                                            //     dropoff_longitude: first_parcel_obj.dropoff_longitude,
                                            //     vehicle_id: first_parcel_obj.vehicle_id,
                                            //     customer_id: first_parcel_obj.user_id,
                                            //     driver_mobile_countrycode: req.driver_mobile_countrycode,
                                            //     driver_mobile: req.driver_mobile,
                                            //     is_intercity: 'no',
                                            //     distance: first_parcel_obj.distance,
                                            //     additional_parcel: ''
                                            // };
                                            // console.log('ride id ', ride_id);
                                            const selectRide = "SELECT id FROM tbl_ride WHERE id = " + parent;
                                            con.query(selectRide, (err, ride) => {
                                                let driverId = {
                                                    driver_id: 0
                                                }
                                                if(driver != undefined){
                                                    driverId = {
                                                        driver_id: driver.id
                                                    }
                                                }
                                                const updateRideDriver = "UPDATE tbl_ride SET ? WHERE id = " + ride[0].id;
                                                con.query(updateRideDriver, driverId, (err, ride) => {
                                                });
                                            })
                                            if (driver != undefined) { //if Available Diver Found
                                                // con.query('UPDATE tbl_user SET is_free = "Busy" WHERE id = "' + driver.id + '"');
                                                Customer.get_customer_name(req.user_id, function (name) {
                                                    /* Recursive function && not Direct Call*/
                                                    common.prepare_notification({
                                                        sender_id: req.user_id,
                                                        name: name,
                                                        sender_type: 'Customer',
                                                        receiver_type: 'Driver',
                                                        receiver_id: driver.id,
                                                        action_id: parent,
                                                        msg: t('push_new_ride_request'),
                                                        tag: 'RideRequest',
                                                        title: 'New',
                                                        status: 'New',
                                                        pickup_address: first_parcel_obj.pickup_address,
                                                        dropoff_address: first_parcel_obj.dropoff_address,
                                                        add_notification: 1,
                                                    });
                                                    //add ride request
                                                    Customer.add_ride_request({
                                                        ride_id: parent,
                                                        driver_id: driver.id,
                                                        status: 'Pending',
                                                        insertdate: dateFormat('yyyy-mm-dd HH:MM:ss')
                                                    });
                                                    if (req.driver_mobile_countrycode != undefined && req.driver_mobile != undefined && req.driver_mobile_countrycode != ""  && req.driver_mobile != "") {
                                                        driverOrderList.map(order => {
                                                            setTimeout(Customer.for_direct_call_execution, 30000, order.ride_id);
                                                        })

                                                    } else{
                                                        Customer.send_next_near_driver(parent, function (order_status, msg, code) {});
                                                    }

                                                    callback(driverOrderList, t('text_ride_placed'), 1);
                                                    //callback({id: ride_id}, t('text_ride_placed'), '1')
                                                });
                                            } else {
                                                param.driver_id = 0;
                                                param.status = "Not_accepted";
                                                param.pickup_latitude = first_parcel_obj.pickup_latitude;
                                                param.pickup_longitude = first_parcel_obj.pickup_longitude;
                                                param.customer_id = req.user_id;
                                                delete param.driver_mobile_countrycode;
                                                delete param.driver_mobile;
                                                delete param.latitude;
                                                delete param.longitude;
                                                delete param.additional_parcel;
                                                Customer.add_ride(param, function (ride_id, msg, code) {
                                                    common.prepare_notification({
                                                        sender_id: 0,
                                                        receiver_id: req.user_id,
                                                        msg: t('push_no_nearby_driver_not_founds'),
                                                        tag: 'NoDriverFound',
                                                        title: 'No Driver Found',
                                                        add_notification: 0,
                                                        sender_type: "Admin",
                                                        receiver_type: "Customer"
                                                    });
                                                    const updateParam = {
                                                        driver_id: param.driver_id,
                                                        status: param.status
                                                    }
                                                    const updateRideDriver = "UPDATE tbl_ride SET ? WHERE id = " + parent;
                                                    con.query(updateRideDriver, updateParam, (err, ride) => {
                                                    });
                                                    callback(null, t('text_nearby_driver_not_found'), 2);
                                                });
                                            }
                                        });

                                    }
                                });
                            }
                        }
                    }else{
                        const updateParam = {
                            driver_id: 0,
                            status: 'Not_accepted'
                        }
                        const updateRideDriver = "UPDATE tbl_ride SET ? WHERE id = " + parent;
                        con.query(updateRideDriver, updateParam, (err, ride) => {
                        });
                        callback(null, t('text_nearby_driver_not_found'), 2);
                    }
                })
                //callback(driverOrderList, t('Working on it'), 2);

            });
        }else{
            callback(null, 'Invalid Parcel List', 2);
        }

        // if (req.schedule_date != undefined && req.schedule_time != undefined) {
        //     params.start_datetime = (req.schedule_date + ' ' + req.schedule_time)
        // }

        // if (req.wallet != undefined && req.wallet != '') {
        //     params.wallet = req.wallet
        // }

        // if (req.schedule_date == undefined && req.schedule_time == undefined) {
        //     params.start_datetime = dateFormat('yyyy-mm-dd HH:MM:ss');
        // }
    },

    //Return Current Zone
    add_parcel_order_from_multiple: function (req, parcel_obj, parent_ride_id, callback) {
        con.query("SELECT v.*,CONCAT('" + globals.SELECTED_IMAGE + "',v.selected_image) as selected_image,CONCAT('" + globals.UNSELECTED_IMAGE + "',v.unselected_image) as unselected_image  FROM tbl_vehicle as v WHERE v.id = '" + parcel_obj.vehicle_id + "'", function (err, vehicle_details, fields) {
            let params = {
                customer_id: req.user_id,
                vehicle_id: parcel_obj.vehicle_id,
                pickup_address: parcel_obj.pickup_address,
                pickup_latitude: parcel_obj.pickup_latitude,
                pickup_longitude: parcel_obj.pickup_longitude,
                dropoff_address: parcel_obj.dropoff_address,
                dropoff_latitude: parcel_obj.dropoff_latitude,
                dropoff_longitude: parcel_obj.dropoff_longitude,
                ride_type: req.ride_type,
                distance: parcel_obj.distance,
                total_time: parcel_obj.total_time,
                base_fare: parcel_obj.base_fare,
                rate_per_min: parcel_obj.rate_per_min,
                rate_per_km: parcel_obj.rate_per_km,
                minimum_fare: parcel_obj.minimum_fare,
                amount: parcel_obj.amount,
                price_ratio: parcel_obj.price_ratio,
                surge: parcel_obj.surge,
                doctor_fee: 0.00,
                cancellation: parcel_obj.cancellation,
                cancel_time: 1000,
                payment_type: parcel_obj.payment_type,
                status: req.driver_mobile? 'Directcall_pending' : 'Pending',
                is_intercity: parcel_obj.is_intercity,
                start_datetime: dateFormat('yyyy-mm-dd HH:MM:ss'),
                insertdate: dateFormat('yyyy-mm-dd HH:MM:ss'),
                updatetime: dateFormat('yyyy-mm-dd HH:MM:ss'),
                h3_resolution_8: h3.geoToH3(parcel_obj.pickup_latitude, parcel_obj.pickup_longitude, 8),
                is_direct_booking : parcel_obj.driver_mobile? 'yes' : 'no',
                parcel_reciver_name : parcel_obj.parcel_reciver_name,
                parcel_reciver_country_code : parcel_obj.parcel_reciver_country_code,
                parcel_reciver_phone : parcel_obj.parcel_reciver_phone,
                parcel_type : parcel_obj.parcel_type,
                parcel_pay_by : parcel_obj.parcel_pay_by,
                parcel_weight : parcel_obj.parcel_weight,
                parent_ride_id : parent_ride_id,
                vehicle_details: JSON.stringify(vehicle_details[0]),
            };

            if(parcel_obj.discount_id != undefined && parcel_obj.discount_amount != undefined && parcel_obj.discount_amount_type != undefined && parcel_obj.max_discount_amount != undefined){
                params.discount_id = parcel_obj.discount_id;
                params.discount_amount = parcel_obj.discount_amount;
                params.discount_amount_type = parcel_obj.discount_amount_type;
                params.max_discount_amount = parcel_obj.max_discount_amount;
            }

            con.query("SELECT * FROM tbl_settings", function (err, user_settings, fields) {
                var driver_percent, owner_percent, nearby_radius;
                for (var i = 0, len = user_settings.length; i < len; i++) {
                    if (user_settings[i]['attribute_name'] === 'owner_percent') {
                        owner_percent = user_settings[i]['attribute_value'];
                        params.owner_percent = owner_percent;
                    } else if (user_settings[i]['attribute_name'] === 'driver_percent') {
                        driver_percent = user_settings[i]['attribute_value'];
                        params.driver_percent = driver_percent;
                    } else if (user_settings[i]['attribute_name'] === 'distance_radius') {
                        nearby_radius = user_settings[i]['attribute_value'];
                    }
                }
                //Add Parcel Ride
                Customer.add_ride(params, function (ride_id, msg, code) {
                    if(params.parent_ride_id === 0){
                        callback(ride_id);
                    }else{
                        callback(ride_id);
                    }

                });
            });
        })
        // return ride_id;
    },
}
module.exports = Customer;
