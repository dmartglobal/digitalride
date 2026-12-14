var con = require('../../../config/database');
var globals = require('../../../config/constants');
var common = require('../../../config/common');
var asyncLoop = require('node-async-loop');
var datetime = require('node-datetime');
var dateFormat = require('dateformat');
// var _randomhash = require('crypto-toolkit').RandomHash('base64-urlsafe');
const {randomHash} = require('crypto-magic');
var moment = require('moment');
var momentDurationFormatSetup = require("moment-duration-format");
var convert = require('object-array-converter');
var cryptoLib = require('cryptlib');
var shaKey = cryptoLib.getHashSha256(globals.key, 32);
var async = require('async');
const h3 = require("h3-js");

const { t } = require('localizify');
const { now } = require('moment');
const Client = require('../../../config/redis-client');
const {token} = require("mysql/lib/protocol/Auth");
const {response} = require("express");
const {group} = require("mongodb/lib/operations/collection_ops");

var Driver = {

    /* Check unique value like email or phone number */ 
    check_unique: function (unique_key, type ,user_id = "0", callback) {
        var len = Object.keys(unique_key).length;
        var i = 1;
        asyncLoop(unique_key, function (item, next) {
            var select = (type == 'edit') ? "SELECT * FROM tbl_user WHERE id != '" + user_id + "' AND user_type ='Driver' AND " + item.key + " = ?" : "SELECT * FROM tbl_user WHERE user_type ='Driver' AND " + item.key + " = ?";
            con.query(select, item.value, function (err, result, fields) {
                if (!err) {
                    if (result == '') {
                        if (len == i) {
                            callback(true, t('text_user_is_available', { field: item.value }), 1);
                            return;
                        }
                    }
                    else {
                        callback(null, t('text_user_exist', { field: item.value }), 0);
                        return;
                    }
                }
                else {
                    callback(null, t('text_user_err'), 0);
                    return;

                }
                i++;
                next();
            });
        }, function () {
                callback();
        });
    },
    
    /* used to get the vehicle list as well sub category of them */ 
    get_vehicle_list : function (callback) {

        var query = "SELECT"+
        " tv.`id`, tv.name, tv.`vehicle_type`, tv.`vehicle_gender`, tv.`sub_title`,tv.`capacity`, tv.`level`, tv.`selected_image`, tv.`unselected_image`, tv.`parent_id` AS pid FROM `tbl_vehicle` AS tv"+
        //" LEFT JOIN tbl_city_wise_vehicle AS tcwv ON tv.`id` = tcwv.`vehicle_id`"+
        " WHERE"+
        " tv.`status` = 'Active' AND"+
        //" tcwv.`city_id` = 2 AND"+
        " tv.`parent_id` != 0"+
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
                asyncLoop(sub_category, function (subcategory, next)
                {
                    if(VehicleMainCategoryActive.indexOf(subcategory.pid) == -1){
                        VehicleMainCategoryActive.push(subcategory.pid);
                    }
                    //Get sub category list                      
                        vehicleTypeIndex[row] = {
                            id : subcategory.id,
                            pid: subcategory.pid,
                            name: subcategory.name,
                            //vehicle_type: subcategory.vehicle_type,
                            vehicle_gender : subcategory.vehicle_gender,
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
                for(let val of VehicleMainCategoryActive) {
                    if(val === 1)
                        { MainCategory.push( {id:1, name: 'Bike', 'pid':0} ) }
                    else if(val === 2)
                        { MainCategory.push( {id:2, name: 'Car', 'pid':0} ) }
                    else if(val === 3)
                        { MainCategory.push( {id:3, name: 'Cng', 'pid':0} ) }
                    else if(val === 4)
                        { MainCategory.push( {id:4, name: 'Micro', 'pid':0} ) }
                    else if(val === 5)
                        { MainCategory.push( {id:5, name: 'Ambulance', 'pid':0} ) }
                    else if(val === 30)
                        { MainCategory.push( {id:30, name: 'Parcel', 'pid':0} ) }
                    else if(val === 37)
                        { MainCategory.push( {id:37, name: 'Cycle', 'pid':0} )}
                    else{ MainCategory.push(null) }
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
                if(tree.length > 0)
                {
                    if (tree != undefined) {
                        callback(tree, t('text_vehicle_detail_found'), 1);
                    }
                    else {
                        callback(null, t('text_vehicle_not_found'), 0);
                    }
                }
            }
            else {
                callback(null, t('text_vehicle_not_found'), 0);
            }
        });
    },

    /* get driver details from driver id */
    details: function (id,callback) {
        con.query("SELECT * FROM tbl_user WHERE id = '" + id + "'", function (err, result, fields) {
            if (!err) {
                if (result.length > 0) {
                    // delete result[0].password;
                    result[0].profile_image = globals.DRIVER_IMAGE + result[0].profile_image;
                    /*Driver.get_user_device(id, function(user_device_data){
                        result[0].user_device_data = user_device_data;
                        Driver.get_driver_details(id, function(driver_details_data){
                            result[0].driver_details_data = driver_details_data;
                            Driver.get_company_details(id, function(company_details_data){
                                result[0].company_details_data = company_details_data;
                                Driver.get_driver_vehicle(id, function(driver_vehicle_data){
                                    result[0].driver_vehicle_data = driver_vehicle_data; 
                                    Driver.get_vehicle_details(driver_vehicle_data.vehicle_id, function(vehicle_data){
                                        result[0].vehicle_data = vehicle_data;
                                        Driver.get_vehicle_owner(id, function(vehicle_owner_data){
                                            result[0].vehicle_owner_data = vehicle_owner_data;
                                            Driver.get_driver_document(id, function(driver_document_data){
                                                result[0].driver_document_data = driver_document_data;
                                                Driver.get_bank_data(id, function(bank_data){
                                                    result[0].bank_data = bank_data;
                                                    callback(result[0], t('text_driver_detail'), 1);
                                                });
                                            });
                                        });
                                    });
                                });
                            });
                        });
                    });*/
                    async.parallel([
                        function(parallel_done) {
                            Driver.get_user_device(id, function(user_device_data){                            
                                result[0].user_device_data = user_device_data;
                                //console.log(user_device_data);
                                parallel_done();
                            });
                        },
                        function(parallel_done) {
                            Driver.get_driver_details(id, function(driver_details_data){
                                result[0].driver_details_data = driver_details_data;
                                parallel_done();
                            });    
                        },
                        function(parallel_done) {
                            Driver.get_company_details(id, function(company_details_data){
                                result[0].company_details_data = company_details_data;
                                parallel_done();
                            });    
                        },
                        function(parallel_done) {
                            Driver.get_driver_vehicle(id, function(driver_vehicle_data){
                                result[0].driver_vehicle_data = driver_vehicle_data;

                                Driver.get_vehicle_details(driver_vehicle_data.vehicle_id, function(vehicle_data){
                                    result[0].vehicle_data = vehicle_data;
                                }); 
                                parallel_done();
                            });    
                        },
                        function(parallel_done) {
                            Driver.get_vehicle_owner(id, function(vehicle_owner_data){
                                result[0].vehicle_owner_data = vehicle_owner_data;
                                parallel_done();
                            });    
                        },
                        function(parallel_done) {
                            Driver.get_driver_document(id, function(driver_document_data){
                                result[0].driver_document_data = driver_document_data;
                                parallel_done();
                            });    
                        },
                        function(parallel_done) {
                            Driver.get_bank_data(id, function(bank_data){
                                result[0].bank_data = bank_data;
                                parallel_done();
                            });    
                        },
                    ], function(err) {
                        if (err) console.log(err);
                        //console.log('result[0].status >> ', result[0].status);
                        if(result[0].status == 'Inactive'){
                            callback(result[0], t('text_driver_login_inactive'), 3);    
                        }else if(result[0].is_verified != 'Verified'){
                            callback(result[0], t('text_driver_document_not_verified'), 17);    
                        }
                        else{
                            callback(result[0], t('text_driver_detail'), 1);
                        }
                        
                    });
                    //Now Output the Result                  
                    //callback(result[0], t('text_driver_detail'), 1);
                }
                else {
                    callback(null, t('text_driver_not_found'), 0);
                }
            }
            else {
                callback(null, t('text_user_err'), 0);
            }
        });
    },

    /* get user device by driver id */
    get_user_device : function ( id, callback) {
        con.query("SELECT * FROM tbl_user_device WHERE user_id = '"+id+"' ",function(err, result, fields){
            if(!err && result.length > 0){
                callback(result[0],t('text_driver_detail'),1)
            }else{
                callback({},t('text_driver_not_found_'),2)
            }
        }) 
    },

    /* get vehicle details */ 
    get_vehicle_details : function (id, callback) {
        con.query("SELECT *,CONCAT('"+globals.upload_url+'selected_image/'+"',selected_image) as selected_image, CONCAT('"+globals.upload_url+'unselected_image/'+"',unselected_image) as unselected_image FROM tbl_vehicle WHERE id = '"+id+"' AND status = 'Active' ",function(err, result, fields){
            if(!err && result.length > 0){
                callback(result[0],t('text_vehicle_detail_found'),1)
            }else{
                callback({},t('text_vehicle_not_found'),2)
            }
        }) 
    },

    /* get driver details */
    get_driver_details : function (id, callback) {
        // console.log(id);
        con.query("SELECT d.*, v.name as vehicle_name,v.sub_title as sub_title,v.capacity as vehicle_capacity,v.base_fare as base_fare,v.rate_per_km as rate_per_km,v.rate_per_min as rate_per_min,v.minimum_fare as minimum_fare,v.cancellation as cancellation, v.vehicle_type as vehicle_type,CONCAT('"+globals.SELECTED_IMAGE+"',v.selected_image) as selected_image, CONCAT('"+globals.UNSELECTED_IMAGE+"',v.unselected_image) as unselected_image FROM tbl_driver_details as d join tbl_vehicle as v on d.vehicle_id = v.id WHERE d.driver_id = '"+id+"' ORDER BY insertdate DESC ",function(err, result, fields){
            // console.log(this.sql);  
            if(!err && result.length > 0){
                callback(result[0],t('text_driver_detail'),1)
            }else{
                callback({},t('text_driver_not_found'),12)
            }
        })    
    },

    /* get company details */
    get_company_details : function (id, callback) {
        con.query("SELECT c.*, v.name as vehicle_name,v.sub_title as sub_title,v.capacity as vehicle_capacity,v.base_fare as base_fare,v.rate_per_km as rate_per_km,v.rate_per_min as rate_per_min,v.minimum_fare as minimum_fare,v.cancellation as cancellation, v.vehicle_type as vehicle_type,CONCAT('"+globals.SELECTED_IMAGE+"',v.selected_image) as selected_image, CONCAT('"+globals.UNSELECTED_IMAGE+"',v.unselected_image) as unselected_image FROM tbl_company_details as c JOIN tbl_vehicle as v ON c.vehicle_id = v.id WHERE c.driver_id = '"+id+"' ORDER BY c.insertdate DESC ",function(err, result, fields){
            // console.log(this.sql)
            if(!err && result.length > 0){
                callback(result[0],t('text_company_detail'),1)
            }else{
                callback({},t('text_company_not_found'),12)
            }
        })    
    },

    /* get driver vehicle details */
    get_driver_vehicle : function (id,callback) {
        con.query("SELECT * FROM tbl_driver_vehicle WHERE driver_id = '"+id+"' ORDER BY insertdate DESC ",function(err, result, fields){
            if(!err && result.length > 0){
                callback(result[0],t('text_driver_vehicle_found'),1)
            }else{
                callback({},t('text_driver_vehicle_not_found'),13)
            }
        })    
    },

    /* get vehicle owner details */
    get_vehicle_owner : function (id,callback) {
        con.query("SELECT * FROM tbl_vehicle_owner WHERE driver_id = '"+id+"' ORDER BY insertdate DESC ",function(err, result, fields){
            if(!err && result.length > 0){
                callback(result[0],t('text_vehicle_owner_found'),1)
            }else{
                callback({},t('text_vehicle_owner_not_found'),14)
            }
        })    
    },

    /* get driver document details */
    get_driver_document : function (id,callback) {
        con.query("SELECT * FROM tbl_driver_document WHERE driver_id = '"+id+"' ORDER BY insertdate DESC ",function(err, result, fields){
            if(!err && result.length > 0){
                var docResult = result[0];
                if (docResult.passport_size_photo != '') {
                    docResult.passport_size_photo = globals.DOCUMENT_IMAGE + docResult.passport_size_photo;
                }
                if (docResult.fitness_certificate != '') {
                    docResult.fitness_certificate = globals.DOCUMENT_IMAGE + docResult.fitness_certificate;
                }
                if (docResult.driving_licence != '') {
                    docResult.driving_licence = globals.DOCUMENT_IMAGE + docResult.driving_licence;
                }
                if (docResult.tax_token != '') {
                    docResult.tax_token = globals.DOCUMENT_IMAGE + docResult.tax_token;
                }
                if (docResult.other_document != '') {
                    docResult.other_document = globals.DOCUMENT_IMAGE + docResult.other_document;
                }
                if (docResult.national_id_card != '') {
                    docResult.national_id_card = globals.DOCUMENT_IMAGE + docResult.national_id_card;
                }
                if (docResult.national_id_card_back != '') {
                    docResult.national_id_card_back = globals.DOCUMENT_IMAGE + docResult.national_id_card_back;
                }
                if (docResult.driver_present_address != '') {
                    docResult.driver_present_address = globals.DOCUMENT_IMAGE + docResult.driver_present_address;
                }
                if (docResult.vehicle_insurance != '' ) {
                    docResult.vehicle_insurance = globals.DOCUMENT_IMAGE + docResult.vehicle_insurance;
                }
                if (docResult.company_trade_licence != '' ) {
                    docResult.company_trade_licence = globals.DOCUMENT_IMAGE + docResult.company_trade_licence;
                }
                if (docResult.company_tin_certificate != '' ) {
                    docResult.company_tin_certificate = globals.DOCUMENT_IMAGE + docResult.company_tin_certificate;
                }
                if (docResult.plate_number != '' ) {
                    docResult.plate_number = globals.DOCUMENT_IMAGE + docResult.plate_number;
                }
                if (docResult.company_registration_certificate != '') {
                    docResult.company_registration_certificate = globals.DOCUMENT_IMAGE + docResult.company_registration_certificate;
                }
                if (docResult.vehicle_registration_certificate != '') {
                    docResult.vehicle_registration_certificate = globals.DOCUMENT_IMAGE + docResult.vehicle_registration_certificate;
                }
                if (docResult.route_permit_certificate != '') {
                    docResult.route_permit_certificate = globals.DOCUMENT_IMAGE + docResult.route_permit_certificate;
                }
                if (docResult.reference_nid_pic != '') {
                    docResult.reference_nid_pic = globals.DOCUMENT_IMAGE + docResult.reference_nid_pic;
                }
                if (docResult.residence_electric_bill_pic != '') {
                    docResult.residence_electric_bill_pic = globals.DOCUMENT_IMAGE + docResult.residence_electric_bill_pic;
                }
                callback(docResult,t('text_vehicle_driver_document_found'),1)
            }else{
                callback({},t('text_vehicle_driver_document_not_found'),16)
            }
        })    
    },

    /* get driver document details */
    get_bank_data : function (id,callback) {
        con.query("SELECT * FROM tbl_bankinfo WHERE driver_id = '"+id+"' ORDER BY insertdate DESC ",function(err, result, fields){
            if(!err && result.length > 0){
                callback(result[0],t('text_driver_bank_data_found'),1)
            }else{
                callback({},t('text_driver_bank_data_not_found'),18)
            }
        })    
    },

    /* get_settlement_details */
    get_settlement_details : function( user_id, callback ){
        var query = "CALL getDriverSettlementAmount('"+user_id+"', @SettlementTarget, @CurrentAdjustAmount)";
        con.query(query, function(err, result, fields){
            //console.log('SettlementTarget >> ', result[0][0].SettlementTarget);
            //console.log('CurrentAdjustAmount >> ', result[0][0].CurrentAdjustAmount);
            if(result[0][0].CurrentAdjustAmount > result[0][0].SettlementTarget){                
                    //Make the User Busy that he can not get any further Ride
                    var params = {
                        is_service: 'Off',
                        status: 'Inactive'
                    }
                    con.query("UPDATE tbl_user SET ? WHERE id = "+user_id, params, function(err,result,fields){
                            callback(null, t('text_driver_login_inactive_settlement'), 3);    
                    });
            }
            else {
                callback(true, t('text_rest_driver_serviceon'), 1);    
            }
        });
        /*con.query("SELECT sum(amount) as total_amount, sum(driver_earning) as driver_earning, sum(wallet) as wallet_amount FROM tbl_ride as r WHERE r.driver_id= '"+user_id+"' AND r.status = 'Confirmed' AND r.payment_status = 'PAID' AND r.is_settle = '0' AND r.payment_type = 'Cash'", function(err, result, fields){
            if (result != undefined) {
                if (result[0].total_amount != null) {
                    con.query("SELECT sum(driver_earning) as driver_earning FROM tbl_ride as r WHERE r.driver_id= '"+user_id+"' AND r.status = 'Confirmed' AND r.payment_status = 'PAID' AND r.is_settle = '0'", function(err, result_earning, fields){
                        var driver_earning = (result_earning[0].driver_earning != null) ? result_earning[0].driver_earning : 0;
                        var total_cash = (result[0].total_amount > 0) ? (result[0].total_amount - result[0].wallet_amount).toFixed() : 0;
                        var amount_adjustment = (total_cash - driver_earning).toFixed();
                        // console.log('total_cash', total_cash)
                        // console.log('driver_earning', driver_earning)
                        // console.log('amount_adjustment', amount_adjustment)
                        if (amount_adjustment > 200) {
                            var params = {
                                login: 'Offline',
                                is_service : 'Off',
                                status : 'Inactive'
                            }
                            con.query("UPDATE tbl_user SET ? WHERE id = "+user_id,params, function(err,result,fields){
                                con.query("DELETE FROM tbl_user_device WHERE user_id = '" + user_id + "' AND user_type='Driver'",function(err, result, fields) {
                                    callback(null, t('text_driver_login_inactive_settlement'),3);    
                                });
                            });
                        } else {
                            callback(true, t('text_rest_driver_serviceon'), 1);    
                        }
                    })
                }
                else {
                    callback(true, t('text_rest_driver_serviceon'), 1);    
                }    
            }
            else {
                callback(true, t('text_rest_driver_serviceon'), 1);    
            }   
            
        });*/
    },
    

    /* used for the insert a data into the tbl_user for a signup */
    insertData: function (req, callback) {
        var params = {
            name: req.name,
            email: req.email,
            country_code: req.country_code,
            emergency_phone: parseInt(req.emergency_phone),
            emergency_country_code: req.emergency_country_code,
            phone: parseInt(req.phone),
            gender : req.gender,
            house_number : req.house_number,
            location : req.location,
            city : req.city,
            latitude : req.latitude,
            longitude : req.longitude,
            blood_group: req.blood_group,
            // referral_code : req.referral_code,
            user_type : 'Driver',
            login: "Online",
            last_login: dateFormat('yyyy-mm-dd HH:MM:ss'),
            is_service : 'On',
            parcel: 'Off',
            is_free : 'Free',
            insertdate: dateFormat('yyyy-mm-dd HH:MM:ss'),
        };
        if (req.city_id != undefined && req.city_id != undefined) {
            params.city_id = req.city_id;
        }
        if (req.postal_code != undefined && req.postal_code != undefined) {
            params.postal_code = req.postal_code;
        }
        if (req.new_referral_code != undefined && req.new_referral_code != '') {
            params.referral_code = req.new_referral_code;
        }
        if (req.profile_image != undefined && req.profile_image != undefined) {
            params.profile_image = req.profile_image;
        }       
        con.query('INSERT INTO tbl_user SET ?', params, function (err, result, fields) {
            if (!err) {
                var new_user_id = '';
                new_user_id = result.insertId;
                globals.login_user_id = new_user_id;
                Driver.add_device_info(req, result.insertId, req.name, 'sign_up',function (token) {
                    Driver.details(new_user_id, function (response, msg, code) {
                        if (response == null) {
                            callback(null, t('text_user_err'), 0);
                        }
                        else {
                            response = Object.assign({}, response, { token: token });
                            callback(response, t('text_driver_signup_success'), 1);                        
                        }
                    });
                    
                });
            }
            else {
                callback(null, t('text_user_insert_err'), '0');
            }
        });
    },

    /* customer can login with the email id as well mobile number*/    
    login: function (req, callback) {
        var response = {};
        if (req.email != undefined && req.email != '' ) {
            var where = " ( email = '" + req.email + "')";
        } else {
            var where = "user_type = 'Driver' AND country_code = '" + req.country_code + "' AND phone = '" + parseInt(req.phone) + "'";
        }
        //var driver_query = "SELECT * FROM tbl_user where " + where + "";
        //console.log('driver_query >> ', driver_query);
        con.query("SELECT id, name FROM tbl_user where " + where + " ", function (err, result, fields) {
            if (!err) {
                if (result[0] != undefined) {
                    /*if (result[0].status == 'Active') {*/
                        Driver.add_device_info(req, result[0].id, result[0].name, 'login', function (token) {
                            globals.login_user_id = result[0].id;
                            Driver.details(result[0].id, function (response, err) {
                                if (response == null) {
                                    callback(null, t('text_driver_not_found'), 2);
                                }
                                else {
                                    Driver.update_service_login_query(result[0].id);
                                    // issue while not added any data  ----- imp
                                    /*if ((response.driver_details_data.length <= '0' || response.driver_details_data.id == undefined)  && (response.company_details_data.length <= '0' || response.company_details_data.id == undefined)) {
                                        response = Object.assign({}, response, { token: token });
                                        callback(response, t('driver_details_data_not_found'), 13);
                                    }*/

                                    if ((response.driver_vehicle_data.length <= '0' || response.driver_vehicle_data.id == undefined) && response.driver_details_data.vehicle_id != 26) {
                                        response = Object.assign({}, response, { token: token });
                                        callback(response, t('driver_vehicle_data_not_found'), 14);
                                    }
                                    else if ((response.driver_vehicle_data.length <= '0' || response.driver_vehicle_data.id == undefined) && response.driver_details_data.vehicle_id != 26) {
                                        response = Object.assign({}, response, { token: token });
                                        callback(response, t('driver_vehicle_data_not_found'), 14);
                                    }
                                    else if ((response.vehicle_owner_data.length <= '0' || response.vehicle_owner_data.id == undefined) && (response.driver_details_data.vehicle_id != 26) ) {
                                        response = Object.assign({}, response, { token: token });
                                        callback(response, t('vehicle_owner_data_not_found'), 15);
                                    }
                                    else if (response.driver_document_data.length <= '0' || response.driver_document_data.id == undefined) {
                                        response = Object.assign({}, response, { token: token });
                                        callback(response, t('driver_document_not_uploaded'), 16);
                                    }
                                    else if (result[0].is_verified == 'Unverified' || result[0].is_verified == 'Pending') {
                                        response = Object.assign({}, response, { token: token });
                                        callback(response, t('text_driver_document_not_verified'), 17);
                                    }
                                    else if (response.bank_data.length <= '0' ||response.bank_data.id == undefined) {
                                        response = Object.assign({}, response, { token: token });
                                        callback(response, t('text_driver_bank_data_not_found'), 18);
                                    }
                                    else if (response.driver_details_data.licence_expiry_date == undefined  || dateFormat(response.driver_details_data.licence_expiry_date, 'yyyy-mm-dd')  < dateFormat('yyyy-mm-dd') ) {
                                        response = Object.assign({}, response, { token: token });
                                        callback(response, t('text_driver_license_expire'), 19);
                                    }
                                    else if (result[0].status == 'Inactive'){
                                        response = Object.assign({}, response, { token: token });
                                        callback(response, t('text_driver_signup_success'), 3);
                                    }
                                    else {
                                        response = Object.assign({}, response, { token: token });
                                        callback(response, t('text_driver_signup_success'), 1);
                                    }
                                    var login_params = {
                                        last_login: dateFormat('yyyy-mm-dd HH:MM:ss'),
                                        login: "Online"
                                    };
                                    // Use this request's driver id, not the process-wide
                                    // globals.login_user_id, which concurrent requests overwrite
                                    // during the awaits above (REC-REV-001, REC-FIX-002).
                                    Driver.update_driver(result[0].id,login_params)
                                    //callback(response);
                                }
                            });
                        });
                    /*}
                    else {
                        callback(null, t('text_customer_login_inactive'), '3');
                    }*/
                }
                else {
                    callback(null, t('text_driver_login_new'), '11');    
                }
            }
            else {
                callback(null, t('text_driver_login_new'), '11');
            }
        });
    },

    /* add driver details */
    add_driver_details : function ( req, callback ) {
        var params = {
            driver_id: req.user_id,
            vehicle_id: req.vehicle_id,
            passport_number: req.passport_number,
            licence_number: req.licence_number,
            registration_number: (req.registration_number) ? req.registration_number : '',
            vehicle_color: (req.vehicle_color) ? req.vehicle_color : '',
            vehicle_image: (req.vehicle_image) ? req.vehicle_image : '',
            plate_number: (req.plate_number) ? req.plate_number : '',
            fitness_certificate_number: (req.fitness_certificate_number) ? req.fitness_certificate_number : '',
            tax_token_number: (req.tax_token_number) ? req.tax_token_number : '',
            type_of_cng: (req.type_of_cng) ? req.type_of_cng : '',
            licence_issue_date: (req.licence_issue_date) ? req.licence_issue_date : '',
            route_permit_number: (req.route_permit_number) ? req.route_permit_number : '',
            licence_expiry_date: (req.licence_expiry_date) ? req.licence_expiry_date : '',
            insertdate : dateFormat('yyyy-mm-dd HH:MM:ss'),
        };
        if (params.vehicle_id == 1) {
            con.query("SELECT gender FROM tbl_user WHERE id = '"+req.user_id+"' ", function (err, vehicle_result, fields) { 
                if (vehicle_result[0].gender == 'Male') {
                    con.query("SELECT id FROM tbl_vehicle WHERE parent_id = '"+req.vehicle_id+"' AND vehicle_gender = 'Male' ", function (err, gender_result, fields) { 
                        // params.vehicle_id = gender_result[0].id;
                        con.query("UPDATE tbl_user SET ? WHERE id = '"+req.user_id+"'", {vehicle_id : gender_result[0].id}, function (err, result, fields) { 
                            con.query('INSERT INTO tbl_driver_details SET ?', params, function (err, result, fields) {

                                if (!err) {
                                    Driver.details(req.user_id, function (response, msg, code) {
                                        response = Object.assign({}, response, { token: response.user_device_data.token });
                                        callback(response, t('driver_details_added'), 1);                        
                                    });
                                }
                                else {
                                    callback(null, t('driver_details_added_fails'), 0);
                                }
                            });
                        });
                                    
                    }); 
                }
                else if (vehicle_result[0].gender == 'Female') {
                    con.query("SELECT id FROM tbl_vehicle WHERE parent_id = '"+req.vehicle_id+"' AND vehicle_gender = 'Female' ", function (err, gender_result, fields) { 
                        // params.vehicle_id = gender_result[0].id;
                        con.query("UPDATE tbl_user SET ? WHERE id = '"+req.user_id+"'", {vehicle_id : gender_result[0].id}, function (err, result, fields) { 
                            con.query('INSERT INTO tbl_driver_details SET ?', params, function (err, result, fields) {

                                if (!err) {
                                    Driver.details(req.user_id, function (response, msg, code) {
                                        response = Object.assign({}, response, { token: response.user_device_data.token });
                                        callback(response, t('driver_details_added'), 1);                        
                                    });
                                }
                                else {
                                    callback(null, t('driver_details_added_fails'), 0);
                                }
                            });
                        });
                                    
                    });
                }
            });
        }
        else {
            con.query("UPDATE tbl_user SET ? WHERE id = '"+req.user_id+"'", {vehicle_id : req.vehicle_id}, function (err, result, fields) {   
                //Firstly Check if the driver Exist
                con.query("SELECT id FROM tbl_driver_details WHERE driver_id = '"+req.user_id+"' ", function (err, driver_exist_result, fields) { 
                    //console.log('driver_exist_result[0].id', driver_exist_result[0].id);
                    if(driver_exist_result[0] != undefined) //if Exist then Update Data
                    {
                        con.query("UPDATE tbl_driver_details SET ? WHERE id = '" + driver_exist_result[0].id + "'", params, function (err, result, fields) {
                            if (!err) {
                                Driver.details(req.user_id, function (response, msg, code) {
                                    response = Object.assign({}, response, { token: response.user_device_data.token });
                                    callback(response, t('driver_details_added'), 1);                        
                                });
                            }
                            else {
                                callback(null, t('driver_details_added_fails'), 0);
                            }
                        });
                    }else{ //Else Insert Data into Driver Details
                        con.query('INSERT INTO tbl_driver_details SET ?', params, function (err, result, fields) {
                            if (!err) {
                                Driver.details(req.user_id, function (response, msg, code) {
                                    response = Object.assign({}, response, { token: response.user_device_data.token });
                                    callback(response, t('driver_details_added'), 1);                        
                                });
                            }
                            else {
                                callback(null, t('driver_details_added_fails'), 0);
                            }
                        });
                    }
                });    
            });
        }
    },
    /* add_company_details */ 
    add_company_details : function ( req, callback ) {
        var params = {
            driver_id: req.user_id,
            vehicle_id: req.vehicle_id,
            name: req.company_name,
            registration_number: req.registration_number,
            licence_number: req.licence_number,
            TIN_certificate_number: req.TIN_certificate_number,
            email: req.email,
            country_code: req.country_code,
            phone: parseInt(req.phone),
            address: req.address,
            latitude: req.latitude,
            longitude : req.longitude, 
            is_service : 'Off',
            is_free : 'Free',
        };

        con.query('INSERT INTO tbl_company_details SET ?', params, function (err, result, fields) {
            if (!err) {
                con.query("UPDATE tbl_user SET ? WHERE id = '"+req.user_id+"'", {vehicle_id : req.vehicle_id}, function (err, result, fields) {  
                    Driver.details(req.user_id, function (response, msg, code) {
                        response = Object.assign({}, response, { token: response.user_device_data.token });
                        callback(response, t('driver_details_added'), 1);                        
                    });
                });
            }
            else {
                callback(null, t('driver_details_added_fails'), 0);
            }
        });  
    },

    /* add vehicle details */
    add_vehicle_details : function ( req, callback ) {
        var params = {
            driver_id: req.user_id,
            vehicle_id: req.vehicle_id,
            make : (req.make) ? req.make : '',
            model : (req.model) ? req.model : '',
            vehicle_color : (req.vehicle_color) ? req.vehicle_color : '',
            vehicle_image : (req.vehicle_image) ? req.vehicle_image : '',
            registration_number : (req.registration_number) ? req.registration_number : '',
            fitness_certificate_number : (req.fitness_certificate_number) ? req.fitness_certificate_number : '',
            tax_token_number : (req.tax_token_number) ? req.tax_token_number : '',
            plate_number : (req.plate_number) ? req.plate_number : '',
            year : (req.year) ? req.year : '',
            insertdate : dateFormat('yyyy-mm-dd HH:MM:ss'),
        };
        //Firstly Check if the driver Exist
        con.query("SELECT id FROM tbl_driver_vehicle WHERE driver_id = '"+req.user_id+"' ", function (err, driver_exist_result, fields) {             
            if(driver_exist_result[0] != undefined) //if Exist then Update Data
            {
                con.query("UPDATE tbl_driver_vehicle SET ? WHERE id = '" + driver_exist_result[0].id + "'", params, function (err, result, fields) {
                    if (!err) {
                        Driver.details(req.user_id, function (response, msg, code) {
                            response = Object.assign({}, response, { token: response.user_device_data.token });
                            callback(response, t('driver_details_added'), 1);                        
                        });
                    }
                    else {
                        callback(null, t('driver_details_added_fails'), 0);
                    }
                });
            }
            else{
                con.query('INSERT INTO tbl_driver_vehicle SET ?', params, function (err, result, fields) {
                    if (!err) {
                        Driver.details(req.user_id, function (response, msg, code) {
                            response = Object.assign({}, response, { token: response.user_device_data.token });
                            callback(response, t('driver_details_added'), 1);                        
                        });
                    }
                    else {
                        callback(null, t('driver_vehicle_added_fails'), 0);
                    }
                });
            }    
        });    
    },

    /* add vehicle owner details */
    add_vehicle_owner_details : function ( req, callback ) {
        var params = {
            driver_id: req.user_id,
            vehicle_id: req.vehicle_id,
            name : req.name,
            country_code : req.country_code ,
            phone : parseInt(req.phone),
            TIN_number : req.TIN_number,
        };
        if(req.NID_number != undefined){params.NID_number = req.NID_number}
        con.query("SELECT id FROM tbl_vehicle_owner WHERE driver_id = '"+req.user_id+"' ", function (err, driver_exist_result, fields) { 
            if(driver_exist_result[0] != undefined) //if Exist then Update Data
            {
                con.query("UPDATE tbl_vehicle_owner SET ? WHERE id = '" + driver_exist_result[0].id + "'", params, function (err, result, fields) {
                    if (!err) {
                        Driver.details(req.user_id, function (response, msg, code) {
                            response = Object.assign({}, response, { token: response.user_device_data.token });
                            callback(response, t('driver_details_added'), 1);                        
                        });
                    }
                    else {
                        callback(null, t('driver_details_added_fails'), 0);
                    }
                });
            }else{
                con.query('INSERT INTO tbl_vehicle_owner SET ?', params, function (err, result, fields) {
                    if (!err) {
                        Driver.details(req.user_id, function (response, msg, code) {
                            response = Object.assign({}, response, { token: response.user_device_data.token });
                            callback(response, t('driver_owner_details_added'), 1);                        
                        });
                    }
                    else {
                        callback(null, t('driver_vehicle_added_fails'), 0);
                    }
                });
            }   
        });    

    },

    /* save and edit vehicle document of driver */
    save_edit_vehicle_documents : function ( req, callback ) {
        let where = "driver_id = '" + req.user_id + "' AND vehicle_id = '" + req.vehicle_id + "'";
        const doc_query = "SELECT * FROM tbl_driver_document where " + where + " ";
        //console.log('doc query >> ', doc_query);
        con.query(doc_query, function (err, docResult, fields) {
            if (err) throw err; //else{console.log('docResult >>', docResult);}
            if (docResult === undefined || docResult.length <= 0) {
                var params = {
                    driver_id: req.user_id,
                    vehicle_id: req.vehicle_id,
                    passport_size_photo : (req.passport_size_photo) ? req.passport_size_photo : '',
                    national_id_card : (req.national_id_card) ? req.national_id_card : '' ,
                    national_id_card_back : (req.national_id_card_back) ? req.national_id_card_back : '' ,
                    driving_licence : (req.driving_licence) ? req.driving_licence : '' ,
                    driver_present_address : (req.driver_present_address) ? req.driver_present_address : '',
                    vehicle_registration_certificate : (req.vehicle_registration_certificate) ? req.vehicle_registration_certificate : ' ',
                    vehicle_insurance : (req.vehicle_insurance) ? req.vehicle_insurance : '' ,
                    tax_token : (req.tax_token) ? req.tax_token : '',
                    plate_number : (req.plate_number) ? req.plate_number : '',
                    company_registration_certificate : (req.company_registration_certificate) ? req.company_registration_certificate : '',
                    company_trade_licence : (req.company_trade_licence) ? req.company_trade_licence : '',
                    company_tin_certificate : (req.company_tin_certificate) ? req.company_tin_certificate : '',
                    fitness_certificate : (req.fitness_certificate) ? req.fitness_certificate : '',
                    reference_nid_pic : (req.reference_nid_pic) ? req.reference_nid_pic : '',
                    residence_electric_bill_pic : (req.residence_electric_bill_pic) ? req.residence_electric_bill_pic : '',
                    other_document : (req.other_document) ? req.other_document : '',
                };
                con.query('INSERT INTO tbl_driver_document SET ?', params, function (err, result, fields) {
                if (!err) {
                        /*For Cycle registration*/
                        if(req.vehicle_id === "38"){
                            let cyclist_where = "driver_id = '" + req.user_id + "' AND vehicle_id = '" + req.vehicle_id + "'";
                            let if_cyclist_exist = "SELECT * FROM tbl_driver_details where " + cyclist_where + " ";
                            //Check if exist cyclist
                            con.query(if_cyclist_exist, function (err, cyclistResult, fields) {
                                if (!err && ( cyclistResult === undefined || cyclistResult.length <= 0 )) {
                                    var user_where = "id = '" + req.user_id + "'";
                                    var details_where = "driver_id = '" + req.user_id + "'";
                                    var params = {
                                        vehicle_id : req.vehicle_id,
                                    };
                                    var driver_details_params = {
                                        driver_id: req.user_id,
                                        vehicle_id: req.vehicle_id,
                                        parcel_ref_address: req.parcel_ref_address,
                                        parcel_ref_contact_number: req.parcel_ref_contact_number,
                                        parcel_ref_name: req.parcel_ref_name,
                                        parcel_ref_nid_number: req.parcel_ref_nid_number,
                                        parcel_ref_relation: req.parcel_ref_relation,
                                        insertdate : dateFormat('yyyy-mm-dd HH:MM:ss'),
                                    };

                                    var driver_vehicle_params = {
                                        driver_id: req.user_id,
                                        vehicle_id: req.vehicle_id,
                                        insertdate : dateFormat('yyyy-mm-dd HH:MM:ss'),
                                    };
                                    con.query("UPDATE tbl_user SET ? WHERE "+user_where, params, function (err, result, fields) {
                                        if(err){
                                            console.log('err in user >>', err);
                                        }
                                    });
                                    con.query('INSERT INTO tbl_driver_details SET ?', driver_details_params, function (err, result, fields) {
                                        if(err){
                                            console.log('err in details >>', err);
                                        }
                                    });
                                    con.query('INSERT INTO tbl_driver_vehicle SET ?', driver_vehicle_params, function (err, result, fields) {
                                        if(err){
                                            console.log('err in vehicle >>', err);
                                        }
                                    });
                                }
                           });
                        }
                        /*For Cycle registration close*/
                        Driver.details(req.user_id, function (response, msg, code) {
                            if (response.is_verified == 'Unverified' || response.is_verified == 'Pending') {
                                const updateParam = {
                                    is_service: 'Off'
                                }
                                const updateServiceOff = "UPDATE tbl_user SET ? WHERE id="+req.user_id;
                                con.query(updateServiceOff, updateParam, (err, result)=>{})
                                response = Object.assign({}, response, { token: response.user_device_data.token });
                                // callback(response, t('text_driver_document_not_verified'), 17);                        
                                callback(response, t('text_driver_document_not_verified'), 1);                        
                            }
                            else {
                                callback(response, t('driver_details_added'), 1);                        
                            }
                        });
                    }
                    else {
                        callback(null, t('driver_vehicle_added_fails'), 0);
                    }
                });  
            }
            else {
                var params = {
                    driver_id: req.user_id,
                    vehicle_id: req.vehicle_id,
                    passport_size_photo : (req.passport_size_photo) ? req.passport_size_photo : docResult[0].passport_size_photo,
                    national_id_card : (req.national_id_card) ? req.national_id_card : docResult[0].national_id_card,
                    national_id_card_back : (req.national_id_card_back) ? req.national_id_card_back : docResult[0].national_id_card_back,
                    driving_licence : (req.driving_licence) ? req.driving_licence : docResult[0].driving_licence,
                    driver_present_address : (req.driver_present_address) ? req.driver_present_address : docResult[0].driver_present_address,
                    vehicle_registration_certificate : (req.vehicle_registration_certificate) ? req.vehicle_registration_certificate : docResult[0].vehicle_registration_certificate,
                    vehicle_insurance : (req.vehicle_insurance) ? req.vehicle_insurance : docResult[0].vehicle_insurance,
                    tax_token : (req.tax_token) ? req.tax_token : docResult[0].tax_token,
                    plate_number : (req.plate_number) ? req.plate_number : docResult[0].plate_number,
                    company_registration_certificate : (req.company_registration_certificate) ? req.company_registration_certificate : docResult[0].company_registration_certificate,
                    company_trade_licence : (req.company_trade_licence) ? req.company_trade_licence : docResult[0].company_trade_licence,
                    company_tin_certificate : (req.company_tin_certificate) ? req.company_tin_certificate : docResult[0].company_tin_certificate,
                    fitness_certificate : (req.fitness_certificate) ? req.fitness_certificate : docResult[0].fitness_certificate,
                    route_permit_certificate : (req.route_permit_certificate) ? req.route_permit_certificate : docResult[0].route_permit_certificate,
                    reference_nid_pic : (req.reference_nid_pic) ? req.reference_nid_pic : docResult[0].reference_nid_pic,
                    residence_electric_bill_pic : (req.residence_electric_bill_pic) ? req.residence_electric_bill_pic : docResult[0].residence_electric_bill_pic,
                    other_document : (req.other_document) ? req.other_document : docResult[0].other_document,
                    status : 'Pending',
                };
                //Now make the Driver Pending to protect further call
                const updateVerifiedQuery = "UPDATE tbl_user SET ? WHERE id = "+req.user_id;
                const updateVerificationParam = {
                    is_service: 'Off',
                    is_verified:"Pending"
                };
                con.query(updateVerifiedQuery, updateVerificationParam, (err, result)=>{});
                con.query("UPDATE tbl_driver_document SET ? WHERE "+where, params, function (err, result, fields) {
                    if (!err) {
                        Driver.details(req.user_id, function (response, msg, code) {
                            if(response.driver_document_data.status == 'Unverified'){
                                response = Object.assign({}, response, { token: response.user_device_data.token });
                                callback(response, t('text_driver_document_goes_to_unverified'), 1);                   
                            }
                            else if (response.is_verified == 'Unverified' || response.is_verified == 'Pending') {
                                response = Object.assign({}, response, { token: response.user_device_data.token });
                                callback(response, t('text_driver_document_not_verified'), 1);                        
                            }
                            else {
                                response = Object.assign({}, response, { token: response.user_device_data.token });
                                callback(response, t('driver_details_added'), 1);                        
                            }

                            //Email to compliance@digitalrideglobal.com
                            const fs = require('fs');
                            const Handlebars = require("handlebars");
                            //Read Email Template
                            fs.readFile('public/email/emailForDocumentUpdate.html', 'utf8', (err, source) => {
                                if (err) throw err;
                                else{                                                        
                                    var template = Handlebars.compile(source);
                                    var data = { 
                                        "DriverName": response.name, 
                                        "DriverId" : response.id
                                    };
                                    var result = template(data);
                                    common.send_email('A driver updated their document.', globals.email_id, result);
                                }
                            });
                            //Finish Email to compliance@digitalrideglobal.com
                        });
                    }
                    else {
                        callback(null, t('driver_vehicle_added_fails'), 0);
                    }
                });  
            }
        });
    },

    /* edit vehicle document of driver */
    edit_vehicle_documents : function(req, callback) {
        var where = "driver_id = '" + req.user_id + "' AND vehicle_id = '" + req.vehicle_id + "'";
        con.query("SELECT * FROM tbl_driver_document where " + where + " ", function (err, docResult, fields) { 
            if (docResult.length >= '0') { 
                var params = {
                    driver_id: req.user_id,
                    vehicle_id: req.vehicle_id,
                    passport_size_photo : (req.passport_size_photo) ? req.passport_size_photo : docResult[0].passport_size_photo,
                    national_id_card : (req.national_id_card) ? req.national_id_card : docResult[0].national_id_card,
                    national_id_card_back : (req.national_id_card_back) ? req.national_id_card_back : docResult[0].national_id_card_back,
                    driving_licence : (req.driving_licence) ? req.driving_licence : docResult[0].driving_licence ,
                    driver_present_address : (req.driver_present_address) ? req.driver_present_address : docResult[0].driver_present_address,
                    vehicle_registration_certificate : (req.vehicle_registration_certificate) ? req.vehicle_registration_certificate : docResult[0].vehicle_registration_certificate,
                    vehicle_insurance : (req.vehicle_insurance) ? req.vehicle_insurance : docResult[0].vehicle_insurance ,
                    tax_token : (req.tax_token) ? req.tax_token : docResult[0].tax_token,
                    plate_number : (req.plate_number) ? req.plate_number : docResult[0].plate_number,
                    company_registration_certificate : (req.company_registration_certificate) ? req.company_registration_certificate : docResult[0].company_registration_certificate,
                    company_trade_licence : (req.company_trade_licence) ? req.company_trade_licence : docResult[0].company_trade_licence,
                    company_tin_certificate : (req.company_tin_certificate) ? req.company_tin_certificate : docResult[0].company_tin_certificate,
                    fitness_certificate : (req.fitness_certificate) ? req.fitness_certificate : docResult[0].fitness_certificate,
                    route_permit_certificate : (req.route_permit_certificate) ? req.route_permit_certificate : docResult[0].route_permit_certificate,
                    reference_nid_pic : (req.reference_nid_pic) ? req.reference_nid_pic : docResult[0].reference_nid_pic,
                    residence_electric_bill_pic : (req.residence_electric_bill_pic) ? req.residence_electric_bill_pic : docResult[0].residence_electric_bill_pic,
                    other_document : (req.other_document) ? req.other_document : docResult[0].other_document,
                    status : 'Unverified'
                };
                con.query("UPDATE tbl_user SET ? WHERE id = '"+req.user_id+"'",{"is_verified":"Pending"});
                con.query("UPDATE tbl_driver_document SET ? WHERE "+where, params, function (err, result, fields) {
                    if (!err) {
                        Driver.details(req.user_id, function (response, msg, code) {
                            if(response.driver_document_data.status == 'Unverified'){
                                response = Object.assign({}, response, { token: response.user_device_data.token });
                                callback(response, t('text_driver_document_goes_to_unverified'), 1);                   
                            }
                            else if (response.is_verified == 'Unverified' || response.is_verified == 'Pending') {
                                response = Object.assign({}, response, { token: response.user_device_data.token });
                                callback(response, t('text_driver_document_not_verified'), 1);                        
                            }
                            else {
                                response = Object.assign({}, response, { token: response.user_device_data.token });
                                callback(response, t('driver_details_added'), 1);                        
                            }
                            //Email to compliance@digitalrideglobal.com
                            const fs = require('fs');
                            const Handlebars = require("handlebars");
                            //Read Email Template
                            fs.readFile('public/email/emailForDocumentUpdate.html', 'utf8', (err, source) => {
                                if (err) throw err;
                                else{                                                        
                                    var template = Handlebars.compile(source);
                                    var data = { 
                                        "DriverName": response.name, 
                                        "DriverId" : response.id
                                    };
                                    var result = template(data);
                                    common.send_email('A driver updated their document.', ' activation@digitalrideglobal.com', result);
                                }
                            });
                            //Finish Email to compliance@digitalrideglobal.com
                        });
                    }
                    else {
                        callback(null, t('driver_vehicle_added_fails'), 0);
                    }
                });
            } 
            else {
                callback(null, t('driver_vehicle_added_fails'), 0);
            }
        });
    },
	
    /* apply_intercity save vehicle document of driver */
    save_intercity_documents : function(req, callback) {
        var where = "driver_id = '" + req.user_id + "'";
        con.query("SELECT * FROM tbl_driver_document where " + where + " ", function (err, docResult, fields) { 
            if (docResult.length > 0) { 
                var params = {
                    vehicle_front_pic : (req.vehicle_front_pic) ? req.vehicle_front_pic : docResult[0].vehicle_front_pic,
                    vehicle_back_pic : (req.vehicle_back_pic) ? req.vehicle_back_pic : docResult[0].vehicle_back_pic ,
                    inside_pic : (req.inside_pic) ? req.inside_pic : docResult[0].inside_pic ,
                    other_intercity_evidence : (req.other_intercity_evidence) ? req.other_intercity_evidence : docResult[0].other_intercity_evidence,
                };
                con.query("UPDATE tbl_driver_document SET ? WHERE "+where, params, function (err, result, fields) {
                    if (!err) {
                        callback(params, t('driver_intercity_document_added'), 1);
                    }
                    else {
                        callback(params, t('driver_intercity_document_not_added'), 2);
                    }
                });
            } 
            else {
                callback(null, t('driver_not_exist'), 0);
            }
        });
    },

    /* Apply Intercity current status  data of Driver Details */
    apply_driver_intercity_current_status : function(userId, callback) {
        let selectDriverEnableIntercityQuery = "SELECT enable_intercity FROM tbl_driver_details AS tdd WHERE tdd.driver_id="+userId;
        con.query(selectDriverEnableIntercityQuery, function (err, result, fields) {
            if (!err) {
                if(result.length > 0){
                    let intercityDocument = "SELECT COUNT(id) AS is_intercity FROM tbl_driver_document WHERE vehicle_front_pic IS NOT NULL AND driver_id= " + userId;
                    con.query(intercityDocument, (err, resultDocument, fields)=>{
                        if(resultDocument.length > 0){
                            let dataArray = [];
                            let data = {
                                is_intercity: resultDocument[0].is_intercity,
                                enable_intercity: result[0].enable_intercity,
                            };
                            dataArray.push(data);
                            callback(dataArray, t('driver_intercity_info_found'), 1);
                        }else{
                            callback(null,t('driver_intercity_info_not_found'), 0 );
                        }

                    })

                }else {
                    callback(null, t('driver_intercity_info_not_found'), 0);
                }
            }else{
                callback(null, 'Something Went Wrong', 2);
            }

        });
    },
    /* Add Bank details */
    add_bank_details : function ( req, callback ) {
        var params = {
            driver_id: req.user_id
        };
        if (req.bank_name != undefined && req.bank_name != '' &&
         req.account_holder_name != undefined && req.account_holder_name != '' &&
         req.account_number != undefined && req.account_number != '' && 
         req.routing_number != undefined && req.routing_number != '') {
            params.bank_name = req.bank_name;
            params.account_holder_name = req.account_holder_name;
            params.account_number = req.account_number;
            params.routing_number = req.routing_number;
        }
        if (req.bkash_account != undefined && req.bkash_account != '') {
            params.bkash_account = req.bkash_account;
        }
        if (req.nagad_account != undefined && req.nagad_account != '') {
            params.nagad_account = req.nagad_account;
        }
        if (req.rocket_account != undefined && req.rocket_account != '') {
            params.rocket_account = req.rocket_account;
        }
        Driver.details(req.user_id, (response, msg, code)=>{
            // if(req.process_type == 'update'){
            if(Object.entries(response.bank_data).length !== 0){
                con.query("UPDATE tbl_bankinfo SET ? WHERE driver_id = '" + req.user_id + "' ", params, function(err,result,fields){
                    if (!err) {
                        Driver.details(req.user_id, function (response, msg, code) {
                            response = Object.assign({}, response, { token: response.user_device_data.token });
                            callback(response, t('driver_details_added'), 1);
                        });
                    }else{
                        callback(null, t('driver_vehicle_added_fails'), 0);
                    }
                });
            }
            // }
        else{
                con.query('INSERT INTO tbl_bankinfo SET ?', params, function (err, result, fields) {
                    if (!err) {
                        Driver.details(req.user_id, function (response, msg, code) {
                            response = Object.assign({}, response, { token: response.user_device_data.token });
                            callback(response, t('driver_details_added'), 1);
                        });
                    }
                    else {
                        callback(null, t('driver_vehicle_added_fails'), 0);
                    }
                });
            }
        })

        
    },

    /* Edit profile */
    edit_profile: function (req, callback) {
        var params = {
            name: req.name,
            email: req.email,
            country_code: req.country_code,
            phone: parseInt(req.phone),
            emergency_country_code: (req.emergency_country_code) ? req.emergency_country_code : '',
            emergency_phone: (req.emergency_phone) ? parseInt(req.emergency_phone) : '',
            house_number : req.house_number,
            location : req.location,
            city : req.city,
            postal_code: (req.postal_code) ? req.postal_code : '',
            latitude : req.latitude,
            longitude : req.longitude,
        };
        if (req.profile_image != undefined && req.profile_image != '') {
            params.profile_image = req.profile_image;
        }
        con.query("UPDATE tbl_user SET ? WHERE id = '" + req.user_id + "' AND user_type='Driver'", params, function (err, result, fields) {
            if (!err) {
                Driver.details(req.user_id,function(response,msg,code){
                    callback(response, t('text_driver_edit_success'), 1);
                });
            }
            else {
                callback(null, t('text_driver_edit_profile_fail'), 0);
            }
        });
    },

    /* Notification list */
    notification_list: function(req,callback){
        con.query("UPDATE tbl_notification SET is_read = 'Read' WHERE receiver_id = '"+req.user_id+"' AND receiver_type = 'Driver'")
        con.query("SELECT n.*,CONCAT('"+globals.CUSTOMER_IMAGE+"',u.profile_image) as customer_image FROM tbl_notification as n JOIN tbl_user as u ON n.sender_id = u.id WHERE n.receiver_id = '"+req.user_id+"' AND receiver_type = 'Driver' ORDER BY n.insertdate DESC LIMIT "+((req.page - 1) * globals.per_page)+","+ globals.per_page +" ", function (err, result, fields) {
            if (!err) {
                if (result[0] != undefined){
                    var unread_messages = '';
                    Driver.count_unread_messages(result[0].receiver_id,function(count_data){ 
                        callback(result,count_data, t('text_notification_list'), '1');
                    });
                }
                else{   
                    callback(null,{unread_messages : '0'}, t('text_empty_notification_list'), '2');
                }
            }
            else {
                callback(null, t('text_user_err'),'0');
            }
        });
    },

    /* count unread messages */ 
    count_unread_messages : function(receiver_id, callback){
        con.query("SELECT COUNT(id) as total_unread_messages FROM tbl_notification where is_read = 'Unread' AND receiver_id = '"+receiver_id+"'", function(err, result, field){
            if(!err){
                if(result.length > 0){
                    callback(result[0].total_unread_messages)
                }else{
                    callback(undefined)
                }
            }else{
                // console.log(err)
                callback(undefined)
            }
        })    
    },

    //check ride status
    check_ride_status: function(user_id, callback) {
        //var previousQuery = "SELECT r.* FROM tbl_ride r WHERE r.driver_id = '" + user_id + "' AND r.status NOT IN('Cancelled','Confirmed','Rejected','Completed','Not_accepted') AND ride_type != 'Later' ORDER BY r.id DESC";
        //var currentQuery = "SELECT r.* FROM tbl_ride r WHERE r.driver_id = '" + user_id + "' AND r.status NOT IN('Cancelled','Confirmed','Rejected','Completed','Not_accepted', 'Fake_Ride') ORDER BY r.id DESC";
        let currentQuery = "SELECT r.id, r.customer_id, r.pickup_address, r.pickup_latitude,"+
        " r.pickup_longitude, r.payment_type, r.dropoff_address, r.dropoff_latitude,"+
        " r.dropoff_longitude, r.status, r.start_datetime, r.updatetime,"+
        " r.amount, r.distance, r.total_time, r.ride_type, r.vehicle_id, r.parcel_pay_by, r.parent_ride_id" +
        " FROM tbl_ride as r WHERE r.driver_id = " + user_id + " AND r.status NOT IN('Cancelled','Confirmed','Rejected','Completed','Not_accepted', 'Fake_Ride') ORDER BY r.id DESC";
        //console.log('query -->', currentQuery);
        con.query(currentQuery, function(err, result, fields) {
            if (!err) {
                if (result[0] != undefined) {
                    if((result.length > 1 || result[0].parent_ride_id >= 0)){
                        let parentParams = {};
                        let paramArr = [];
                        const parentRide = "SELECT * from tbl_ride WHERE id = " + result[0].parent_ride_id;
                        con.query(parentRide, (err, parent) => {
                            parentParams.ride_id =parent[0].id;
                            parentParams.pickup_location = parent[0].pickup_address;
                            parentParams.pickup_latitude =parent[0].pickup_latitude;
                            parentParams.pickup_longitude =parent[0].pickup_longitude;
                            parentParams.payment_type =parent[0].payment_type;
                            parentParams.dropoff_location =parent[0].dropoff_address;
                            parentParams.dropoff_latitude =parent[0].dropoff_latitude;
                            parentParams.dropoff_longitude =parent[0].dropoff_longitude;
                            parentParams.status =parent[0].status;
                            parentParams.start_datetime =parent[0].start_datetime;
                            parentParams.updatetime = parent[0].updatetime;
                            parentParams.fare = parent[0].amount;
                            parentParams.distance = parent[0].distance;
                            parentParams.total_time = parseInt(parent[0].total_time);
                            parentParams.ride_type = parent[0].ride_type;
                            parentParams.vehicle_id = parent[0].vehicle_id;
                            parentParams.parcel_pay_by = parent[0].parcel_pay_by;
                            parentParams.parent_ride_id = parent[0].parent_ride_id;

                            Driver.get_customer_detail(parent[0].customer_id, function(customer_detail) {
                                parentParams.customer_id = customer_detail.id;
                                parentParams.customer_name = customer_detail.name;
                                parentParams.customer_image = customer_detail.profile_image;
                                paramArr.push(parentParams);
                                const selectGroupRides = "SELECT * FROM tbl_ride WHERE parent_ride_id = " + parent[0].id
                                con.query(selectGroupRides, (err, groupRides)=>{
                                    if(!err){
                                        if(groupRides.length > 0){
                                                groupRides.map(group => {
                                                    let groupParams = {};
                                                    groupParams.ride_id = group.id;
                                                    groupParams.pickup_location = group.pickup_address;
                                                    groupParams.pickup_latitude = group.pickup_latitude;
                                                    groupParams.pickup_longitude = group.pickup_longitude;
                                                    groupParams.payment_type = group.payment_type;
                                                    groupParams.dropoff_location = group.dropoff_address;
                                                    groupParams.dropoff_latitude = group.dropoff_latitude;
                                                    groupParams.dropoff_longitude = group.dropoff_longitude;
                                                    groupParams.status = group.status;
                                                    groupParams.start_datetime = group.start_datetime;
                                                    groupParams.updatetime = group.updatetime;
                                                    groupParams.fare = group.amount;
                                                    groupParams.distance = group.distance;
                                                    groupParams.total_time = parseInt(group.total_time);
                                                    groupParams.ride_type = group.ride_type;
                                                    groupParams.vehicle_id = group.vehicle_id;
                                                    groupParams.parcel_pay_by = group.parcel_pay_by;
                                                    groupParams.parent_ride_id = group.parent_ride_id;
                                                    Driver.get_customer_detail(group.customer_id, function(customer_detail) {
                                                        groupParams.customer_id = customer_detail.id;
                                                        groupParams.customer_name = customer_detail.name;
                                                        groupParams.customer_image = customer_detail.profile_image;

                                                    paramArr.push(groupParams);
                                                    if((groupRides.length + 1)=== paramArr.length){
                                                        callback({multiple_request: paramArr}, t('text_ride_details_found'), '1');
                                                    }
                                                })
                                            })
                                        }
                                    }

                                })

                            })

                        });

                    }
                    else{
                        var params = {}
                        params.ride_id =result[0].id;
                        params.pickup_location =result[0].pickup_address;
                        params.pickup_latitude =result[0].pickup_latitude;
                        params.pickup_longitude =result[0].pickup_longitude;
                        params.payment_type =result[0].payment_type;
                        params.dropoff_location =result[0].dropoff_address;
                        params.dropoff_latitude =result[0].dropoff_latitude;
                        params.dropoff_longitude =result[0].dropoff_longitude;
                        params.status =result[0].status;
                        params.start_datetime =result[0].start_datetime;
                        params.updatetime = result[0].updatetime;
                        params.fare = result[0].amount;
                        params.distance = result[0].distance;
                        params.total_time = parseInt(result[0].total_time);
                        params.ride_type = result[0].ride_type;
                        params.vehicle_id = result[0].vehicle_id;
                        params.parcel_pay_by = result[0].parcel_pay_by;
                        params.parent_ride_id = result[0].parent_ride_id;

                        //get driver details
                        Driver.get_customer_detail(result[0].customer_id, function(customer_detail) {
                            params.customer_id = customer_detail.id;
                            params.customer_name = customer_detail.name;
                            params.customer_image = customer_detail.profile_image;
                            callback(params, t('text_ride_details_found'), '1');

                        })
                    }

                } else {
                    callback(null, t('text_ride_details_not_found'), '2');
                }
            } else {
                callback(null, t('text_user_err'), '0');
            }
        });
    },

    //add rate data
    add_rate: function(req, callback) {
        var params = {
            customer_id: req.customer_id,
            driver_id: req.user_id,
            ride_id: req.ride_id,
            rate_to: "Customer",
            rate: req.rate,
        };
        if (req.review != undefined) {
            params['review'] = req.review
        }

        /*Ride target Achivement Block*/
        var today_datetime = dateFormat('yyyy-mm-dd HH:MM:ss');
        con.query("CALL rideTargetBonusByUserId("+req.user_id+", '"+today_datetime+"', @id, @numberOfRideQuantity, @rideAmountValue, @promotionValue)", function(err, rideTargetResult, fields){
            if (!err) {
                //console.log(rideTargetResult[0]);
                //console.log(rideTargetResult[0][0].targetId);
                var rideTargetId = rideTargetResult[0][0].targetId;
                if(rideTargetId != null){
                    // ride amount
                    con.query("SELECT * FROM tbl_ride WHERE id = '" + req.ride_id + "' ", function (err, rideResult, fields){
                        var resRide = rideResult[0];
                        if (resRide != undefined) {
                            var isExistquery = "SELECT id, achive_no_of_ride, achive_ride_amount FROM tbl_ride_target_achivement WHERE target_id = "+rideTargetId+" AND driver_id = "+req.user_id+"";
                            con.query(isExistquery, function(err, rideTargetAchive, fields){
                                //console.log('rideTargetAchive', rideTargetAchive);
                                if(!err){
                                    var params = {
                                        "target_id" : rideTargetId,
                                        "driver_id" : req.user_id,
                                        "no_of_ride" : rideTargetResult[0][0].numberOfRideQuantity,
                                        "ride_amount" : rideTargetResult[0][0].rideAmountValue,
                                        "promotion_value" : rideTargetResult[0][0].promotionValue,
                                        //"status" : rideTargetResult[0][0].status,
                                    }
                                    if(rideTargetAchive.length <= 0){
                                        //if not exist
                                        params.achive_no_of_ride = parseInt(1);
                                        params.achive_ride_amount = parseFloat(resRide.amount);
                                        params.status = 'Active';
        
                                        con.query('INSERT INTO tbl_ride_target_achivement SET ?', params);
                                    }else{
                                        //if exist then update
                                        params.achive_no_of_ride = parseInt (rideTargetAchive[0].achive_no_of_ride) + parseInt(1);
                                        params.achive_ride_amount = parseFloat (rideTargetAchive[0].achive_ride_amount) + parseFloat(resRide.amount);
                                        //params.status = rideTargetAchive[0].status;

                                        con.query("UPDATE tbl_ride_target_achivement SET ? WHERE id = '" + rideTargetAchive[0].id + "' ", params);
                                    }
                                }
                            });
                        }
                    });        
                }
            }
        });
        /*Ride target Achivement Block Finish*/

        /* Referral Bonus Calculation*/
        //1. Now check for referrad by some one
        con.query('SELECT user_id FROM tbl_referral_use WHERE user_id = '+req.user_id+'', function(err, driverExist, fields) { 
            if (!err) {
                if(driverExist.length > 0 && driverExist[0].user_id == req.user_id){
                    //2. Now select ride amount from tbl_ride
                    var rideAmountQuery = 'SELECT amount FROM tbl_ride WHERE id = '+req.ride_id+'';
                    con.query(rideAmountQuery, function(err, ride_result, fields) { 
                        if (!err) {
                            //3. Now Update referral amount and 
                            var query = "UPDATE tbl_referral_use SET current_ride_amount = current_ride_amount + "+ride_result[0].amount+" , current_no_of_ride = current_no_of_ride + 1 WHERE user_id = '" + req.user_id + "'";
                            con.query(query);
                        }
                    });
                }
            } 
        });
        /* Referral Bonus Calculation Finish*/

        /*Start review for particular Ride*/
        con.query('INSERT INTO tbl_rate_review SET ?', params, function(err, result, fields) {
            if (!err) {
                con.query('SELECT  CAST(AVG(rate) as decimal(18,2)) as rate from tbl_rate_review where customer_id = "' + req.customer_id + '" AND rate_to = "Customer"', function(err, rate, fields) { 
                    con.query("UPDATE tbl_user SET ? WHERE id = '" + req.customer_id + "' ", {rating : rate[0].rate}, function (err, result, fields) {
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
        /*Finish review for particular Ride*/
    },

    /* Add Device Info */
    add_device_info: async function (req, user_id, user_name,loginOrSignUp, callback) {
        // con.query("DELETE FROM tbl_user_device WHERE user_id = '" + user_id + "'", function (err, result, fields) {
            var token = await randomHash.sha256("base64urlsafe");
            var params = {
                user_id: user_id,
                user_type: 'Driver',
                token: token,
                device_type: (req.device_type) ? req.device_type : '',
                device_token: (req.device_token) ? req.device_token : '',
                os_version: (req.os_version) ? req.os_version : '' ,
                device_name: (req.device_name) ? req.device_name : '',
                model_name: (req.device_model) ? req.device_model : '',
                api_version:"v1"
            };
            if (req.ip != undefined && req.ip != '') {
                params.ip = req.ip;
            }
            if (req.uuid != undefined && req.uuid != '') {
                params.uuid = req.uuid;
            }
            if(loginOrSignUp==='sign_up'){
                con.query('INSERT INTO tbl_user_device SET ? ', params, async function (err, result, fields) {
                    if(!err){
                        const redisTokenParam = {
                            user_id: params.user_id,
                            token: params.token,
                            name: user_name,
                            uuid: params.uuid
                        };
                        const parseRedisTokenParam = JSON.stringify(redisTokenParam);
                        await Client.set(params.token, parseRedisTokenParam);
                        callback(params.token);
                    }else{
                        callback(null, "Insert Token Failed", 2);
                    }
                });
            }else{
                const updateQuery = "UPDATE tbl_user_device SET ? WHERE user_id="+user_id;
                const selectToken = "SELECT token FROM tbl_user_device WHERE user_id="+user_id;
                con.query(selectToken, (err, token)=>{
                    if(!err){
                        if(token.length > 0){
                            con.query(updateQuery, params, async (err, result) => {
                                if(!err){
                                    const redisTokenParam = {
                                        user_id: params.user_id,
                                        token: params.token,
                                        name: user_name,
                                        uuid: params.uuid
                                    };
                                    const parseRedisTokenParam = JSON.stringify(redisTokenParam);
                                    if(token.length > 0){
                                        const tokenRedis = await Client.get(token[0].token);
                                        if(tokenRedis){
                                            await Client.del(token[0].token);
                                        }
                                    }
                                    await Client.set(params.token, parseRedisTokenParam);
                                    common.prepare_notification({
                                        sender_id: 0,
                                        receiver_id: user_id,
                                        msg: req.device_token,
                                        tag: 'login',
                                        title: 'Login User',
                                        add_notification: 0,
                                        sender_type: "Admin",
                                        receiver_type: "Driver",
                                    });
                                    callback(params.token);
                                }
                            });
                        }else{
                            callback(null, "Token not Found", 2)
                        }
                    }
                })
            }
        // });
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
            }
            else {
                callback(null, t('contact_us_added_fails'), 0);
            }
        });
    },
    
    /* accept_request */
    accept_request : function(req, callback){
        const selectRideQuery = "SELECT * FROM tbl_ride WHERE id =" + req.ride_id + " AND driver_id = '" + req.user_id + "' ";
        con.query(selectRideQuery, function (err, result, fields){
            if (result.length > 0) {
                const resRide = result[0];
                    if (resRide.status === 'Pending' || resRide.status === 'Directcall_pending') {
                        Driver.update_vehicle_details(req, function(vehicle_data){
                            Driver.get_driver_name(req.user_id, function(name,fleet_id){
                                //prepare and send push notification to driver
                                common.prepare_notification({sender_id: resRide.driver_id,receiver_id: resRide.customer_id , action_id: resRide.id, msg: t('push_ride_request_accept',{field : name}), tag: 'RideAccepted', title: 'Ride Accept',add_notification : 1,sender_type:"Driver", receiver_type:"Customer",title: 'Accepted',status: 'Accepted',field:name})

                                var currentTime=dateFormat('yyyy-mm-dd HH:MM:ss');
                                //add order request
                                if(resRide.status === 'Pending'){
                                    const selectChildRides = "SELECT id FROM tbl_ride WHERE parent_ride_id = " + resRide.id;
                                    con.query(selectChildRides, (err, childRides) => {
                                        console.log('selectChildRides------>', selectChildRides);
                                        if(childRides.length > 0){
                                            childRides.map( childRide => {
                                                const updateParam = {
                                                    status: 'Accepted',
                                                    accepted_at :currentTime,
                                                    driver_id: req.user_id
                                                }
                                                const updateAcceptChildParam = "UPDATE tbl_ride  SET ?  WHERE id= "+childRide.id+" AND status= 'Pending'";
                                                con.query(updateAcceptChildParam, updateParam, function(err){
                                                });
                                            })
                                        }
                                    })
                                    con.query('UPDATE tbl_ride  SET ?  WHERE id=? AND status=? AND driver_id=?', [{ fleet_id: fleet_id, status: 'Accepted', accepted_at :currentTime }, req.ride_id, 'Pending', req.user_id],function(err){
                                        //update driver status as free
                                        con.query('UPDATE tbl_ride_queue  SET ?  WHERE ride_id=? AND status=? AND driver_id=?', [{ status: 'Assigned', assigned_at :currentTime  }, req.ride_id, 'Pending', req.user_id],function(err){
                                            callback(null, t('text_ride_accepted'), 1);
                                        });
                                    });



                                } else{
                                    const selectChildRides = "SELECT id FROM tbl_ride WHERE parent_ride_id = " + resRide.id;
                                    con.query(selectChildRides, (err, childRides) => {
                                        if(childRides.length > 0){
                                            childRides.map( childRide => {
                                                con.query('UPDATE tbl_ride  SET ?  WHERE id=? AND status=? AND driver_id=?', [{ fleet_id: fleet_id, status: 'Accepted', accepted_at :currentTime }, childRide.id, 'Directcall_pending', req.user_id],function(err){
                                                    //update driver status as free
                                                    con.query('UPDATE tbl_ride_queue  SET ?  WHERE ride_id=? AND status=? AND driver_id=?', [{ status: 'Assigned', assigned_at :currentTime  }, childRide.id, 'Pending', req.user_id],function(err){
                                                    });
                                                });
                                            })
                                        }
                                    })
                                    con.query('UPDATE tbl_ride  SET ?  WHERE id=? AND status=? AND driver_id=?', [{ fleet_id: fleet_id, status: 'Accepted', accepted_at :currentTime }, resRide.id, 'Directcall_pending', req.user_id],function(err){
                                        //update driver status as free
                                        con.query('UPDATE tbl_ride_queue  SET ?  WHERE ride_id=? AND status=? AND driver_id=?', [{ status: 'Assigned', assigned_at :currentTime  }, resRide.id, 'Pending', req.user_id],function(err){
                                        });
                                    });

                                    callback(null, t('text_ride_accepted'), 1);
                                }
                            })
                        });
                    }
                    else if (resRide.status == 'Accepted') {
                        callback(null, t('text_ride_already_accepted'), 0);
                    }
                    else if (resRide.status == 'Arrived') {
                        callback(null, t('text_ride_already_arrived'), 0);
                    }
                    else if (resRide.status == 'Started') {
                        callback(null, t('text_ride_already_started'), 0);
                    }
                    else if (resRide.status == 'Completed') {
                        callback(null, t('text_ride_already_completed'), 0);
                    }
                    else if (resRide.status == 'Cancelled') {
                        callback(null, t('text_ride_already_cancelled'), 0);
                    }
            }
            else {
                callback(null, t('text_ride_not_avail'), 2);
            }
        });
    },

    /* arrived_request */
    arrived_request : function(req, callback){
        con.query("SELECT * FROM tbl_ride WHERE id = '" + req.ride_id + "' AND driver_id = '" + req.user_id + "' ", function (err, result, fields) {
            var resRide = result[0];
            if (resRide != undefined) {
                if (resRide.driver_id != req.user_id) {
                    callback(null, t('text_ride_not_assignedtodriver'), 0);
                }
                else if (resRide.status == 'Arrived') {
                    callback(null, t('text_ride_already_arrived'), 0);
                }
                else if (resRide.status == 'Started') {
                    callback(null, t('text_ride_already_started'), 0);
                }
                else if (resRide.status == 'Completed') {
                    callback(null, t('text_ride_already_completed'), 0);
                }
                else if (resRide.status == 'Cancelled') {
                    callback(null, t('text_ride_already_cancelled'), 0);
                }
                else if (resRide.status != 'Accepted') {
                    callback(null, t('text_ride_before_accept'), 0);
                }
                else {
                    Driver.get_driver_name(req.user_id, function(name,fleet_id){
                        //prepare and send push notification to driver
                        common.prepare_notification({sender_id: resRide.driver_id,receiver_id: resRide.customer_id , action_id: resRide.id, msg: t('push_ride_driver_arrived',{field : name}), tag: 'RideArrived', title: 'Ride Arrived',add_notification : 1,sender_type:"Driver", receiver_type:"Customer",title: 'Arrived',status: 'Arrived',field:name})
                        
                        var currentTime=dateFormat('yyyy-mm-dd HH:MM:ss');

                        const selectChildRides = "SELECT id FROM tbl_ride WHERE parent_ride_id = " + resRide.id;
                        con.query(selectChildRides, (err, childRides) => {
                            if(childRides.length > 0){
                                childRides.map( childRide => {
                                    con.query('UPDATE tbl_ride  SET ?  WHERE id=? AND status=? AND driver_id=?', [{ status: 'Arrived', arrived_at :currentTime }, childRide.id, 'Accepted', req.user_id],function(err){});
                                })
                            }
                        })
                        //add order request
                        con.query('UPDATE tbl_ride  SET ?  WHERE id=? AND status=? AND driver_id=?', [{ status: 'Arrived', arrived_at :currentTime }, req.ride_id, 'Accepted', req.user_id],function(err){
                            //update driver status as free
                            callback(null, t('text_ride_arrived'), 1);
                        });
                    })   
                }
            }
            else {
                callback(null, t('text_ride_not_avail'), 2);
            }
        });
    },

    /* start_request */
    start_request : function(req, callback){
        con.query("SELECT * FROM tbl_ride WHERE id =" + req.ride_id + " AND driver_id = '" + req.user_id + "' ", function (err, result, fields) {
            if (result.length > 0) {
                const resRide = result[0];
                    if (resRide.driver_id != req.user_id) {
                        callback(null, t('text_ride_not_assignedtodriver'), 0);
                    }
                    else if (resRide.status == 'Started') {
                        callback(null, t('text_ride_already_started'), 0);
                    }
                    else if (resRide.status == 'Completed') {
                        callback(null, t('text_ride_already_completed'), 0);
                    }
                    else if (resRide.status == 'Cancelled') {
                        callback(null, t('text_ride_already_cancelled'), 0);
                    }
                    else if (resRide.status != 'Arrived') {
                        callback(null, t('text_ride_before_reach_pickup'), 0);
                    }
                    else {
                        Driver.get_driver_name(req.user_id, function(name,fleet_id){
                            //prepare and send push notification to driver
                            common.prepare_notification({sender_id: resRide.driver_id,receiver_id: resRide.customer_id , action_id: resRide.id, msg: t('push_ride_start',{field : name}), tag: 'RideStarted', title: 'Ride Started',add_notification : 1,sender_type:"Driver", receiver_type:"Customer",title: 'Started',status: 'Started',field:name})

                            var actual_pickup_address = actual_pickup_latitude = actual_pickup_longitude = "";
                            if(req.actual_pickup_address != undefined && req.actual_pickup_address != ''){
                                actual_pickup_address = req.actual_pickup_address;
                            }
                            if(req.actual_pickup_latitude != undefined && req.actual_pickup_latitude != ''){
                                actual_pickup_latitude = req.actual_pickup_latitude;
                            }
                            if(req.actual_pickup_longitude != undefined && req.actual_pickup_longitude != ''){
                                actual_pickup_longitude = req.actual_pickup_longitude;
                            }

                            var currentTime=dateFormat('yyyy-mm-dd HH:MM:ss');
                            //add order request
                            const selectChildRides = "SELECT id FROM tbl_ride WHERE parent_ride_id = " + resRide.id;
                            con.query(selectChildRides, (err, childRides) => {
                                if(childRides.length > 0){
                                    childRides.map( childRide => {
                                        con.query('UPDATE tbl_ride  SET ?  WHERE id=? AND status=? AND driver_id=?', [{ status: 'Started', started_at :currentTime, actual_pickup_address: actual_pickup_address, actual_pickup_latitude: actual_pickup_latitude, actual_pickup_longitude: actual_pickup_longitude }, childRide.id, 'Arrived', req.user_id],function(err){
                                            //update driver status as free
                                        });
                                    })
                                }
                            })
                            con.query('UPDATE tbl_ride  SET ?  WHERE id=? AND status=? AND driver_id=?', [{ status: 'Started', started_at :currentTime, actual_pickup_address: actual_pickup_address, actual_pickup_latitude: actual_pickup_latitude, actual_pickup_longitude: actual_pickup_longitude }, resRide.id, 'Arrived', req.user_id],function(err){
                                //update driver status as free
                                callback(null, t('text_start_ride_success'), 1);
                            });

                        })
                    }
            }
            else {
                callback(null, t('text_ride_not_avail'), 2);
            }
        });
    },

    /* reject_request */
    reject_request : function(req, callback){
        con.query("SELECT * FROM tbl_ride WHERE id = " + req.ride_id, function (err, result, fields){
            if (result.length > 0) {
                const resRide = result[0];
                    if (resRide.status === 'Pending'|| resRide.status === 'Directcall_pending') {
                        Driver.get_driver_name(req.user_id, function(name,fleet_id){
                            //prepare and send push notification to driver
                            // common.prepare_notification({sender_id: resRide.driver_id,receiver_id: resRide.customer_id , action_id: resRide.id, msg: t('push_ride_request_reject',{field : name}), tag: 'RideRejected', title: 'Ride Reject',add_notification : 1,sender_type:"Driver", receiver_type:"Customer",title: 'Rejected',status: 'Rejected',field:name})

                            var currentTime=dateFormat('yyyy-mm-dd HH:MM:ss');

                            //add order request
                            // con.query("DELETE FROM tbl_usedpromocode WHERE user_id = '" + resRide.customer_id + "' AND promocode_id='" + resRide.promocode_id+ "'",function(err, result, fields) { });

                            // con.query('UPDATE tbl_promocode SET count = count + 1 WHERE id = "' + resRide.promocode_id + '');
                            //     var promocode_params = {
                            //         'status' : 'Verified'
                            //     }
                            // con.query('UPDATE tbl_promocode_request  SET ?  WHERE user_id=? AND name=? AND promocodetype=?', [promocode_params, resRide.customer_id, resRide.promocode_name, resRide.promocode_type],function(err){ });

                            // con.query('UPDATE tbl_ride  SET ?  WHERE id=? AND status=? AND driver_id=?', [{ status: 'Pending'}, req.ride_id, 'Pending', req.user_id],function(err){
                            if(resRide.status === 'Directcall_pending'){
                                common.prepare_notification(
                                    {
                                        sender_id: req.user_id,
                                        receiver_id: resRide.customer_id,
                                        action_id: resRide.id,
                                        msg: t('push_ride_request_reject', {field : name}),
                                        tag: 'RideRejected',
                                        title: 'Ride Reject',
                                        add_notification : 1,
                                        sender_type:"Driver",
                                        receiver_type:"Customer",
                                        title: 'Rejected',
                                        status: 'Rejected',
                                        field:name
                                    });
                                const selectChildRides = "SELECT id FROM tbl_ride WHERE parent_ride_id = " + resRide.id;
                                con.query(selectChildRides, (err, childRides) => {
                                    if(childRides.length > 0){
                                        childRides.map( childRide => {
                                            con.query('UPDATE tbl_ride  SET ?  WHERE id=? AND status=?', [{ fleet_id: fleet_id, status: 'Rejected', rejected_at :currentTime }, childRide.id, 'Directcall_pending'],function(err){});
                                        })
                                    }
                                })
                                con.query('UPDATE tbl_ride   SET ?  WHERE id=? AND status=?', [{ fleet_id: fleet_id, status: 'Rejected', rejected_at :currentTime }, resRide.id, 'Directcall_pending'],function(err){
                                    if(!err){
                                        con.query('UPDATE tbl_user  SET ?  WHERE id=?', [{ is_free: 'Free'}, req.user_id],function(err){
                                            callback(null, t('text_ride_rejected'), 1);
                                        });
                                    }
                                });
                            } else{
                                //update ride

                                //update ride_queue
                                const selectChildRides = "SELECT id FROM tbl_ride WHERE parent_ride_id = " + resRide.id;
                                con.query(selectChildRides, (err, childRides) => {
                                    if(childRides.length > 0){
                                        childRides.map( childRide => {
                                            con.query('UPDATE tbl_ride_queue  SET ?  WHERE ride_id=? AND status=?', [{ status: 'Rejected', rejected_at :currentTime }, childRide.id, 'Pending'],function(err){});
                                        })
                                    }
                                })
                                con.query('UPDATE tbl_ride_queue  SET ?  WHERE ride_id=? AND status=?', [{ status: 'Rejected', rejected_at: currentTime }, resRide.id, 'Pending'],function(err){

                                    //update driver status as free
                                    con.query('UPDATE tbl_user  SET ?  WHERE id=?', [{ is_free: 'Free'}, req.user_id],function(err){
                                        // customer.send_next_near_driver(req.ride_id, function(order_status, msg,code){ }
                                        callback(null, t('text_ride_rejected'), 1);
                                    });
                                });
                            }
                        })
                    }
                    else if (resRide.status == 'Accepted') {
                        callback(null, t('text_ride_already_accepted'), 0);
                    }
                    else if (resRide.status == 'Arrived') {
                        callback(null, t('text_ride_already_arrived'), 0);
                    }
                    else if (resRide.status == 'Started') {
                        callback(null, t('text_ride_already_started'), 0);
                    }
                    else if (resRide.status == 'Completed') {
                        callback(null, t('text_ride_already_completed'), 0);
                    }
                    else if (resRide.status == 'Cancelled') {
                        callback(null, t('text_ride_already_cancelled'), 0);
                    }
            }
            else {
                callback(null, t('text_ride_not_avail'), 2);
            }
        });
    },  

    /* complete_request */  
    complete_request : function(req, callback) {
        //console.log('req >>>', req);
        con.query("SELECT * FROM tbl_ride WHERE id = '" + req.ride_id + "' AND driver_id = '" + req.user_id + "' ", function (err, result, fields){
            var resRide = result[0];
            let withinDhaka;
            if (resRide.status == 'Completed') {
                callback(null, t('text_ride_already_completed'), 0);
            }
            else if (resRide.status == 'Cancelled') {
                callback(null, t('text_ride_already_cancelled'), 0);
            }
            else if (resRide.status != 'Started') {
                callback(null, t('text_ride_dropoff_not_started'), 0);
            }
            else {
                if(resRide.is_direct_booking === 'Yes'){
                    /*
                    Driver ref Customer : D 2 C (direct booking for new customer by driver)
                    if the new customer registered with a driver's ref code and upon completed
                    first ride with the same driver then the driver wallet +=bike?30p:50p
                     */
                    const selectDirectBookingForRide = "SELECT COUNT(is_direct_booking) AS directBookingCounter FROM tbl_ride WHERE customer_id="+resRide.customer_id+" AND is_direct_booking='Yes'";
                    con.query(selectDirectBookingForRide, (err, result)=>{
                        if(!err){
                            if(result[0].directBookingCounter === 1){
                                const selectReferralUserDriver = "SELECT * FROM tbl_referral_use WHERE user_type='Customer' AND user_id="+resRide.customer_id+" AND referral_user="+ resRide.driver_id;
                                con.query(selectReferralUserDriver, (err, referralDriver)=>{
                                    if(referralDriver.length > 0){
                                        const selectDriverWallet = "SELECT wallet from tbl_user where id="+referralDriver[0].referral_user;
                                        con.query(selectDriverWallet, (err, driverWallet)=>{
                                            let driverCurrentWallet = driverWallet[0].wallet;
                                            let driverAmount = 0;
                                            common.get_vehicle(resRide.vehicle_id, function (vehicle_result) {
                                                if(vehicle_result){
                                                    if (vehicle_result.vehicle_type === 'Bike') driverAmount = 30;
                                                    if (vehicle_result.vehicle_type === 'Car') driverAmount = 50;
                                                }
                                                driverCurrentWallet += driverAmount;
                                                const updateDriverWallet = "UPDATE tbl_user SET ? WHERE id="+referralDriver[0].referral_user;
                                                con.query(updateDriverWallet, {wallet: parseFloat(driverCurrentWallet).toFixed(2)},(err, result)=>{});
                                                const insertParam = {
                                                    driver_id: resRide.driver_id,
                                                    ride_id: resRide.id,
                                                    amount: driverAmount,
                                                    description: 'Referral bonus',
                                                    status: 'Referral',
                                                    type: 'Credited',
                                                    campaign_id: 1,
                                                    currentdate: dateFormat('yyyy-mm-dd'),
                                                    insertdate: dateFormat('yyyy-mm-dd HH:MM:ss')
                                                }
                                                const insertWalletHistory = "INSERT INTO tbl_wallet SET ?";
                                                con.query(insertWalletHistory, insertParam, (err, wallet) => {});
                                            });
                                        })
                                    }
                                })
                            }
                        }
                    })
                }
                //For Parcel Delivery : get_nearby_driver function:
                //if(resRide.vehicle_id == 31){resRide.vehicle_id = 23}
                //Parcel Delivery condition close
                common.get_vehicle(resRide.vehicle_id, function(vehicle_result){   
                    var attribute_value = '';
                    if (vehicle_result.vehicle_type == 'Car') {
                        attribute_value = 'car_distance_data';
                        withinDhaka = common.intercity_check_for_car(req.dropoff_longitude, req.dropoff_latitude);
                    }
                    else if (vehicle_result.vehicle_type == 'Bike') {
                        attribute_value = 'bike_distance_data';
                    }
                    else if (vehicle_result.vehicle_type == 'Micro bus') {
                        attribute_value = 'microbus_distance_data';   
                    }
                    else if (vehicle_result.vehicle_type == 'CNG') {
                        attribute_value = 'cng_distance_data';
                    }
                    else if (vehicle_result.vehicle_type == 'Ambulance') {
                        attribute_value = 'ambulance_distance_data';
                    }else if (vehicle_result.vehicle_type == 'Cycle') {
                        attribute_value = 'cycle_distance_data';
                    }

                    if(withinDhaka===0){
                        const selectIntercity = "SELECT * FROM tbl_fare_with_time WHERE intercity_fare='yes' AND vehicle_id=10 AND start_time <='"+dateFormat(resRide.accepted_at, 'HH:MM:ss')+"' AND end_time >='"+dateFormat(resRide.accepted_at, 'HH:MM:ss')+"'";
                        con.query(selectIntercity, (err, resultIntercity, fields)=>{
                                resRide.is_intercity = 'yes';
                                resRide.base_fare = resultIntercity[0].base_fare;
                                resRide.rate_per_km = resultIntercity[0].rate_per_km;
                                resRide.rate_per_min = resultIntercity[0].rate_per_min;
                                resRide.minimum_fare = resultIntercity[0].minimum_fare;
                                resRide.cancellation = resultIntercity[0].cancellation;
                            } );
                    }
                    //No need again read from settings
                    //common.get_settings(attribute_value, function(settings_result){
                        //var setting_data = JSON.parse(settings_result.attribute_value);
                    //Close No need again read from settings    
                        Driver.get_fleet_details(resRide.fleet_id, function(total_percent){
                            var owner_percent = fleet_percent = driver_percent = 0;
                            owner_percent = resRide.owner_percent;//setting_data.owner_percent;
                            driver_percent = resRide.driver_percent;//(100 - owner_percent);
                            /*First 10 Ride 100 percent For Driver
                            let numberOfRideQueryWithInPeriod = "SELECT COUNT(tr.id) AS no_of_ride, ADDDATE(tu.insertdate, 30) AS afterInsertDate FROM tbl_ride AS tr"+
                                        " LEFT JOIN tbl_user AS tu ON tr.driver_id = tu.id"+
                                        " WHERE tr.driver_id = '" + req.user_id + "'"+ 
                                        " AND tr.status IN ('Completed', 'Confirmed');";
                                        //" AND tr.insertdate BETWEEN tu.insertdate AND ADDDATE(tu.insertdate, 30)";
                            //console.log('numberOfRideQueryWithInPeriod >> ', numberOfRideQueryWithInPeriod);
                            con.query(numberOfRideQueryWithInPeriod, function (err2, countresult, fields){
                                if(!err2) {
                                    var countRide = countresult[0];
                                    // dateFormat('yyyy-mm-dd HH:MM:ss') <= dateFormat(countRide.afterInsertDate,'yyyy-mm-dd HH:MM:ss') &&
                                    if( countRide.no_of_ride < 10) //Count start from zero(0)
                                    {
                                        //console.log('countRide.no_of_ride >> ', countRide.no_of_ride);
                                        driver_percent = 100;
                                        owner_percent = 0;
                                    }
                                }
                                 First 10 Ride Driver percent free close */

                                //find driver params
                                let param = {
                                    pickup_latitude: resRide.pickup_latitude,
                                    pickup_longitude: resRide.pickup_longitude,
                                    dropoff_latitude: req.dropoff_latitude,
                                    dropoff_longitude: req.dropoff_longitude,
                                    vehicle_id : resRide.vehicle_id,
                                }

                                if(resRide.parcel_reciver_phone != undefined){
                                    param.parcel_reciver_phone = resRide.parcel_reciver_phone;
                                }

                                if(resRide.actual_pickup_latitude != "" && resRide.actual_pickup_longitude != ""){
                                    param.pickup_latitude = resRide.actual_pickup_latitude;
                                    param.pickup_longitude = resRide.actual_pickup_longitude;
                                }
                                const selectWalletOfCustomer = "SELECT wallet FROM tbl_user WHERE id="+resRide.customer_id;
                                con.query(selectWalletOfCustomer, (err, walletCustomer)=>{
                                    let walletPoint = walletCustomer[0].wallet;
                                    let updatedWallet = walletPoint;
                                    let customerWallet = walletPoint;
                                    common.get_google_matrix(param,resRide.id,function(estimationresult){
                                        //let diffDistance=(((estimationresult.distanceValue)/1000) - resRide.distance).toFixed(2); //No need to check diffrence
                                        var total_distance = total_time = tot_amount  = total_amount = doctor_fee = 0;
                                        var actual_destination = '';
                                        //get Travel Time When Started and Finising
                                        //Call get trip duration
                                        var end_datetime = dateFormat('yyyy-mm-dd HH:MM:ss');
                                        var startTime =  moment(resRide.started_at).format('YYYY-MM-DD HH:mm:ss');
                                        var diff = moment.duration(moment(end_datetime).diff(moment(startTime)));
                                        let diffTotnEst = (diff.asMinutes()-resRide.total_time);
                                        let extraTime = 0;
                                        var total_time =  Math.round(diff.asMinutes());
                                        if(diffTotnEst > 0) {
                                            extraTime = (diffTotnEst * 0.35);
                                            total_time = Math.round(resRide.total_time + extraTime);
                                        }
                                        //var diffdistance = 6371 * Math.acos( Math.cos( (Math.PI/180)*(req.dropoff_latitude) ) * Math.cos( (Math.PI/180)*( resRide.dropoff_latitude ) ) * Math.cos( (Math.PI/180)*( resRide.dropoff_longitude ) - (Math.PI/180)*(req.dropoff_longitude) ) + Math.sin( (Math.PI/180)*(req.dropoff_latitude) )  * Math.sin( (Math.PI/180)*( resRide.dropoff_latitude ) ) );
                                        // for checking static distance var diffdistance = Number(2.00).toFixed(2);
                                        //no Need to check fare will be as per customer travel
                                        //if(diffDistance > 0.50 || (resRide.actual_pickup_latitude != "" && resRide.actual_pickup_longitude != "")){
                                        // get new distance
                                        //let actual_total_amount;
                                        if(req.dropoff_address != "undefined"){ actual_destination = req.dropoff_address; }
                                        else{
                                            if(estimationresult.index===1){
                                                actual_destination = estimationresult.destination;
                                            }else{
                                                actual_destination = estimationresult.waypoints[waypoints.length-1];
                                            }
                                        }
                                        //actual_destination = (req.dropoff_address != undefined) ? req.dropoff_address : estimationresult.destination; //req.dropoff_address;//
                                        total_distance = (((estimationresult.index === 1 ? estimationresult.distanceValue : estimationresult.routes[0].distance ) / 1000).toFixed(2)); //Number(2.00).toFixed(2);
                                        actual_total_amount = (resRide.base_fare + ((resRide.rate_per_km * total_distance * resRide.price_ratio) + (resRide.rate_per_min * total_time)));

                                        tot_amount = actual_total_amount;//resRide.amount;
                                        /*
                                        **No need
                                        if(actual_total_amount > resRide.amount){
                                            tot_amount = actual_total_amount;
                                        }*/
                                        if(resRide.parcel_reciver_phone != undefined){
                                            var distanceForParcel = Number(total_distance - 2).toFixed(2);
                                            if(distanceForParcel <0) distanceForParcel = 0;
                                            tot_amount = (resRide.base_fare + ((resRide.rate_per_km * distanceForParcel) + (resRide.rate_per_min * total_time)));
                                            //console.log('In Parcel Block');
                                        }
                                        /*
                                        **No need anymore, customer will be charged for actual travel
                                        initial_estimation = {
                                            intial_fare: resRide.total_amount,
                                            initial_distance : resRide.distance,
                                            initial_time : resRide.total_time,
                                        }*/
                                        //}
                                        /*else{
                                            actual_destination = resRide.dropoff_address;
                                            //total_distance = parseFloat(req.distance).toFixed(2);
                                            total_distance = (((estimationresult.distanceValue) / 1000).toFixed(2));
                                            tot_amount = resRide.amount;
                                            if(resRide.parcel_reciver_phone != undefined){
                                                var distanceForParcel = Number(total_distance - 2).toFixed(2);
                                                if(distanceForParcel <0) distanceForParcel = 0;
                                                tot_amount = (resRide.base_fare + ((resRide.rate_per_km * distanceForParcel) + (resRide.rate_per_min * total_time)));
                                                //console.log('In Parcel Block');
                                            }
                                        } */

                                        //Minimum fare
                                        if (resRide.minimum_fare && tot_amount < resRide.minimum_fare){
                                            tot_amount = resRide.minimum_fare;
                                        }

                                        if(resRide.parcel_reciver_country_code != undefined && resRide.parcel_reciver_phone != undefined){
                                            tot_amount = resRide.amount
                                        }
                                        //Minimum fare end
                                        /*For Intercity
                                        if(resRide.is_intercity == 'yes'){
                                            tot_amount = resRide.amount;
                                        } //For Intercity fare Close*/
                                        var total_amount = tot_amount;

                                        // owner and driver earning
                                        var owner_earning = ((tot_amount * owner_percent) / 100).toFixed(2);
                                        var driver_earning = ((tot_amount * driver_percent) / 100).toFixed(2);
                                        var fleet_earning = "0";
                                        var fleet_driver_earning = "0";
                                        var fleet_owner_earning = "0";
                                        var fleet_earning = "0";
                                        if (resRide.fleet_id) {
                                            fleet_earning = ((driver_earning * (total_percent.fleet_percent)) / 100).toFixed(2);
                                            fleet_driver_earning = ((driver_earning * (total_percent.driver_percent)) / 100).toFixed(2);
                                            fleet_owner_earning = ((driver_earning * (total_percent.owner_percent)) / 100).toFixed(2);
                                        }

                                        // promocode apply or not
                                        var source_latitude = resRide.pickup_latitude;
                                        var source_longitude = resRide.pickup_longitude;

                                        var path_array = [];
                                        Driver.get_locations(req.ride_id, function(lat_long){
                                            var origin_latlong = "";
                                            var destination_latlong = "";
                                            var way_points_latlong = [];
                                            var static_markers = [];

                                            let diffBetweenStaticMarker = lat_long ? Math.floor(lat_long.length / 23) : 0
                                            let count = diffBetweenStaticMarker;
                                            for(let x in lat_long)
                                            {
                                                if(x==0) {
                                                    origin_latlong = lat_long[x].replace("|", ",");
                                                }
                                                else if(x == (lat_long.length-1)) {
                                                    destination_latlong = lat_long[x].replace("|", ",");
                                                }
                                                else if(lat_long[x] != null) {
                                                    way_points_latlong.push(lat_long[x].replace("|", ","));
                                                }
                                                if(parseInt(x)===count){
                                                    count += diffBetweenStaticMarker;
                                                    static_markers.push(lat_long[x].replace("|", ","));
                                                }
                                            }

                                            var pickup_marker = 'https://bit.ly/2QXMPSx';
                                            var dropoff_marker = 'https://bit.ly/34lGNi5';
                                            if (destination_latlong == '') {
                                                destination_latlong = req.dropoff_latitude+","+req.dropoff_longitude;
                                            }
                                            var directions_url = "/maps/api/directions/json?origin="+origin_latlong+"&destination="+destination_latlong
                                            if(way_points_latlong.length > 0) {
                                                directions_url += "&waypoints="+way_points_latlong.join("|");
                                            }
                                            directions_url += "&key="+globals.google_api_key;

                                            var static_url = "https://maps.googleapis.com/maps/api/staticmap?size=250x200&maptype=roadmap";
                                            var next_char = "A";
                                            static_url += "&markers=icon:"+pickup_marker+"|size:large|label:"+next_char+"|"+resRide.pickup_latitude+","+resRide.pickup_longitude+"&path=color:0x1187B9|weight:3|";

                                            for(let x in static_markers)
                                            {
                                                static_url += static_markers[x]+"|";
                                            }
                                            var lastChar = static_url.slice(-1);
                                            if (lastChar == '|') { // check last character is string
                                                static_url = static_url.slice(0, -1); // trim last character
                                            }
                                            static_url += "&markers=icon:"+dropoff_marker+"|size:large|label:B|"+destination_latlong;
                                            static_url += "&style=feature:administrative|element:labels.text.fill|visibility:on|color:0x444444&style=feature:landscape|element:all|visibility:on|color:0xf2f2f2&style=feature:landscape|element:geometry.stroke|visibility:off&style=feature:poi|element:all|visibility:off&style=feature:road|element:all|saturation:100|lightness:45&style=feature:road.highway|element:all|visibility:off&style=feature:road.arterial|element:labels.icon|visibility:off&style=feature:transit|element:all|visibility:off&style=feature:water|element:all|visibility:on|color:0xc1cbcf&key="+globals.google_api_key+"";
                                            // download and upload imag
                                            common.uploadImageS3(static_url,function(image){
                                                common.unlink_file(image);//after uploading image. delete from local
                                                //var base_amount = tot_amount;
                                                var promocode_amount = 0;
                                                let discount_amount = 0;
                                                if (resRide.promocode_id) {
                                                    /*Update promocode Count for user*/
                                                    var params = {
                                                        user_id: resRide.customer_id,
                                                        promocode_id: resRide.promocode_id,
                                                        amount: resRide.promocode_amount,
                                                        promocode: resRide.promocode_name,
                                                        ride_id: resRide.id,
                                                        is_active: 1,
                                                        insertdate: dateFormat('yyyy-mm-dd HH:MM:ss')
                                                    };
                                                    //Now insert into data table
                                                    con.query('INSERT INTO tbl_usedpromocode SET ?', params);
                                                    /*Update promocode Count for user Finish*/

                                                    if (resRide.amount_type === "Percentage") {
                                                        let promo_value =  ((parseFloat(tot_amount) * parseFloat(resRide.promocode_amount))/100);
                                                        if(promo_value > resRide.max_promocode_amount)
                                                        {
                                                            promocode_amount = resRide.max_promocode_amount;
                                                        }
                                                        //Ensure Driver Got Minimum Fare
                                                        else{
                                                            if (parseFloat(promo_value) >= parseFloat(tot_amount) ) {
                                                                promocode_amount = parseFloat(tot_amount) - parseFloat(resRide.minimum_fare);
                                                            }
                                                            else {
                                                                promocode_amount = parseFloat(promo_value);
                                                            }
                                                        }

                                                        //Another Condition
                                                        if( (parseFloat(tot_amount) - parseFloat(promo_value)) < parseFloat(resRide.minimum_fare) ){
                                                            promocode_amount = parseFloat(tot_amount) - parseFloat(resRide.minimum_fare);
                                                        }
                                                    }
                                                    else { //Ensure Driver Got Minimum Fare
                                                        if (parseFloat(resRide.promocode_amount) >= parseFloat(tot_amount) ) {
                                                            promocode_amount = parseFloat(tot_amount) - parseFloat(resRide.minimum_fare);
                                                        }
                                                        else {
                                                            promocode_amount = parseFloat(resRide.promocode_amount);
                                                        }

                                                        //Another Condition
                                                        if( (parseFloat(tot_amount) - parseFloat(promocode_amount)) < parseFloat(resRide.minimum_fare) ){
                                                            promocode_amount = parseFloat(tot_amount) - parseFloat(resRide.minimum_fare);
                                                        }

                                                    }
                                                    total_amount = parseFloat(tot_amount) - parseFloat(promocode_amount);
                                                    owner_earning = parseFloat(total_amount) - parseFloat(driver_earning);
                                                }
                                                if(resRide.discount_id != undefined){
                                                    if (resRide.discount_amount_type === "Percentage") {
                                                        let discount_value =  ((parseFloat(tot_amount) * parseFloat(resRide.discount_amount))/100);
                                                        if(discount_value > resRide.max_discount_amount)
                                                        {
                                                            discount_amount = resRide.max_discount_amount;
                                                        }
                                                        //Ensure Driver Got Minimum Fare
                                                        else{
                                                            if (parseFloat(discount_value) >= parseFloat(tot_amount) ) {
                                                                discount_amount = parseFloat(tot_amount) - parseFloat(resRide.minimum_fare);
                                                            }
                                                            else {
                                                                discount_amount = parseFloat(discount_value);
                                                            }
                                                            // if( (parseFloat(tot_amount) - parseFloat(discount_value)) < parseFloat(resRide.minimum_fare) ){
                                                            //     discount_amount = parseFloat(tot_amount) - parseFloat(resRide.minimum_fare);
                                                            // }
                                                        }


                                                    }
                                                    total_amount = parseFloat(tot_amount) - parseFloat(discount_amount);
                                                    owner_earning = parseFloat(total_amount) - parseFloat(driver_earning);
                                                }

                                                if(resRide.wallet === 50.00){
                                                    if(walletPoint > resRide.wallet){
                                                        walletPoint = resRide.wallet;
                                                    }
                                                    if((total_amount - walletPoint) <= resRide.minimum_fare){
                                                        walletPoint = total_amount - resRide.minimum_fare;
                                                    }
                                                    updatedWallet -= walletPoint;
                                                    total_amount -= walletPoint;
                                                    if(tot_amount === resRide.minimum_fare){
                                                        updatedWallet = customerWallet;
                                                        walletPoint = 0.00;
                                                        total_amount = resRide.minimum_fare;
                                                    }
                                                    driver_earning = parseFloat(driver_earning)  + walletPoint;
                                                    owner_earning -= walletPoint;
                                                    const updateWalletParam = {
                                                        wallet: updatedWallet
                                                    }
                                                    const insertParam = {
                                                        customer_id: resRide.customer_id,
                                                        ride_id: resRide.id,
                                                        driver_id: resRide.driver_id,
                                                        amount: walletPoint,
                                                        description: "User wallet cut because of point use method",
                                                    };

                                                    const updateWalletOfCustomer = "UPDATE tbl_user SET ? WHERE id="+ resRide.customer_id;
                                                    const insertWallet = "INSERT INTO tbl_wallet SET ?";
                                                    con.query(updateWalletOfCustomer, updateWalletParam, (err, result)=>{
                                                        if(!err){
                                                            con.query(insertWallet, insertParam, (err, result)=>{});
                                                        }
                                                    });
                                                }else{
                                                    walletPoint = 0;
                                                }
                                                if(resRide.vehicle_id == 21){
                                                    //doctor_fee = 3000;
                                                    doctor_fee = resRide.doctor_fee;
                                                    driver_earning += doctor_fee;
                                                    total_amount += doctor_fee;
                                                }
                                                // update params
                                                var update_params = {
                                                    actual_dropoff_address : actual_destination,//From Google Matrix
                                                    actual_dropoff_latitude :req.dropoff_latitude,
                                                    actual_dropoff_longitude :req.dropoff_longitude,
                                                    end_datetime :end_datetime,
                                                    total_time : total_time,
                                                    driver_percent : driver_percent,
                                                    owner_percent : owner_percent,
                                                    distance : total_distance,
                                                    amount : tot_amount,
                                                    total_amount : total_amount,
                                                    wallet: walletPoint,
                                                    doctor_fee : doctor_fee,
                                                    path : (image) ? image+'.png': '',
                                                    status : 'Completed',
                                                    completed_at : end_datetime,
                                                    promocode_amount : promocode_amount
                                                    //initial_estimation : JSON.stringify(initial_estimation),
                                                }
                                                if (resRide.fleet_id) {
                                                    update_params.fleet_earning = fleet_earning;
                                                    update_params.fleet_driver_earning = fleet_driver_earning;
                                                    update_params.fleet_owner_earning = fleet_owner_earning;
                                                    update_params.owner_earning = owner_earning;
                                                    update_params.driver_earning = driver_earning;
                                                }
                                                if (!resRide.fleet_id) {
                                                    update_params.driver_earning = driver_earning;
                                                    update_params.owner_earning = owner_earning;
                                                }
                                                if (promocode_amount > 0) {
                                                    update_params.promocode_amount = promocode_amount;
                                                }
                                                if(withinDhaka===0){
                                                    update_params.is_intercity = resRide.is_intercity;
                                                    update_params.base_fare = resRide.base_fare;
                                                    update_params.rate_per_km = resRide.rate_per_km;
                                                    update_params.rate_per_min = resRide.rate_per_min;
                                                    update_params.minimum_fare = resRide.minimum_fare;
                                                    update_params.cancellation = resRide.cancellation;
                                                }
                                                // console.log(update_params);
                                                Driver.get_driver_name(req.user_id, function(name,fleet_id){
                                                    //prepare and send push notification to driver
                                                    common.prepare_notification({sender_id: resRide.driver_id,receiver_id: resRide.customer_id , action_id: resRide.id, msg: t('push_ride_complete',{field : name}), tag: 'RideCompleted', title: 'Ride Completed',add_notification : 1,sender_type:"Driver", receiver_type:"Customer",title: 'Completed',status: 'Completed',field:name})

                                                    //For settlement table
                                                    var query = "SELECT * FROM tbl_driver_settlement_amount WHERE driver_id="+req.user_id;
                                                    con.query(query, function (err, settlementresult, fields) {
                                                        if (!err) {
                                                            var adjustAmount = 0;
                                                            var last_adjust_amount = 0;
                                                            var paymentType = resRide.payment_type;
                                                            if (settlementresult.length > 0) {
                                                                //update with previous adjust amount for that driver
                                                                if(paymentType == 'Cash'){ //jodi cash a payment hoi
                                                                    adjustAmount = ( Number(settlementresult[0].current_adjust_amount) + Number(owner_earning) ).toFixed(2);
                                                                    last_adjust_amount = Number(owner_earning).toFixed(2);
                                                                }
                                                                else {
                                                                    adjustAmount = ( Number(settlementresult[0].current_adjust_amount) - Number(driver_earning) ).toFixed(2);
                                                                    last_adjust_amount = Number(driver_earning).toFixed(2) * Number(-1);
                                                                    if(paymentType === 'Wallet'){
                                                                        const selectCustomerWallet = "SELECT wallet FROM tbl_user WHERE id="+resRide.customer_id;
                                                                        con.query(selectCustomerWallet, (err, wallet)=> {
                                                                            if(!err){
                                                                                if(wallet.length > 0){
                                                                                    const walletAmountUpdate = (wallet[0].wallet - Number(total_amount)).toFixed(2);
                                                                                    const walletUpdateParam = {
                                                                                        wallet: walletAmountUpdate
                                                                                    }
                                                                                    const updateCustomerWallet = "UPDATE tbl_user SET ? WHERE id="+resRide.customer_id;
                                                                                    con.query(updateCustomerWallet, walletUpdateParam, (err, result)=>{});
                                                                                }
                                                                            }
                                                                        })
                                                                    }
                                                                }
                                                                var params = {
                                                                    driver_id: req.user_id,
                                                                    current_adjust_amount: adjustAmount,
                                                                    last_adjust_amount: last_adjust_amount,
                                                                    last_ride_adjust_date_time: dateFormat('yyyy-mm-dd HH:MM:ss'),
                                                                };

                                                                //now update into the database
                                                                con.query("UPDATE tbl_driver_settlement_amount SET ? WHERE driver_id = "+req.user_id, params);
                                                            }
                                                            else {
                                                                //Insert into tbl_driver_settlement_amount, if the driver is not exist
                                                                if (paymentType == 'Cash') { //if there is promo code
                                                                    adjustAmount = Number(owner_earning).toFixed(2);
                                                                    last_adjust_amount = adjustAmount;
                                                                }else
                                                                {
                                                                    adjustAmount = Number(driver_earning).toFixed(2) * Number(-1);
                                                                    last_adjust_amount = adjustAmount;
                                                                }
                                                                var params = {
                                                                    driver_id: req.user_id,
                                                                    current_adjust_amount: adjustAmount,
                                                                    last_adjust_amount: last_adjust_amount,
                                                                    last_settlement_amount: '0.00',
                                                                    last_ride_adjust_date_time: dateFormat('yyyy-mm-dd HH:MM:ss')
                                                                };
                                                                //Now insert into data table
                                                                con.query('INSERT INTO tbl_driver_settlement_amount SET ?', params);
                                                            }
                                                        }
                                                    });
                                                    //Settlement table data update finish

                                                    //add order request
                                                    con.query('UPDATE tbl_ride  SET ?  WHERE id=? AND status=? AND driver_id=?', [update_params, resRide.id, 'Started', req.user_id],function(err){
                                                        // multiple parcel driver won't be free before completing all the rides
                                                        const selectBusyDriver = "SELECT id FROM tbl_ride WHERE driver_id = " + req.user_id +" AND status = 'Started' AND parcel_reciver_phone != ''";
                                                        con.query(selectBusyDriver, (err, busyDriver) => {
                                                            if(!err){
                                                                if(busyDriver.length <= 0){
                                                                    //update driver status as free
                                                                    con.query('UPDATE tbl_user  SET ?  WHERE id=?', [{ is_free: 'Free'}, req.user_id],function(err) {
                                                                        if (!err) {
                                                                            Driver.referral_wallet_campaign(resRide);
                                                                            callback(null, t('text_ride_completed'), 1);
                                                                        } else {
                                                                            console.log('error-------->', err);
                                                                            callback(0, 'Something Went Wrong', 0);
                                                                        }
                                                                    })
                                                                }else{
                                                                    callback(null, t('text_ride_completed'), 1);
                                                                }
                                                            }
                                                        })
                                                        // con.query('UPDATE tbl_user  SET ?  WHERE id=?', [{ is_free: 'Free'}, req.user_id],function(err){
                                                        //     if(!err){
                                                        //         Driver.referral_wallet_campaign(resRide);
                                                        //         callback(null, t('text_ride_completed'), 1);
                                                        //     } else{
                                                        //         console.log('error-------->', err);
                                                        //         callback(0, 'Something Went Wrong', 0);
                                                        //     }
                                                        //
                                                        // });
                                                    });

                                                    /*Here will be
                                                    const fs = require('fs');
                                                    const Handlebars = require("handlebars");
                                                    //Read Email Template
                                                    fs.readFile('public/email/emailWithPDF.html', 'utf8', (err, source) => {
                                                        if (err) throw err;
                                                        else{
                                                            var template = Handlebars.compile(source);
                                                            var data = { "DriverName": name,
                                                                        "TripFare" : (tot_amount).toFixed(2),
                                                                        "WaitTime" : (resRide.rate_per_min * total_time).toFixed(2),
                                                                        "SubTotal" : (tot_amount).toFixed(2),
                                                                        "Discount" : resRide.promocode_amount.toFixed(2),
                                                                        "Total" : total_amount.toFixed(2),
                                                                        "VehicleType" : vehicle_result.vehicle_type,
                                                                        "RideVehicle" : vehicle_result.name,
                                                                        "Distance" : total_distance,
                                                                        "RideDuration" : total_time,
                                                                        "RideStartTime" : dateFormat(resRide.start_datetime, 'HH:MM'),
                                                                        "PickAt" : resRide.pickup_address,
                                                                        "PickAtCountry" : "Bangladesh",
                                                                        "OrderNumber" : resRide.id,
                                                                        "RideFinishTime" : dateFormat('HH:MM'),
                                                                        "DropOff" : actual_destination,//req.dropoff_address,
                                                                        "DropOffCouontry" : "Bangladesh",
                                                                        "TollSurCharge" : "0.00",
                                                                        "PaymentType" : resRide.payment_type,
                                                                        "RideImages": globals.PATH_IMAGE + image+'.png',
                                                                        "invoiceTime" : dateFormat('dd mmm yyyy HH:MM')
                                                                        };
                                                            var result = template(data);
                                                            //console.log(result);
                                                            Driver.get_customer_email(resRide.customer_id, function(email) {
                                                                common.send_email('Your trip with Digital Ride Ltd.', email, result);
                                                            });
                                                        }
                                                    });*/

                                                    //Finish Email to Customer

                                                });
                                            });
                                        });
                                    });
                                })

                            //  }); /*Driver 10 count close*/
                        });
                    //});
                });
            }
        });
        },

    referral_wallet_campaign: function (resRide){
        /* driverX Ref DriverY */
        const selectReferralUserDriverQuery = "SELECT tru.*, tu.user_type AS referee_type FROM tbl_referral_use AS tru LEFT JOIN tbl_user AS tu ON tru.referral_user = tu.id  WHERE tru.user_id="+resRide.driver_id+" AND tu.user_type = 'Driver' AND tru.user_type = 'Driver' AND tru.insertdate > '2022-01-15 00:00:01'";
        con.query(selectReferralUserDriverQuery, (err, referralUser)=> {
            if (!err) {
                if (referralUser.length > 0) {
                    if(referralUser[0].referee_type === 'Driver' && referralUser[0].user_type ==='Driver'){
                        console.log("driver x driver called");
                        const countDriverRide = "SELECT COUNT(id) as noOfRide FROM tbl_ride where driver_id=" + resRide.driver_id+ " AND status IN('Completed', 'Confirmed')";
                        con.query(countDriverRide, (err, driverCount) => {
                            if (!err) {
                                if(driverCount.length > 0){
                                    console.log("driver count------", driverCount);
                                    const selectDriversQuery = "SELECT * FROM tbl_user WHERE id=" + referralUser[0].user_id + " OR id=" + referralUser[0].referral_user;
                                    con.query(selectDriversQuery, (err, drivers) => {
                                        if (!err) {
                                            if(drivers.length > 0){
                                                drivers.map(driver => {
                                                    common.get_vehicle(resRide.vehicle_id, function (vehicle_result) {
                                                        if (driverCount[0].noOfRide === 1) {
                                                            if (driver.id === referralUser[0].user_id) {
                                                                let driverAmount = 0;
                                                                if (vehicle_result.vehicle_type === 'Bike') driverAmount = 50;
                                                                if (vehicle_result.vehicle_type === 'Car') driverAmount = 100;
                                                                driver.wallet += driverAmount;
                                                                const updateWalletForDriver = "UPDATE tbl_user SET ? WHERE id=" + driver.id;
                                                                con.query(updateWalletForDriver, {wallet: driver.wallet}, (err, result)=>{});
                                                                const insertParam = {
                                                                    driver_id: driver.id,
                                                                    ride_id: resRide.id,
                                                                    campaign_id: 1,
                                                                    amount: driverAmount,
                                                                    description: 'Referral bonus',
                                                                    status: 'Referral',
                                                                    type: 'Credited',
                                                                    currentdate: dateFormat('yyyy-mm-dd'),
                                                                    insertdate: dateFormat('yyyy-mm-dd HH:MM:ss')
                                                                }
                                                                const insertWalletHistory = "INSERT INTO tbl_wallet SET ?";
                                                                con.query(insertWalletHistory, insertParam, (err, wallet) => {});
                                                            }
                                                            else if (driver.id === referralUser[0].referral_user) {
                                                                let driverAmount = 0;
                                                                if (vehicle_result.vehicle_type === 'Bike') driverAmount = 100;
                                                                if (vehicle_result.vehicle_type === 'Car') driverAmount = 200;
                                                                driver.wallet += driverAmount;
                                                                const updateWalletForDriver = "UPDATE tbl_user SET ? WHERE id=" + driver.id;
                                                                con.query(updateWalletForDriver, {wallet: driver.wallet}, (err, result)=>{});
                                                                const insertParam = {
                                                                    driver_id: driver.id,
                                                                    ride_id: resRide.id,
                                                                    campaign_id: 1,
                                                                    amount: driverAmount,
                                                                    description: 'Referral bonus',
                                                                    status: 'Referral',
                                                                    type: 'Credited',
                                                                    currentdate: dateFormat('yyyy-mm-dd'),
                                                                    insertdate: dateFormat('yyyy-mm-dd HH:MM:ss')
                                                                }
                                                                const insertWalletHistory = "INSERT INTO tbl_wallet SET ?";
                                                                con.query(insertWalletHistory, insertParam, (err, wallet) => {});
                                                            }
                                                        } else if (driverCount[0].noOfRide === 4) {
                                                            if (driver.id === referralUser[0].user_id) {
                                                                let driverAmount = 0;
                                                                if (vehicle_result.vehicle_type === 'Bike') driverAmount = 100;
                                                                if (vehicle_result.vehicle_type === 'Car') driverAmount = 300;
                                                                driver.wallet += driverAmount;
                                                                const updateWalletForDriver = "UPDATE tbl_user SET ? WHERE id=" + driver.id;
                                                                con.query(updateWalletForDriver, {wallet: driver.wallet}, (err, result)=>{})
                                                                const insertParam = {
                                                                    driver_id: driver.id,
                                                                    ride_id: resRide.id,
                                                                    campaign_id: 1,
                                                                    amount: driverAmount,
                                                                    description: 'Referral bonus',
                                                                    status: 'Referral',
                                                                    type: 'Credited',
                                                                    currentdate: dateFormat('yyyy-mm-dd'),
                                                                    insertdate: dateFormat('yyyy-mm-dd HH:MM:ss')
                                                                }
                                                                const insertWalletHistory = "INSERT INTO tbl_wallet SET ?";
                                                                con.query(insertWalletHistory, insertParam, (err, wallet) => {});
                                                            }
                                                        } else if (driverCount[0].noOfRide === 6) {
                                                            if (driver.id === referralUser[0].user_id) {
                                                                let driverAmount = 0;
                                                                if (vehicle_result.vehicle_type === 'Bike') driverAmount = 150;
                                                                if (vehicle_result.vehicle_type === 'Car') driverAmount = 600;
                                                                driver.wallet += driverAmount
                                                                const updateWalletForDriver = "UPDATE tbl_user SET ? WHERE id=" + driver.id;
                                                                con.query(updateWalletForDriver, {wallet: driver.wallet}, (err, result)=>{});
                                                                const insertParam = {
                                                                    driver_id: driver.id,
                                                                    ride_id: resRide.id,
                                                                    campaign_id: 1,
                                                                    amount: driverAmount,
                                                                    description: 'Referral bonus',
                                                                    status: 'Referral',
                                                                    type: 'Credited',
                                                                    currentdate: dateFormat('yyyy-mm-dd'),
                                                                    insertdate: dateFormat('yyyy-mm-dd HH:MM:ss')
                                                                }
                                                                const insertWalletHistory = "INSERT INTO tbl_wallet SET ?";
                                                                con.query(insertWalletHistory, insertParam, (err, wallet) => {});
                                                            }
                                                        }
                                                    })
                                                })
                                            }
                                            //     else{
                                            //         callback(0,'Referral Drivers not found', 0);
                                            //     }
                                            //
                                        }
                                        else{
                                            console.log('error-------->', err);
                                            callback(0, 'Something Went Wrong');
                                        }
                                    })
                                }
                                // else{
                                //     callback(0, 'Drivers not found', 0);
                                // }
                            }
                            else{
                                console.log('error------->', err);
                                callback(0, 'Something Went Wrong', 0);
                            }
                        })
                    }
                }
                // else{
                //     callback(0, 'Referral User List not found', 0);
                // }

            }
            else{
                console.log('error----->', err);
            }
        });

        /*
         CustomerX Ref CustomerY : Cx 2 Cy
         When Cy completed a ride : >> Cx wallet +=bike ? 30 p : (car) 80 p
         Cy wallet +=bike/car 20p
        */
        const selectReferralUserCustomerQuery = "SELECT tru.*, tu.user_type AS referee_type FROM tbl_referral_use AS tru LEFT JOIN tbl_user AS tu ON tru.referral_user = tu.id WHERE user_id="+resRide.customer_id+" AND tu.user_type = 'Customer' AND tru.user_type = 'Customer' AND tru.insertdate > '2022-01-15 00:00:01'";
        con.query(selectReferralUserCustomerQuery, (err, referralUser)=>{
            if(!err) {
                if(referralUser.length > 0){
                    console.log('')
                    if(referralUser[0].referee_type === 'Customer' && referralUser[0].user_type ==='Customer'){
                        const countCustomerRide = "SELECT COUNT(id) as noOfRide FROM tbl_ride where customer_id=" + resRide.customer_id + " AND status IN('Completed', 'Confirmed')";
                        con.query(countCustomerRide, (err, customerCount) => {
                            if (!err) {
                                if(customerCount.length > 0){
                                    const selectCustomersQuery = "SELECT * FROM tbl_user WHERE id=" + referralUser[0].user_id + " OR id=" + referralUser[0].referral_user;
                                    con.query(selectCustomersQuery, (err, customers)=> {
                                        if(!err){
                                            if(customers.length > 0){
                                                customers.map(customer=> {
                                                    common.get_vehicle(resRide.vehicle_id, function (vehicle_result) {
                                                        let wallet = 0;
                                                        if(customerCount[0].noOfRide === 1) {
                                                            if (customer.id === referralUser[0].referral_user) {
                                                                if (vehicle_result.vehicle_type === 'Bike') {
                                                                    wallet = 30;
                                                                }
                                                                if (vehicle_result.vehicle_type === 'Car') {
                                                                    wallet = 80;
                                                                }
                                                            } if(customer.id === referralUser[0].user_id){
                                                                wallet = 20;
                                                            }
                                                            customer.wallet += wallet;
                                                            const updateWalletForDriver = "UPDATE tbl_user SET ? WHERE id=" + customer.id;
                                                            con.query(updateWalletForDriver, {wallet: customer.wallet}, (err, result)=>{});
                                                            const insertParam = {
                                                                customer_id: customer.id,
                                                                ride_id: resRide.id,
                                                                campaign_id: 1,
                                                                amount: wallet,
                                                                description: 'Referral bonus',
                                                                status: 'Referral',
                                                                type: 'Credited',
                                                                currentdate: dateFormat('yyyy-mm-dd'),
                                                                insertdate: dateFormat('yyyy-mm-dd HH:MM:ss')
                                                            }
                                                            const insertWalletHistory = "INSERT INTO tbl_wallet SET ?";
                                                            con.query(insertWalletHistory, insertParam, (err, wallet) => {});

                                                        }
                                                    })
                                                })
                                            }
                                            // else{
                                            //     callback(0, 'Referral Customers not found');
                                            // }

                                        }else{
                                            console.log('error------->', err);
                                        }
                                    });
                                }
                                // else{
                                //     callback(0, 'Number of ride for customer not found', 0);
                                // }

                            }else{
                                console.log('error------>', err);
                            }
                        });
                    }
                }
                // else{
                //     callback(0, 'Referral Customers not found', 0);
                // }

            }else{
                console.log('error----->', err);
            }
        });

        /*
          CustomerX ref DriverY: Cx 2 Dy
          Cx wallet +=bike? 30 : 80p Dy wallet +=20p
         */
        const selectReferralUserCustomerToDriverQuery = "SELECT tru.* FROM tbl_referral_use AS tru LEFT JOIN tbl_user AS tu ON tru.referral_user = tu.id  WHERE tru.user_id="+resRide.driver_id+" AND tu.user_type='Customer' AND tru.user_type = 'Driver' AND tru.insertdate > '2022-01-15 00:00:01'";
        con.query(selectReferralUserCustomerToDriverQuery, (err, referralUser)=>{
            if(!err) {
                if(referralUser.length > 0){
                    console.log("driver x customer called");
                    if(referralUser[0].referee_type === 'Driver' && referralUser[0].user_type ==='Customer'){
                        const countDriverRide = "SELECT COUNT(id) as noOfRide FROM tbl_ride where driver_id=" + resRide.driver_id + " AND status IN('Completed', 'Confirmed')";
                        con.query(countDriverRide, (err, driverCount) => {
                            if (!err) {
                                if(driverCount.length > 0){
                                    const selectCustomerAndDriverQuery = "SELECT * FROM tbl_user WHERE id=" + referralUser[0].user_id + " OR id=" + referralUser[0].referral_user;
                                    con.query(selectCustomerAndDriverQuery, (err, customerAndDrivers)=> {
                                        if(!err){
                                            if(customerAndDrivers.length > 0){
                                                customerAndDrivers.map(customerAndDriver=> {
                                                    common.get_vehicle(resRide.vehicle_id, function (vehicle_result) {
                                                        let wallet = 0;
                                                        if(driverCount[0].noOfRide === 1) {
                                                            if (customerAndDriver.id === referralUser[0].referral_user) {
                                                                if (vehicle_result.vehicle_type === 'Bike') {
                                                                    wallet = 30;
                                                                    customerAndDriver.wallet += wallet;
                                                                    const updateWalletForDriverAndCustomer = "UPDATE tbl_user SET ? WHERE id=" + customerAndDriver.id;
                                                                    con.query(updateWalletForDriverAndCustomer, {wallet: customerAndDriver.wallet}, (err, result)=>{});
                                                                }
                                                                if (vehicle_result.vehicle_type === 'Car') {
                                                                    wallet = 80;
                                                                    customerAndDriver.wallet += wallet;
                                                                    const updateWalletForDriverAndCustomer = "UPDATE tbl_user SET ? WHERE id=" + customerAndDriver.id;
                                                                    con.query(updateWalletForDriverAndCustomer, {wallet: customerAndDriver.wallet}, (err, result)=>{});
                                                                }
                                                            } else if(customerAndDriver.id === referralUser[0].user_id){
                                                                wallet = 20;
                                                                customerAndDriver.wallet += wallet;
                                                                const updateWalletForDriverAndCustomer = "UPDATE tbl_user SET ? WHERE id=" + customerAndDriver.id;
                                                                con.query(updateWalletForDriverAndCustomer, {wallet: customerAndDriver.wallet}, (err, result)=>{});
                                                            }

                                                            let insertParam;
                                                            if(customerAndDriver.id === referralUser[0].referral_user){
                                                                insertParam = {
                                                                    customer_id: customerAndDriver.id,
                                                                    ride_id: resRide.id,
                                                                    amount: wallet,
                                                                    campaign_id: 1,
                                                                    description: 'Referral bonus',
                                                                    status: 'Referral',
                                                                    type: 'Credited',
                                                                    currentdate: dateFormat('yyyy-mm-dd'),
                                                                    insertdate: dateFormat('yyyy-mm-dd HH:MM:ss')
                                                                }
                                                            }else if(customerAndDriver.id === referralUser[0].user_id){
                                                                insertParam = {
                                                                    driver_id: customerAndDriver.id,
                                                                    ride_id: resRide.id,
                                                                    campaign_id: 1,
                                                                    amount: wallet,
                                                                    description: 'Referral bonus',
                                                                    status: 'Referral',
                                                                    type: 'Credited',
                                                                    currentdate: dateFormat('yyyy-mm-dd'),
                                                                    insertdate: dateFormat('yyyy-mm-dd HH:MM:ss')
                                                                }
                                                            }
                                                            const insertWalletHistory = "INSERT INTO tbl_wallet SET ?";
                                                            con.query(insertWalletHistory, insertParam, (err, wallet) => {});

                                                        }
                                                    })
                                                })
                                            }
                                            // else{
                                            //     callback(0, 'Referral Customers not found');
                                            // }

                                        }else{
                                            console.log('error------->', err);
                                        }
                                    });
                                }
                                // else{
                                //     callback(0, 'Number of ride for customer not found', 0);
                                // }

                            }else{
                                console.log('error------>', err);
                            }
                        });
                    }
                }
                // else{
                //     callback(0, 'Referral Customers not found', 0);
                // }

            }else{
                console.log('error----->', err);
            }
        });
    },

    get_fleet_details : function(id, callback) {
        con.query("SELECT fleet_percent,driver_percent, owner_percent FROM tbl_fleet_account WHERE id = '" + id + "'", function(err, result) {
            if (!err && result.length > 0) {
                callback(result[0]);
            } else {
                callback(undefined)
            }
        })
    },

    get_locations : function(id,callback) {
        con.query("SELECT latitude,longitude FROM tbl_ride_location WHERE ride_id = '" + id + "' Group by latitude, longitude", function(err, result) {
            if (!err && result.length > 0) {
                var row=0;
                asyncLoop(result, function(item, next) {
                    result[row] = item.latitude+','+item.longitude
                    row++;
                    next();    
                }, function() {
                    callback(result);
                });
            } else {
                callback(undefined)
            }
        })  
    },

    // cancel request
    cancel_request: function(req, callback) {
        con.query("SELECT * FROM tbl_ride WHERE id = " + req.ride_id + " AND driver_id='" + req.user_id + "'", function(err, result, fields) {
            if (!err) {
                if (result[0] != undefined) {
                    var resRide = result[0];
                    if (resRide.status === "Accepted" || resRide.status === "Arrived") {
                        con.query("UPDATE tbl_ride_queue SET ? WHERE ride_id = " + req.ride_id + " AND driver_id= " +req.user_id, {
                            "status": 'Cancelled'
                        }, function(err, result_req, fields) {
                            if (!err) {
                                var currentTime=dateFormat('yyyy-mm-dd HH:MM:ss');
                                param = {
                                    status: 'Cancelled',
                                    cancel_by: 'Driver',
                                    cancel_reason: 'Not defined',
                                    cancelled_at : currentTime
                                }
                                const selectChildRides = "SELECT id FROM tbl_ride WHERE parent_ride_id = " + resRide.id;
                                con.query(selectChildRides, (err, childRides) => {
                                    if(childRides.length > 0){
                                        childRides.map( childRide => {
                                            con.query("UPDATE tbl_ride  SET ?  WHERE id= " + childRide.id, param,function(err){
                                            });
                                        })
                                    }
                                })
                                con.query("UPDATE tbl_ride SET ? WHERE id = " + req.ride_id + " AND driver_id= " + req.user_id, param, function(err, result_ord, fields) {
                                    if (!err) {

                                        con.query("DELETE FROM tbl_usedpromocode WHERE ride_id = '"+resRide.id+"' AND user_id = '" + resRide.customer_id + "' AND promocode_id='" + resRide.promocode_id+ "'",function(err, result, fields) { });

                                        con.query('UPDATE tbl_promocode SET count = count + 1 WHERE id = "' + resRide.promocode_id + '"', function(err){});
                                        // var promocode_params = {
                                           // 'status' : 'Verified'
                                        // }
                                        // con.query('UPDATE tbl_promocode_request  SET ?  WHERE user_id=? AND ride_id=? AND name=? AND promocodetype=?', [promocode_params, resRide.customer_id,resRide.id, resRide.promocode_name, resRide.promocode_type],function(err){  });


                                        Driver.update_free_status(resRide.driver_id, "Free",function(err, result_ord, fields){
                                            Driver.get_driver_name(req.user_id, function(name,fleet_id) {
                                                common.prepare_notification({sender_id: req.user_id,receiver_id: resRide.customer_id , action_id: req.ride_id.id, msg: t('push_msg_ride_canceled',{field : name}), tag: 'RideCancelled', title: 'Ride Cancelled',add_notification : 1,sender_type:"Driver", receiver_type:"Customer",title: 'Cancelled',status: 'Cancelled',field:name})
                                        callback(true, t('ride_canceled'), '1');
                                            })    
                                        }) 
                                    } else {
                                        callback(null, t('text_user_err'), '0');
                                    }
                                });
                            } else {
                                callback(null, t('text_user_err'), '0');
                            }
                        });
                    } else if (result[0].status === "Cancelled") {
                        callback(null, t('text_ride_already_cancelled'), '0');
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

    // get_ride_details
    get_ride_details : function ( req, callback ) {    
        con.query("SELECT r.*,CONCAT('" + globals.PATH_IMAGE + "',r.path) as path,CONVERT(r.vehicle_details using utf8) as vehicle_details, CONVERT(r.promocode using utf8) as promocode FROM tbl_ride r WHERE r.id =" + req.ride_id + " AND r.driver_id=" + req.user_id, function(err, result, fields) {
            if (!err) {
                if (result.length > 0) {
                    let rides = [];
                    delete result[0].vehicle_details;
                        // result[0].vehicle_details = (result[0].vehicle_details != "") ? JSON.parse(result[0].vehicle_details) : {};
                        result[0].promocode = (result[0].promocode != "" && result[0].promocode != undefined) ? result[0].promocode: {};

                        result[0].base_fare = (result[0].base_fare).toFixed(2);
                        result[0].amount = (result[0].amount).toFixed(2);
                        result[0].doctor_fee = (result[0].doctor_fee).toFixed(2);
                        result[0].wallet = (result[0].wallet).toFixed(2);
                        result[0].driver_earning = (result[0].driver_earning).toFixed(2);
                        result[0].owner_earning = (result[0].owner_earning).toFixed(2);
                        result[0].promocode_amount = (result[0].promocode_amount).toFixed(2);
                        result[0].distance = (result[0].distance).toFixed(2);
                        result[0].total_amount = (result[0].total_amount).toFixed(2);
                        //get driver details
                        Driver.get_customer_detail(result[0].customer_id, function(customer_detail) {
                            var customer_detail_data = {
                                id: customer_detail.id,
                                name: customer_detail.name,
                                country_code: customer_detail.country_code,
                                phone: parseInt(customer_detail.phone),
                                emergency_country_code: customer_detail.emergency_country_code,
                                emergency_phone: parseInt(customer_detail.emergency_phone),
                                profile_image: customer_detail.profile_image,
                                rating: customer_detail.rating
                            }
                            result[0].customer_detail = customer_detail_data;
                            rides.push(result[0]);
                            const selectChildRides = "SELECT * FROM tbl_ride WHERE parent_ride_id = " + result[0].id;
                            con.query(selectChildRides, (err, childRides) => {
                                if (childRides.length > 0) {
                                    childRides.map(childRide => {
                                        delete childRide.vehicle_details;
                                        // result[0].vehicle_details = (result[0].vehicle_details != "") ? JSON.parse(result[0].vehicle_details) : {};
                                        childRide.promocode = (childRide.promocode != "" && childRide.promocode != undefined) ? childRide.promocode : {};

                                        childRide.base_fare = (childRide.base_fare).toFixed(2);
                                        childRide.amount = (childRide.amount).toFixed(2);
                                        childRide.doctor_fee = (childRide.doctor_fee).toFixed(2);
                                        childRide.wallet = (childRide.wallet).toFixed(2);
                                        childRide.driver_earning = (childRide.driver_earning).toFixed(2);
                                        childRide.owner_earning = (childRide.owner_earning).toFixed(2);
                                        childRide.promocode_amount = (childRide.promocode_amount).toFixed(2);
                                        childRide.distance = (childRide.distance).toFixed(2);
                                        childRide.total_amount = (childRide.total_amount).toFixed(2);
                                        //get driver details
                                        Driver.get_customer_detail(childRide.customer_id, function (customer_detail) {
                                            var customer_detail_data = {
                                                id: customer_detail.id,
                                                name: customer_detail.name,
                                                country_code: customer_detail.country_code,
                                                phone: parseInt(customer_detail.phone),
                                                emergency_country_code: customer_detail.emergency_country_code,
                                                emergency_phone: parseInt(customer_detail.emergency_phone),
                                                profile_image: customer_detail.profile_image,
                                                rating: customer_detail.rating
                                            }
                                            childRide.customer_detail = customer_detail_data;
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

    // get_my_rides : function ( req, callback ) {
    //     var sql="SELECT r.*,d.name,d.rating,CONCAT('" + globals.DRIVER_IMAGE + "',d.profile_image) as profile_image, CONVERT(r.vehicle_details using utf8) as vehicle_details, CONVERT(r.promocode using utf8) as promocode,CONCAT('" + globals.PATH_IMAGE + "',r.path) as path FROM tbl_ride as r JOIN tbl_user as d ON r.driver_id = d.id WHERE r.driver_id = " + req.user_id + " AND r.status IN ('Completed', 'Confirmed') ORDER BY r.id DESC LIMIT " + ((req.page - 1) * globals.per_page) + "," + globals.per_page + ""
    //     con.query(sql, function(err, result, fields) {
    //         if (!err) {
    //             if(result[0] != undefined){
    //                 var row=0;
    //                 asyncLoop(result, function(item, next) {
    //                     item.vehicle_details = (item.vehicle_details != "" && item.vehicle_details != undefined) ? JSON.parse(item.vehicle_details):{};
    //                     item.promocode = (item.promocode != "" && item.promocode != undefined ) ? JSON.parse(item.promocode) : {};
                        
    //                     item.base_fare = (item.base_fare).toFixed(2);
    //                     item.amount = (item.amount).toFixed(2);
    //                     item.wallet = (item.wallet).toFixed(2);
    //                     item.driver_earning = (item.driver_earning).toFixed(2);
    //                     item.owner_earning = (item.owner_earning).toFixed(2);
    //                     item.promocode_amount = (item.promocode_amount).toFixed(2);
                        
    //                     result[row] = item
    //                     row++;
    //                     next();    
    //                 }, function() {
    //                     callback(result, t('ride_list_found'), '1');
    //                 });
    //             }else{
    //                 callback(null, t('ride_list_not_found'), '2');
    //             }
    //         } else {
    //             callback(null, t('text_user_err'), '0');
    //         } 
    //     });
    // },

    get_my_rides : function ( req, callback ) {
        
        var sql = "SELECT r.id, r.start_datetime, r.end_datetime, r.total_time, r.total_amount, r.amount, r.pickup_address, r.actual_dropoff_address as dropoff_address, r.dropoff_address as request_dropoff_address,"+
                " CONVERT(r.vehicle_details USING utf8) as vehicle_details, r.promocode_amount, r.base_fare, r.status, r.pickup_latitude,"+
                " r.dropoff_latitude as request_dropoff_latitude, r.dropoff_longitude as request_dropoff_longitude,"+
                " r.pickup_longitude, r.actual_dropoff_latitude as dropoff_latitude, r.actual_dropoff_longitude as dropoff_longitude, r.payment_type, r.ride_type,"+
                " IFNULL(r.doctor_fee, 0) AS doctor_fee, r.actual_pickup_address, r.actual_pickup_latitude, r.actual_pickup_longitude, r.wallet," +
                " d.name, d.rating, CONCAT('" + globals.DRIVER_IMAGE + "',d.profile_image) as profile_image,"+
                " CONCAT('" + globals.PATH_IMAGE + "',r.path) as path"+
                " FROM tbl_ride as r LEFT JOIN tbl_user as d ON r.customer_id = d.id"+
                " WHERE r.driver_id = "+req.user_id+""+
                " AND r.status IN ('Completed','Confirmed', 'Cancelled')"+
                " ORDER BY r.id DESC LIMIT " + ((req.page - 1) * globals.per_page) + "," + globals.per_page + "";
                //console.log(sql);           
            con.query(sql, function(err, myrides, fields) {
            if(!err){     
                if (myrides.length > 0) {
                    callback(myrides, t('ride_list_found'), '1');
                }
                else {
                    callback(null, t('ride_list_not_found'), '2');        
                }  
                }else{
                    callback(null, t('text_user_err'), 0);
                }
            });
        /*var currentdatetime = dateFormat('yyyy-mm-dd HH:MM:ss');
        var sql = "SELECT m.* FROM tbl_ride_mapping as m LEFT JOIN tbl_ride r ON m.ride_id = r.id WHERE r.driver_id = "+req.user_id+" AND m.type = 'Taxi' AND  r.status IN ('Completed', 'Confirmed') ORDER BY m.id DESC LIMIT " + ((req.page - 1) * globals.per_page) + "," + globals.per_page + "";
        con.query(sql, function(err,result,fields){
            if (!err) {
                if (result.length > 0) {
                    var row=0;
                    var myRides = [];
                    asyncLoop(result, function (item, next) {
                        var sql="SELECT r.*,d.name,d.rating,CONCAT('" + globals.DRIVER_IMAGE + "',d.profile_image) as profile_image, CONVERT(r.vehicle_details using utf8) as vehicle_details, CONVERT(r.promocode using utf8) as promocode,CONCAT('" + globals.PATH_IMAGE + "',r.path) as path FROM tbl_ride as r JOIN tbl_user as d ON r.driver_id = d.id WHERE r.id = '"+item.ride_id+"' AND r.driver_id = " + req.user_id + " AND r.status IN ('Completed', 'Confirmed') ORDER BY r.id DESC";
                        //var sql="SELECT r.*,d.name,d.rating,CONCAT('" + globals.DRIVER_IMAGE + "',d.profile_image) as profile_image, CONVERT(r.vehicle_details using utf8) as vehicle_details, CONVERT(r.promocode using utf8) as promocode,CONCAT('" + globals.PATH_IMAGE + "',r.path) as path FROM tbl_ride as r JOIN tbl_user as d ON r.driver_id = d.id WHERE r.id = '"+item.ride_id+"' AND r.driver_id = " + req.user_id + " AND r.status IN ('Completed', 'Confirmed') ORDER BY r.id DESC LIMIT " + ((req.page - 1) * globals.per_page) + "," + globals.per_page + " ";
                        con.query(sql, function(err, taxiResult, fields) { 
                            if (typeof taxiResult == 'undefined') { 
                                next();
                            }
                            else {
                                var taxiResult = taxiResult[0];
                                taxiResult.id = item.id;
                                taxiResult.ride_id = item.ride_id;
                                taxiResult.ride_type = item.type;
                                taxiResult.vehicle_details = (taxiResult.vehicle_details !== "" && taxiResult.vehicle_details !== undefined) ? JSON.parse(taxiResult.vehicle_details):{};
                                myRides[row] = taxiResult; 
                                row++;     
                                next();
                            }
                        });
                    }, function () {
                        if (myRides.length > 0) {
                            callback(myRides, t('ride_list_found'), '1');
                        }
                        else {
                            callback(null, t('ride_list_not_found'), '2');            
                        }
                    });
                }
                else {
                    callback(null, t('ride_list_not_found'), '2');
                }
            }
            else {
                callback(null, t('text_user_err'), '0');   
            }
        });*/
    },


    all_rides : function ( req, callback ) {

        // var sql = "SELECT insertdate, STATUS, driver_id, `pickup_latitude`, `pickup_longitude`, `dropoff_latitude`, `dropoff_longitude`"
        //            +" FROM tbl_ride"
        //            +" WHERE insertdate >= '2021-06-21'";
        // const sql = "SELECT name, h3_resolution_8 from tbl_zones_sub where h3_resolution_8!=''";
        const sql = "SELECT tpzb.zone_id, tpzb.sub_zone_id,tzs.name, tpzb.price_ratio, tzs.h3_resolution_8 FROM `tbl_price_zone_basis` AS tpzb " +
            "LEFT JOIN tbl_zones_sub AS tzs ON tzs.id = tpzb.sub_zone_id " +
            "WHERE `price_ratio` >= 10.00";
        //console.log(sql);
        con.query(sql, function(err, myrides, fields) {
            if(!err){
                if (myrides.length > 0) {
                    let hexBoundary = [];
                    let count = 0;
                    let priceAndBoundary;
                    myrides.map(item => {
                        // console.log('my------->', item.boundary);
                        // let boundary = JSON.parse("[" + item.boundary + "]");
                        // for(let i=0; i< boundary.length; i++){
                        //     [ boundary[i][0], boundary[i][1] ] = [ boundary[i][1], boundary[i][0] ];
                        //     const h3Index = h3.geoToH3(boundary[i][0], boundary[i][1], 8);
                        //     const zoneId = item.zone_id;
                        //     hexBoundary.push( h3.h3ToGeoBoundary(h3Index));
                        // }
                        let loopCall = 0;
                        let splitH3 = item.h3_resolution_8!==null ? item.h3_resolution_8.split(",") : [];
                        let multiHexResolution;
                        let arrOfResolutions = [];
                        for(let i=0; i<splitH3.length; i++){
                            // multiHexResolution ={
                            //     [item.name]: h3.h3ToGeoBoundary(splitH3[i]),
                            // };
                            multiHexResolution = h3.h3ToGeoBoundary(splitH3[i])
                            arrOfResolutions.push(multiHexResolution);
                        }
                        priceAndBoundary = {
                            price: item.price_ratio,
                            boundary: arrOfResolutions,
                        }

                        // let h3Index = '883cf13';
                        // console.log('Boundary--------->', h3.h3ToGeoBoundary(h3Index));
                        // console.log('multiHexResolution--------> ',splitH3.length);
                        // let hexResolution = [];
                        // for(let i=0;i<multiHexResolution.length; i++){
                        //     console.log('multi hex-------->',multiHexResolution[i] )
                        //     hexResolution.push(h3.h3ToGeoBoundary(multiHexResolution[i]));
                        //     count++;
                        // }
                        hexBoundary.push(priceAndBoundary);

                        // console.log(h3.h3ToGeoBoundary(item.h3_resolution_8));
                        // console.log('My rides------->', boundary);
                    })
                    // let arrBoundary = [];
                    // for(let i=0; i<hexBoundary.length /16; i++){
                    //     arrBoundary.push(hexBoundary[i]);
                    // }
                    callback(hexBoundary, t('ride_list_found'), '1');
                }
                else {
                    callback(null, t('ride_list_not_found'), '2');
                }
            }else{
                callback(null, t('text_user_err'), 0);
            }
        });
    },
    //update driver vehicle details in ride 
    update_vehicle_details : function ( req, callback ) {
        con.query("SELECT * FROM tbl_driver_vehicle WHERE driver_id = '"+req.user_id+"' ", function (err, driver_vehicle_info, fields) {  
            var vehicle = driver_vehicle_info[0];
            if (vehicle != undefined) {
                con.query("SELECT * FROM tbl_ride WHERE id = '"+req.ride_id+"' ", function (err, ride_info, fields) {
                    var ride = ride_info[0];
                    var ride_vehicle_details = JSON.parse(ride.vehicle_details); 
                    ride_vehicle_details.vehicle_color = vehicle.vehicle_color;
                    ride_vehicle_details.vehicle_image = globals.VEHICLE_IMAGE + vehicle.vehicle_image;
                    ride_vehicle_details.plate_number = vehicle.plate_number;
                    var params = {
                        vehicle_details : JSON.stringify(ride_vehicle_details), 
                    }
                    con.query("UPDATE tbl_ride SET ? WHERE id = "+req.ride_id,params);       
                    callback(vehicle); 
                });
                
            }
            else {
                callback(vehicle);       
            }
        });
    },

    //get_customer_detail
    get_customer_detail :function( id,callback ) {
        con.query("SELECT *, CONCAT('" + globals.CUSTOMER_IMAGE + "',profile_image) as profile_image FROM tbl_user WHERE user_type='Customer' AND id = '" + id + "'", function(err, result) {
            if (!err && result.length > 0) {
                callback(result[0]);
            } else {
                callback({})
            }
        })
    },

    // get customer name
    get_driver_name: function(id, callback) {
        con.query("SELECT name,fleet_id FROM tbl_user WHERE id = '" + id + "'", function(err, result) {
            if (!err && result.length > 0) {
                callback(result[0].name,result[0].fleet_id)
            } else {
                callback(undefined)
            }
        })
    },

    // get customer Email
    get_customer_email: function(id, callback) {
        con.query("SELECT email FROM tbl_user WHERE id = '" + id + "'", function(err, result) {
            if (!err && result.length > 0) {
                callback(result[0].email)
            } else {
                callback(undefined)
            }
        })
    },

    //get earning details 
    get_earning_details : function( req, callback ){
        var query_wallet = "Select wallet FROM tbl_user WHERE id='"+req.user_id+"'";
        con.query(query_wallet, function(err, walletresult, fields) {
            if (!err && walletresult.length > 0) {
                var data = {
                    wallet : walletresult[0].wallet
                }
                //data.wallet = walletresult[0].wallet;
            }
        //Now Earning Query    
        var sql_search = "";
        if (req.from_date != undefined && req.to_date != undefined)
            sql_search = "AND DATE_FORMAT(r.start_datetime,'%Y-%m-%d') >= '"+req.from_date+"' AND DATE_FORMAT(r.start_datetime,'%Y-%m-%d') <= '"+req.to_date+"'";
        var q=con.query("SELECT r.id as ride_id, r.driver_percent as driver_percent, r.start_datetime as insertdate, r.driver_earning as total,r.fleet_driver_earning as total_fleet,r.end_datetime as end_datetime,  u.name as name FROM tbl_ride as r JOIN tbl_user as u ON r.customer_id = u.id WHERE r.driver_id = "+req.user_id+" "+sql_search+" AND r.status IN('Confirmed', 'Completed')  ORDER BY r.id DESC LIMIT "+((req.page - 1) * globals.per_page)+","+ globals.per_page +"", function (err, result, fields){
            if (!err) {
                if (result[0] != undefined){
                    con.query("SELECT count(r.id) as total_ride, sum(r.driver_earning) as total_driver_earning, sum(r.fleet_driver_earning) as total_fleet_driver_earning FROM tbl_ride as r WHERE r.driver_id = "+req.user_id+" "+sql_search+" AND r.status IN('Confirmed', 'Completed') ", function (err, total_earning, fields){ 
                        //var data = {
                            data.total_ride = total_earning[0].total_ride, 
                            data.total_driver_earning = (total_earning[0].total_driver_earning != '0') ? (total_earning[0].total_driver_earning) : (total_earning[0].total_fleet_driver_earning),
                            data.result = result,
                        //}
                        callback(data,t('earning_details_found'), '1');
                    });
                
                }
                else{
                    callback(null, t('earning_details_not_found'), '2');
                }
            }
            else {
                callback(null, t('text_user_err'),'0');
            }
        });
    });
    },


    //update service 
    update_service : function(req, callback){
        con.query("UPDATE tbl_user SET ? WHERE id = '"+req.user_id+"' and user_type = 'Driver' ", {is_service : req.is_service}, function (err, result, fields) {
            if (!err) {
                if (req.is_service == 'On') {
                    var params = {
                        driver_id : req.user_id,
                        login_time : dateFormat('yyyy-mm-dd HH:MM:ss')
                    }
                    const selectUserService = "SELECT is_verified FROM tbl_user WHERE id= "+req.user_id;
                    con.query(selectUserService, (err, userService)=>{
                        if(userService[0].is_service ===  'Unverified' || userService[0].is_service ===  'Pending') {
                            callback(true, t('text_rest_driver_serviceoff'), 1);
                        } else{
                            params = {
                                driver_id : req.user_id,
                                login_time : dateFormat('yyyy-mm-dd HH:MM:ss')
                            }
                            con.query("INSERT INTO tbl_driver_service_login SET ?", params, function (err, result) {  });
                            callback(true, t('text_rest_driver_serviceon'), 1);
                        }
                    })

                }
                else {
                    var driver_data_query = "SELECT max(id) as last_login_id FROM tbl_driver_service_login WHERE driver_id = '"+req.user_id+"'";
                    
                    con.query(driver_data_query, function (err, driver_login_exists) {
                        if(!err){ 
                            if(driver_login_exists.length > 0){ //If exist login Time
                                var updateParams = {
                                    logout_time : dateFormat('yyyy-mm-dd HH:MM:ss'),
                                }
                                con.query('UPDATE tbl_driver_service_login SET ? WHERE id = ?', [updateParams, driver_login_exists[0].last_login_id], function (err, result, fields) {});
                            }
                        }
                    });
                    con.query("UPDATE tbl_driver_service_login SET ?", params, function (err, result) {  });
                    callback(true, t('text_rest_driver_serviceoff'), 1);       
                }
                
            } else {
                callback(undefined, t('text_rest_driver_service_fails'), 0);
            }  
        })
    },


    //update parcel service 
    parcel_on_off : function(req, callback){
        if (req.parcel == 'On') {
            const selectParcelUser = "SELECT is_parcel FROM tbl_user WHERE id="+req.user_id;
            con.query(selectParcelUser, (err, isParcel)=> {
                if(!err){
                    if(isParcel.length > 0){
                        if(isParcel[0].is_parcel === 'no'){
                            callback(isParcel[0].is_parcel, t('text_rest_driver_unverified'), 2);
                        }else{
                            con.query("UPDATE tbl_user SET ? WHERE id = '"+req.user_id+"' and user_type = 'Driver' ", {parcel : req.parcel}, function (err, result, fields) {});
                            callback(true, t('text_rest_driver_parcelon'), 1);
                        }
                    }else{
                        callback(null, "Parcel info not found", 2);
                    }
                }else{
                    callback(null, 'Something went wrong', 0);
                }
            })

        }
        else {
            con.query("UPDATE tbl_user SET ? WHERE id = '"+req.user_id+"' and user_type = 'Driver' ", {parcel : req.parcel}, function (err, result, fields) {});
            callback(true, t('text_rest_driver_parceloff'), 1);
        }
    },

    //update status 
    update_free_status: function(driver_id, status, callback) {
        con.query('UPDATE tbl_user SET ?  WHERE id= ?', [{
            is_free: status
        }, driver_id], (err, result) => {
            callback(true);
        });
    },

    /* update driver */
    update_driver: function (user_id, params) {
        con.query("UPDATE tbl_user SET ? WHERE id = "+user_id,params);
    },

    // update_ride
    update_ride: function (ride_id, params) {
        con.query("UPDATE tbl_ride SET ? WHERE id = "+id,params);
    },    

    /* update user device */
    update_user_device: function (user_id, params) {
        const selectToken = "SELECT * FROM tbl_user_device WHERE user_type = 'Driver' AND user_id="+user_id;
        con.query(selectToken, async (err, token) => {
            if(!err){
                if(token.length > 0){
                    await Client.del(token[0].token);
                }
            }
        })
        con.query("UPDATE tbl_user_device SET ? WHERE user_type = 'Driver' AND  user_id = "+user_id,params);
    },

    /* update user service off */
    update_service_query: function (user_id) {
        //var driver_data_query = "SELECT max(id) as last_login_id, logout_time FROM tbl_driver_service_login WHERE driver_id = '"+user_id+"'";                    
        var driver_data_query = "SELECT MAX(id) AS last_login_id, logout_time FROM tbl_driver_service_login"+
                                " WHERE driver_id = '"+user_id+"'"+
                                " GROUP BY id"+
                                " ORDER BY id DESC LIMIT 1";
        con.query(driver_data_query, function (err, driver_login_exists) {
            if(!err){ 
                if(driver_login_exists.length > 0){ //If exist login Time
                    var updateParams = {
                        logout_time : dateFormat('yyyy-mm-dd HH:MM:ss'),
                    
                    }
                    console.log('driver_login_exists[0].logout_time >>', driver_login_exists[0].logout_time);
                    if(driver_login_exists[0].logout_time == null || driver_login_exists[0].logout_time == '' || driver_login_exists[0].logout_time == undefined){
                        con.query('UPDATE tbl_driver_service_login SET ? WHERE id = ?', [updateParams, driver_login_exists[0].last_login_id], function (err, result, fields) {});
                    }else{
                        console.log('logout time already exists');
                    }
                    
                }
            }
        });
    },    

    //Insert when Driver service On
    update_service_login_query : function(user_id){
        var driver_data_query = "SELECT is_service FROM tbl_user"+
                                " WHERE id = '"+user_id+"'";

        con.query(driver_data_query, function (err, driver_login_exists) {
            if(!err){
                if(driver_login_exists.length > 0){ //If Driver Service On
                    if(driver_login_exists[0].is_service == 'On'){
                        var params = {
                            driver_id : user_id,
                            login_time : dateFormat('yyyy-mm-dd HH:MM:ss')
                        }
                        con.query("SELECT login_time from tbl_driver_service_login where driver_id="+user_id, (err, login_time)=>{
                            if(!err){
                                if(login_time.length > 0){
                                    con.query("UPDATE tbl_driver_service_login SET logout_time='"+ dateFormat('yyyy-mm-dd HH:MM:ss') + "' WHERE driver_id="+ user_id +" ORDER BY login_time DESC LIMIT 1");
                                }
                            }
                            con.query("INSERT INTO tbl_driver_service_login SET ?", params, function (err, result) {  });
                        });

                    }
                }
            }
        })
    },

    // update device
    update_device: function (req, callback) {
        var params = {
            device_type : req.device_type,
            device_token : req.device_token,
        }
        if(req.device_name != undefined){
            params['device_name'] = req.device_name
        }
        if(req.uuid != undefined){
            params['uuid'] = req.uuid
        }
        if(req.os_version != undefined){
            params['os_version'] = req.os_version
        }
        if(req.device_model != undefined){
            params['model_name'] = req.device_model
        }
        if(req.ip != undefined){
            params['ip'] = req.ip
        } 
        if(req.api_version != undefined){
            params['api_version'] = req.api_version
        } 
        con.query("UPDATE tbl_user_device SET ? WHERE user_id = '" + req.user_id + "' AND user_type = 'Driver' ", params);
        callback(true, t('device_updated_success'), 1);
    },

    /* update driver location */
    update_location: function(req,callback){
        var params  = {};
        /*if(req.location != undefined && req.location != ''){
            params.location=req.location;
        }*/
        if(req.latitude != undefined && req.latitude != ''){
            params.latitude=req.latitude;
        }
        if(req.longitude != undefined && req.longitude != ''){
            params.longitude=req.longitude;
        }
        let current_time = dateFormat('yyyy-mm-dd HH:MM:ss');
        params.last_update_location = current_time;
        /*if(req.ride_id != undefined && req.ride_id != ''){
            var ride_location = {driver_id:req.user_id, latitude: req.latitude, longitude: req.longitude, ride_id : req.ride_id};
            con.query('INSERT INTO tbl_ride_location SET ?', ride_location, function(err, result, fields) {});   
        }*/
        
        var ride_id = 0;
        if(req.ride_id != undefined && req.ride_id != ''){
            ride_id = req.ride_id;
        }
        /*common.check_current_zone(req.longitude, req.latitude, function (zone_info) {
            params.zone_id = zone_info;            
        });*/
        params.currently_online = 1;
        let h3_resolution_8 = req.h3_resolution_8 != undefined ?  req.h3_resolution_8 : Driver.get_req_h3_resolution_8(req.latitude, req.longitude);
        params.h3_resolution_8 = h3_resolution_8;
        //Insert into Ride Details Table for 
        var ride_location = {driver_id:req.user_id, latitude: req.latitude, longitude: req.longitude, ride_id : ride_id, insertdate: current_time};
        if(req.altitude != undefined || req.altitude != ''){
            ride_location['altitude'] = req.altitude;
        }
        //console.log('ride_location >> ', ride_location)
        con.query('INSERT INTO tbl_ride_location SET ?', ride_location, function(err, result, fields) {
          /*  if(!err){
                console.log('inserted locations');
            }else{
                console.log('error inserted locations');
            }*/
        });   
        //Now update user table location for find_nearby_driver query
        con.query("UPDATE tbl_user SET ? WHERE id = '"+req.user_id+"' and user_type = 'Driver' ", params, function (err, result_2, fields) {
            if (!err) {
                callback(params,t('driver_location_updated'),1);
            }
            else{
                callback(null, t('driver_location_updated_fails'),0);
            }
        });

        /*
        var MongoClient = require('mongodb').MongoClient;
        //Create a database named "mydb":
        var connectionString = "mongodb://localhost:27017/drldb";

        MongoClient.connect(connectionString, { useUnifiedTopology: true })
        .then(client => {
            console.log('Connected to Mongo Database');
            const db = client.db('drldb');
            const rideLocationCollection = db.collection('ride_location');
            rideLocationCollection.insertOne(ride_location)
            .then(result => {
                // console.log(result);
            })
            .catch(error => console.error(error));
        })
        .catch(error => console.error(error))
        */
        
        /* There is no need to update pre_location
        con.query("SELECT * FROM tbl_user WHERE id = '"+req.user_id+"' and user_type = 'Driver' ", params, function (err, result_2, fields) { 
            var resResult = result_2[0];
            console.log(resResult);
            if(resResult.latitude != undefined && resResult.latitude != ''){
                params.pre_latitude=resResult.latitude;
            }
            if(resResult.longitude != undefined && resResult.longitude != ''){
                params.pre_longitude=resResult.longitude;
            }  
            con.query("UPDATE tbl_user SET ? WHERE id = '"+req.user_id+"' and user_type = 'Driver' ", params, function (err, result_2, fields) {
                if (!err) {
                    callback(params,t('driver_location_updated'),1);
                }
                else{
                    callback(null, t('driver_location_updated_fails'),0);
                }
            });    
        });*/
       
    },

    get_req_h3_resolution_8 : function(latitude, longitude){
        return h3.geoToH3(latitude, longitude, 8);
    },

    /* send message */
    send_message : function( req, callback ) {
        var params = {
            'ride_id' : req.ride_id,
            'sender_id' : req.user_id,
            'sender_type' : req.sender_type,
            'receiver_id' : req.receiver_id,
            'receiver_type' : req.receiver_type,
            'message' : req.message,
        }
        if (req.imgUrl != undefined && req.imgUrl != '') {
            params.imgUrl = req.imgUrl;
        }
        con.query("INSERT INTO tbl_chat SET ?", params, function(err,result,fields){
            if (!err) {
                if (result.insertId > 0) {
                    Driver.get_sender_name(params,function(name){
                        
                        //prepare and send push notification to driver
                        common.prepare_notification({sender_id: params.sender_id,receiver_id: params.receiver_id , action_id: params.ride_id, msg: params.message, tag: 'NewMessage', title: 'New Message',sender_type:params.sender_type, receiver_type:params.receiver_type,title: 'NewMessage',status: 'NewMessage',field:name})
                        callback(null, t('text_message_send'),'1');
                    });
                }
                else {
                    //console.log(err)
                    callback(null, t('text_user_err'),'0');
                }
            }
            else {
                //console.log(err)
                callback(null, t('text_user_err'),'0');
            }
        });
    },

    /* get sender name */
    get_sender_name: function(params, callback) {
        con.query('Select name FROM tbl_user WHERE id="'+params.sender_id+'"', function(err, result, fields) {
            if (!err && result.length > 0) {
                callback(result[0].name)
            } else {
                callback(undefined)
            }
        })
    },

    /*chat_history */
    chat_history : function (req, callback) {
        con.query("SELECT *,CONVERT(message USING utf8) as message FROM tbl_chat where ride_id = '"+req.ride_id+"'", function(err, result, field){
            if(!err){
                if(result.length > 0){
                    callback(result, t('text_recent_chat_found'),'1');
                }else{
                    callback(null, t('text_recent_chat_not_found'),'2')
                }
            }else{
                // console.log(err)
                callback(null, t('text_user_err'),'0')
            }
        })      
    },    

    /* Logout */
    logout: function (user_id, callback) {
        var params = {
            login: 'Offline',
        }
        var serviceOff ={
            logout_time : dateFormat('yyyy-mm-dd HH:MM:ss')
        }
        Driver.update_driver(user_id, params);
        Driver.update_service_query(user_id);
        Driver.update_user_device(user_id,{token: '' , device_token: ''});
        
        callback(true, t('driver_logout'), 1);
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
           case 'android_driver':
               switch (req.notification_type) {
                   case 'notification':
                       notResult = await Client.get('android_driver_notification');
                       parseNotResult = JSON.parse(notResult);
                       callback(parseNotResult, t('notifications_list_found'), 1);
                       break;
                   case 'advert':
                       notResult = await Client.get('android_driver_advert');
                       parseNotResult = JSON.parse(notResult);
                       callback(parseNotResult, t('notifications_list_found'), 1);
                       break;
                   default:
                       break;
               }
               break;
           case 'ios_driver':
               switch (req.notification_type) {
                   case 'notification':
                       notResult = await Client.get('ios_driver_notification');
                       parseNotResult = JSON.parse(notResult);
                       callback(parseNotResult, t('notifications_list_found'), 1);
                       break;
                   case 'advert':
                       notResult = await Client.get('ios_driver_advert');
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
       }
       if(notResult ===''){
           var query = "SELECT title, content, image_url, insert_date FROM tbl_app_notifications WHERE FIND_IN_SET('"+req.user_type+"', user_type) AND status = 'active' AND type = '"+req.notification_type+"' ORDER BY id DESC LIMIT "+((req.page - 1) * globals.per_page)+","+ globals.per_page +"";
           //console.log(query);
           con.query(query, function (err, result, fields) {
               if (!err) {
                   if (result.length > 0) {
                       callback(result, t('notifications_list_found'), 1);
                       //callback(result);
                   }
                   else {
                       callback(null, t('notifications_list_notfound'), 2);
                   }
               }
               else {
                   callback(null, t('notifications_list_notfound'), 2);
               }
           });
       }

    },

    /*
    @driver_id, 
    For Driver settleMent Amount
    */
   driver_settlement_amount: function (req, callback) { //Call store procedure
    //var query = "CALL GetAllDriverSettlementByDriverIdAndDate ("+req.driver_id+", NULL, NULL)";
    var query ="SELECT * FROM tbl_driver_settlement_amount WHERE driver_id="+req.driver_id+"";
    //console.log(query);
    con.query(query, function (err, result, fields) {
            if (!err) { 
                if (result.length > 0) {
                    callback(result[0], t('driver_settlement_amount_found'), 1);
                    //callback(result);
                }
                else {
                    callback(null, t('driver_settlement_amount_not_found'), 2);
                }
            }
            else {
                callback(null, t('driver_settlement_amount_not_found'), 2);
            }
        });
    },

    /*
    @driver_id, 
    For Driver settleMent Amount
    */
    /*
    update_driver_settlement_amount: function (req, callback) { //Call store procedure
    var query = "SELECT * FROM tbl_driver_settlement_amount WHERE driver_id="+req.user_id;
    //console.log(query);
    con.query(query, function (err, result, fields) {
            if (!err) { 
                if (result.length > 0) {
                    //callback(result[0], t('driver_settlement_amount_found'), 1);
                    var params = {
                        driver_id: req.user_id,
                        current_adjust_amount: (result[0].current_adjust_amount + 12.00).toFixed(2),
                        last_adjust_amount: (result[0].current_adjust_amount + 12.00).toFixed(2),
                        last_ride_adjust_date_time: dateFormat('yyyy-mm-dd HH:MM:ss'),
                    };

                    //now update into the database
                    con.query("UPDATE tbl_driver_settlement_amount SET ? WHERE driver_id = "+req.user_id, params, function (err, result, fields) {
                        if (!err) {
                            callback('update Driver Data', t('driver_settlement_amount_found'), 1);
                        }
                        else {
                            callback(null, t('text_user_insert_err'), '0');
                        }
                    });
                }
                else {
                    //console.log("come here....");
                    //Insert into tbl_driver_settlement_amount, if the driver is not exist
                    var params = {
                        driver_id: req.user_id,
                        current_adjust_amount: '12.00',
                        last_adjust_amount: '12.00',
                        last_settlement_amount: '0.00',
                        last_ride_adjust_date_time: dateFormat('yyyy-mm-dd HH:MM:ss')
                    };      
                    //console.log(params);
                    con.query('INSERT INTO tbl_driver_settlement_amount SET ?', params, function (err, result, fields) {
                        if (!err) {
                            //console.log(result);
                            callback('inserted', t('driver_settlement_amount_found'), 1);
                        }
                        else {
                            callback(null, t('text_user_insert_err'), '0');
                        }
                    });
                    }
            }
            else {
                callback(null, t('driver_settlement_amount_not_found'), 2);

            }
        });
    },
    */

    /* add driver Prefered locations */
    add_driver_location_preference : function ( req, callback ) {
        var params = {
            driver_id: req.user_id,
            address: req.address,
            latitude : req.latitude,
            longitude : req.longitude,
            application_date : dateFormat('yyyy-mm-dd'),
            insert_time : dateFormat('yyyy-mm-dd HH:MM:ss'),
        };
        var query_for_record_today = "SELECT COUNT(id) AS Number FROM tbl_driver_prefered_location WHERE driver_id = "+req.user_id+" AND application_date = '"+dateFormat('yyyy-mm-dd')+"'";       
        con.query(query_for_record_today, function (err, CountResult, fields){
            if (!err) {
                var resResult = CountResult[0];
                if (resResult.Number > 1){
                        callback(null,t('already_exist_driver_location_preference'), '2');                
                }
                else{
                    //Query To Insert
                    con.query('INSERT INTO tbl_driver_prefered_location SET ?', params, function (err, result, fields) {
                        if (!err) {
                                callback('inserted', t('add_driver_location_preference'), 1);                                        
                        }
                        else {
                            callback(null, t('fail_driver_location_preference'), 0);
                        }
                    }); 

                }
            }
            else {
                callback(null, t('text_user_err'),'0');
            }
        });

 
    },

    //get Driver prefered Location today
    get_driver_preference_location_today : function( req, callback ){
        var query = "SELECT address FROM tbl_driver_prefered_location WHERE driver_id = "+req.user_id+" AND application_date = '"+dateFormat('yyyy-mm-dd')+"' ";
        //console.log(query);
        var q=con.query(query, function (err, result, fields){
            if (!err) {
                if (result.length > 0){
                        callback(result,t('get_driver_location_preference'), '1');                
                }
                else{
                    callback(null, t('not_found_driver_location_preference'), '2');
                }
            }
            else {
                callback(null, t('text_user_err'),'0');
            }
        });
    },

    /* verify referral code */ 
    verify_referral_code: function(req, callback) {
        con.query("SELECT id, referral_code FROM tbl_user WHERE referral_code = '" + req.referral_code + "' ", function (err, result, fields) {
            if (!err) {
                if (result[0] != undefined) {
                    callback(result[0], t('text_referral_code_is_available', { field: req.referral_code }), 1);
                }
                else {
                    callback(null, t('text_referral_coder_invalid', { field: req.referral_code }), 0);
                }
            }
            else {
                callback(null, t('text_user_err'), 0);
            }
        });
    },

    // get promocode type list
    get_current_promotion : function(req,callback) {
        var queryTargetPromotionHistory = "SELECT  tru.no_of_ride, tru.ride_amount,"+
                                          " tru.promotion_value, tru.status, tru.achive_no_of_ride, tru.achive_ride_amount"+
                                          " FROM tbl_ride_target_achivement AS tru"+
                                          " WHERE tru.driver_id = "+req.user_id+" ORDER BY tru.id DESC LIMIT "+((req.page - 1) * globals.per_page)+","+ globals.per_page +" ";
        //console.log('queryTargetPromotionHistory', queryTargetPromotionHistory);
        con.query(queryTargetPromotionHistory, function (historyErr, historyResult, fields) {
            if (!historyErr) {
            /*Current Target History Start*/
            var currentDateTime = dateFormat('yyyy-mm-dd HH:MM:ss');
            var query = "CALL RideTargetBonusAchivementByUserId('"+req.user_id+"', '"+currentDateTime+"',  @targetId, @numberOfRideQuantity, @rideAmountValue, @promotionValue, @fromDate, @toDate, @achiveNoOfRide, @achiveRideAmountValue)";
            //console.log(query);
            con.query(query, function (err, result, fields) {
                if (!err) {
                    //console.log(result);
                    if (result.length > 0) {
                        //dataResult[0] = result[0][0];
                        var dataResult = {
                            current_promotion : result[0][0], 
                            history : historyResult,
                        }
                        callback(dataResult, t('driver_promotion_found'), 1);    
                    }
                    else {
                        callback(null, t('driver_promotion_not_found'), 2);
                    }
                }
                else {
                    callback(null, t('text_user_err'), 0);
                }
            });
            /*Current Target History Close*/
            }else {
                callback(null, t('text_user_err'), 0);
            }
        });
    },

    //get earning details 
    driver_payment_history : function( req, callback ){
        var sql_search = "";
        if (req.from_date != undefined && req.to_date != undefined)
            sql_search = "AND DATE_FORMAT(insertdate,'%Y-%m-%d') >= '"+req.from_date+"' AND DATE_FORMAT(insertdate,'%Y-%m-%d') <= '"+req.to_date+"'";
            var query = "SELECT id, total_amount, gateway, merchantInvoiceNumber, insertdate FROM tbl_settlement_history WHERE user_id = "+req.user_id+" "+sql_search+" ORDER BY id DESC LIMIT "+((req.page - 1) * globals.per_page)+","+ globals.per_page +"";
            //console.log(query);
            con.query(query, function (err, result, fields){
                if (!err) {
                    if (result.length > 0) {
                        callback(result, t('driver_payment_details_found'), '1');                        
                    }
                    else{
                        callback(null, t('driver_payment_details_not_found'), '2');
                    }
                }
                else {
                    callback(null, t('text_user_err'),'0');
                }
            });
    },

    //get earning details 
    notification_for_service_on : function( req, callback ){
            if(req.status === 'Active'){
                common.prepare_notification({
                    sender_id: 1,
                    receiver_id: req.user_id,
                    action_id: 1,
                    receiver_type: 'Driver',
                    msg: t('driver_account_update_successfully'),
                    tag: 'AccountUpdate',
                    title: 'Account Update',
                    add_notification: 1,
                    'sender': "Admin",
                })
            }else if(req.status === 'Verified'){
                common.prepare_notification({
                    sender_id: 1,
                    receiver_id: req.user_id,
                    action_id: 1,
                    receiver_type: 'Driver',
                    msg: t('driver_account_update_successfully'),
                    tag: 'AccountVerify',
                    title: 'Account Verify',
                    add_notification: 1,
                    'sender': "Admin",
                })
            }else if(req.status === 'Pending'){
                common.prepare_notification({
                    sender_id: 1,
                    receiver_id: req.user_id,
                    action_id: 1,
                    receiver_type: 'Driver',
                    msg: t('driver_account_update_successfully'),
                    tag: 'AccountVerify',
                    title: 'Account Verify',
                    add_notification: 1,
                    'sender': "Admin",
                })
            }else if(req.status==='Payment'){
                common.prepare_notification({
                    sender_id: 1,
                    receiver_id: req.user_id,
                    action_id: 1,
                    receiver_type: 'Driver',
                    msg: t('push_msg_disbursed_successful', {field: req.amount}),
                    tag: 'AccountVerify',
                    title: 'Account Verify',
                    add_notification: 1,
                    'sender': "Admin",
                })
            }
            else if(req.status==='Collection'){
                common.prepare_notification({
                    sender_id: 1,
                    receiver_id: req.user_id,
                    action_id: 1,
                    receiver_type: 'Driver',
                    msg: t('push_msg_collection_successful', {field: req.amount}),
                    tag: 'AccountVerify',
                    title: 'Account Verify',
                    add_notification: 1,
                    'sender': "Admin",
                })
            }
            else{
                common.prepare_notification({
                    sender_id: 1,
                    receiver_id: req.user_id,
                    action_id: 1,
                    receiver_type: 'Driver',
                    msg: t('driver_account_update_successfully'),
                    tag: 'AccountVerify',
                    title: 'Account Verify',
                    add_notification: 1,
                    'sender': "Admin",
                })
            }
            
            callback(null, t('driver_account_update_successfully'),'1');
    },

    multiple_notification_for_vehicle : function( req, callback ) {
        console.log('req func--------->',req);
        let sql;
        let vehicleId=[];
        if(req.category_id) {
            console.log('category id------>', req.category_id);
            sql = "SELECT u.id, u.user_type, u.login, v.name FROM tbl_user u JOIN tbl_vehicle v ON u.vehicle_id = v.id WHERE user_type='Driver' AND vehicle_id=" + req.category_id + " AND phone=1983914998";
            vehicleId = "select id from tbl_vehicle where parent_id="+req.category_id+"";
        }else{
            sql = "SELECT u.id, u.user_type, u.login, v.name FROM tbl_user u JOIN tbl_vehicle v ON u.vehicle_id = v.id WHERE user_type='Driver'";
        }
        console.log('sql--------->', sql);
        con.query(vehicleId, function(err,parentExist, field){
            console.log('parent-------->',parentExist);
            if(parentExist){
                if(parentExist.length > 0){
                    let row = 0;
                    asyncLoop(parentExist, function (result, next) {
                        sql = "SELECT u.id, u.user_type, u.login, v.name FROM tbl_user u JOIN tbl_vehicle v ON u.vehicle_id = v.id WHERE user_type='Driver' AND vehicle_id=" + result.id + " AND phone=1983914998";
                        con.query(sql, function (err, result, field) {
                            if (err) {
                                callback(null, err.sqlMessage);
                            } else {
                                if (result.length > 0) {
                                    let row = 0;
                                    asyncLoop(result, function (result, next) {
                                        if (result.login === 'Online') {
                                            common.prepare_notification({
                                                sender_id: 1,
                                                receiver_id: result.id,
                                                action_id: 1,
                                                receiver_type: result.user_type,
                                                msg: req.message,
                                                tag: 'MultiNotification',
                                                title: result.name,
                                                add_notification: 1,
                                                'sender': "Admin",
                                            })
                                        }
                                        row++;
                                        next();
                                    });
                                }
                            }
                        });
                        row++;
                        next();
                    }, function () {
                        callback(null, t('multiple_notification_send'),'1')
                    })
                }
            } else{
                    con.query(sql, function (err, result, field) {
                        if (err) {
                            callback(null, err.sqlMessage);
                        } else {
                            if (result.length > 0) {
                                // asyncLoop(result, function (result, next) {
                                //     if (result.login === 'Online') {
                                //         common.prepare_notification({
                                //             sender_id: 1,
                                //             receiver_id: result.id,
                                //             action_id: 1,
                                //             receiver_type: result.user_type,
                                //             msg: req.message,
                                //             tag: 'MultiNotification',
                                //             title: result.name,
                                //             add_notification: 1,
                                //             'sender': "Admin",
                                //         })
                                //     }
                                //     row++;
                                //     next();
                                // }, function () {
                                //     setImmediate(callback(null, t('multiple_notification_send'),'1'));
                                // });
                                Promise.all(result.map(result=> {
                                        console.log('promise result--------->', result.id);
                                        if (result.login === 'Online') {
                                            console.log('called');
                                            common.prepare_notification({
                                                sender_id: 1,
                                                receiver_id: result.id,
                                                action_id: 1,
                                                receiver_type: result.user_type,
                                                msg: req.message,
                                                tag: 'MultiNotification',
                                                title: result.name,
                                                add_notification: 1,
                                                'sender': "Admin",
                                            })
                                        }
                                    },function(){
                                        callback(null, t('multiple_notification_send'),'1')
                                    }
                                ))
                            } else {
                                callback(result);
                            }
                        }
                    });
                }

        });
    },


    //Driver Leader Board
    driver_leader_board : function( req, callback ){
        let query_type = "";
        let order_by = "";
        if(req.type == 'no_of_ride'){
            query_type = " COUNT(tr.id) AS number_of_ride, ";
            order_by = "number_of_ride DESC";
        }else{
            query_type = " SUM(tr.driver_earning) AS driver_earning, ";
            order_by = "driver_earning DESC";
        }
        var leader_query = "SELECT "+ query_type +
                    " tu.name AS driver_name, tu.rating AS driver_rating"+
                    " FROM tbl_ride AS tr"+
                    " LEFT JOIN tbl_user AS tu ON tu.id = tr.driver_id"+
                    " WHERE tr.status IN ('Confirmed', 'Completed')"+ 
                    " AND tr.insertdate >= '"+dateFormat('yyyy-mm-dd')+"'"+
                    " GROUP BY tr.driver_id"+
                    " ORDER BY "+order_by+
                    " LIMIT 10";
        //console.log(leader_query);
        con.query(leader_query, function (err, result, fields){
            if (!err) {
                if (result.length > 0) {
                    callback(result, t('driver_leaderboard_found'), '1');                        
                }
                else{
                    callback(null, t('driver_leaderboard_notfound'),'2');
                }
            }
            else {
                callback(null, t('text_user_err'),'0');
            }
        });
    },

    make_driver_free_on_schedule_ride : function( req, callback ){ 
        con.query('UPDATE tbl_user  SET ?  WHERE id=?', [{ is_free: 'Free'}, req.user_id],function(err){
            if(!err){
                callback(req.user_id, t('driver_free'),'1');
            }else{
                callback(null, t('driver_not_free'),'2');
            }
        });
    },

    /* Apply Parcel save data in Drivber Details */
    apply_driver_parcel : function(req, callback) {
        var where = "driver_id = '" + req + "'";
        var params = {
            apply_parcel : 1,
        };
        //console.log('where >>', req);
        con.query("UPDATE tbl_driver_details SET ? WHERE "+where, params, function (err, result, fields) {
            if (!err) {
                callback(params, t('driver_parcel_apply_added'), 1);
            }
            else {
                callback(null, t('driver_parcel_applied_not_added'), 0);
            }
        });
    },

    /* Apply Parcel save data in Drivber Details */
    apply_driver_parcel_current_status : function(req, callback) {
        var query = "select tu.is_parcel, tdd.apply_parcel from tbl_user as tu"+
                    " left join tbl_driver_details as tdd on tu.id = tdd.driver_id"+
                    " where tu.id = "+req+" AND"+
                    " tu.user_type = 'Driver'";        
        con.query(query, function (err, result, fields) {
            if (!err) {
                callback(result, t('driver_parcel_info_found'), 1);
            }
            else {
                callback(null, t('driver_parcel_info_not_found'), 0);
            }
        });
    },

    lookup_polygon : function(req, callback) {
        console.log('req >>', req);
        var output = common.check_dhaka_city_corporation(req.lon, req.lat);
        console.log('output >>', output);
        callback(output, t('driver_parcel_info_found'), 1);
    },

    /* List of referrer drivers name with no of ride*/
    referrer_user_list: (req,callback)=>{
        const selectReferralUserWithNoOfRide = "SELECT tu.name, " +
        "CASE WHEN EXISTS(SELECT id FROM tbl_ride WHERE id=tr.id AND STATUS IN ('Completed', 'Confirmed')) > 0 " +
        "THEN COUNT(tr.id) ELSE 0 END AS number_of_ride, tv.vehicle_type FROM tbl_user AS tu " +
        "LEFT JOIN tbl_referral_use AS tru ON tru.user_id = tu.id " +
        "LEFT JOIN tbl_ride AS tr ON tu.id = tr.driver_id " +
        "LEFT JOIN tbl_vehicle AS tv ON tv.id = tu.vehicle_id " +
        "WHERE referral_user= " + req.user_id + " AND tu.insertdate > '2022-01-15 00:00:01' " +
        "AND tu.user_type='Driver'  GROUP BY tru.user_id ORDER BY tru.user_id " +
            "LIMIT "+((req.page - 1) * globals.per_page)+","+ globals.per_page +"";

        // const selectTotalReferralUserWithNoOfRide = "SELECT tu.name, " +
        //     "CASE WHEN EXISTS(SELECT id FROM tbl_ride WHERE id=tr.id AND STATUS IN ('Completed', 'Confirmed')) > 0 " +
        //     "THEN COUNT(tr.id) "+
        //     "ELSE 0 "+
        //     "END "+
        //     "AS number_of_ride, "+
        //     "tv.vehicle_type "+
        //     "FROM tbl_user AS tu "+
        //     "LEFT JOIN tbl_referral_use AS tru "+
        //     "ON tru.user_id = tu.id "+
        //     "LEFT JOIN tbl_ride AS tr "+
        //     "ON tu.id = tr.driver_id "+
        //     "LEFT JOIN tbl_vehicle AS tv " +
        //     "ON tv.id = tu.vehicle_id " +
        //     "WHERE referral_user= "+ req.user_id +
        //     "  AND tu.insertdate > '2021-12-01 00:00:00' "+
        //     " AND tu.user_type='Driver' "+
        //     " GROUP BY tru.user_id" +
        //     " ORDER BY tru.user_id DESC ";
        const totalBonusPoint = "SELECT SUM(amount) AS amount FROM tbl_wallet WHERE driver_id = "+ req.user_id +" AND campaign_id = 1";
    // con.query(selectTotalReferralUserWithNoOfRide, (err, totalNoOfRide)=>{
    //     if(!err){
    //         if(totalNoOfRide.length > 0){
        con.query(totalBonusPoint, (err, totalPoint)=>{
            con.query(selectReferralUserWithNoOfRide, (err, referralUserWithNoOfRide)=> {
                if(!err){
                    if(referralUserWithNoOfRide.length > 0){
                        const rideTargets = [];
                        let rideWithPoints;
                        let point = (totalPoint.length > 0 && totalPoint[0].amount != undefined) ? totalPoint[0].amount : 0;
                        referralUserWithNoOfRide.map(ride => {
                            let rideTarget;
                            if(ride.vehicle_type === 'Bike'){
                                rideTarget = {
                                    ...ride,
                                    ride_target: 1,
                                }
                            }
                            if(ride.vehicle_type === 'Car'){
                                rideTarget = {
                                    ...ride,
                                    ride_target: 1,
                                }
                            }
                            rideTargets.push(rideTarget);
                        });
                            rideWithPoints ={
                                rides: rideTargets,
                                total_point: point
                            }
                            callback(rideWithPoints, 'Fetching Referred Users List successful', 1);
                    } else if(referralUserWithNoOfRide.length <= 0 && req.page == 1){
                        callback({ total_point: totalPoint[0].amount }, 'Yet you did not refer anyone! Refer \'Digital Ride\' to your friends and family and earn 100 bonus points upon completion of your referee\'s first bike ride and 200 bonus points for the first car ride.', 2);
                    }else{
                        callback(null, 'No data found', 2);
                    }
                } else{
                    console.log('error--------->', err);
                    callback(0, 'Something Went Wrong', 0);
                }
            })
        })

    //         } else if( totalNoOfRide == undefined && req.page == 1){
    //             callback(null, 'Yet you did not refer anyone! Refer \'Digital Ride\' to your friends and family and earn 100 bonus points upon completion of your referee\'s first bike ride and 200 bonus points for the first car ride.', 2);
    //         }else{
    //             callback(null, 'No data found', 2);
    //         }
    //
    //     }else{
    //         console.log('err-------->', err);
    //         callback(null, 'Something Went Wrong', 2);
    //     }
    //
    // });

    },

    /* List of referrer customers name with no of ride*/
    referrer_user_customer_list: (req,callback) => {
        const selectReferralUserWithNoOfRide = "SELECT tu.id, tu.name " +
            " FROM tbl_referral_use AS tru " +
            " LEFT JOIN tbl_user AS tu " +
            " ON tu.id = tru.user_id " +
            " WHERE tru.referral_user = " + req.user_id +
            " AND tru.user_type = 'Customer' AND tru.insertdate >= '2022-01-15 00:00:01' "+
            " GROUP BY tu.id " +
            " ORDER BY tu.id ASC " +
            " LIMIT "+((req.page - 1) * globals.per_page)+","+ globals.per_page +"";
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
        const totalBonusPoint = "SELECT SUM(amount) AS amount FROM tbl_wallet WHERE driver_id = "+ req.user_id +" AND campaign_id = 1";
        // con.query(selectTotalReferralUserWithNoOfRide, (err, totalNoOfRide)=> {
        //     if (!err) {
        //         if (totalNoOfRide.length > 0) {
        con.query(totalBonusPoint, (err, totalPoint)=>{
            con.query(selectReferralUserWithNoOfRide, (err, referralUserWithNoOfRide)=> {
                    if(!err){
                        if(referralUserWithNoOfRide.length > 0) {
                            const rideTargets = [];
                            let rideWithPoints;
                            let point = (totalPoint.length > 0 && totalPoint[0].amount != undefined) ? totalPoint[0].amount : 0.00;
                            referralUserWithNoOfRide.map(ride => {
                                const selectNoOfRide = "SELECT tr.is_direct_booking, tv.vehicle_type FROM tbl_ride AS tr " +
                                    "LEFT JOIN tbl_vehicle AS tv ON tr.vehicle_id = tv.id " +
                                    " WHERE tr.customer_id = " + ride.id + " AND tr.STATUS IN('Completed', 'Confirmed') AND tr.is_direct_booking = 'yes' ";
                                con.query(selectNoOfRide, (err, noOfRide) => {
                                    let rideTarget;
                                    if (noOfRide.length > 0) {
                                        rideTarget = {
                                            ...ride,
                                            number_of_ride: 1,
                                            ride_target: 1,
                                        }
                                    } else {
                                        rideTarget = {
                                            ...ride,
                                            number_of_ride: 0,
                                            ride_target: 1,
                                        }
                                    }

                                    rideTargets.push(rideTarget);
                                    if(referralUserWithNoOfRide.length === rideTargets.length){
                                        rideWithPoints = {
                                            rides: rideTargets,
                                            total_point: point
                                        }
                                        callback(rideWithPoints, 'Fetching Referred Users List successful', 1);
                                    }
                                });
                            })
                        }
                          else if(referralUserWithNoOfRide.length <= 0  && req.page == 1){
                            callback({ total_point: totalPoint[0].amount }, 'Yet you did not make any new customer direct booking! Ask your customer, if he/she is not registered with digital ride, hire him with direct call and earn extra 50 bonus points for all any new customer.', 2);
                        }else{
                            callback(null, 'No data found', 2);
                        }
                    } else{
                        console.log('error--------->', err);
                        callback(0, 'Something Went Wrong', 0);
                    }


            })
        })

        //         } else if(totalNoOfRide == undefined && req.page == 1){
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

    driver_daily_data_insert : async function(req, callback) {
        const DriverTrips = require('./driver_schema');
        let driver_ride_info = new DriverTrips({
                                driver_id :57, 
                                no_of_ride : 5, 
                                income : 145.00, 
                                online_hr : 13.33,
                                promotions_income : 110.00,
                                operation_date  : '2021-02-01'
                            });
        console.log('driver_ride_info', driver_ride_info)
        const mongoose = require('mongoose');
        const connectionString = "mongodb://localhost:27017/Ride_Share";

        await mongoose.connect(connectionString);
        const driverOnline = await driver_ride_info.save();
        console.log('driver online----->', driverOnline)
        callback(driverOnline, t('data insert Success'), 1);
        
    },


    insert_daily_data : async function(req, callback) {
        const DriverTrips = require('./driver_schema');
        let driver_ride_info = new DriverTrips({
                                driver_id :57, 
                                no_of_ride : 5, 
                                income : 145.00, 
                                online_hr : 13.33,
                                promotions_income : 110.00,
                                operation_date  : '2021-02-01'
                            });
        //console.log('driver_ride_info', driver_ride_info)
        const mongoose = require('mongoose');
        const connectionString = "mongodb://localhost:27017/Ride_Share";
        let selectAllRide = "SELECT * FROM tbl_ride where insertdate >= '2022-03-01'";

        con.query(selectAllRide, (err, getAllRideParticularDay)=>{
            console.log('error >> ', err);
            if(!err){
                console.log('getAllRideParticularDay >> ', JSON.stringify(getAllRideParticularDay) );
                // await mongoose.connect(connectionString);
                // const driverOnline = await driver_ride_info.save();
                callback(1, t('data insert Success'), 1);
            }else
            {
                callback(0, t('data insert not Success'), 0);
            }            
        });  
    },

    get_driver_comission: async function (req, callback) {
        let keyName = 'driver_comission_Bike';
        if( req.parent_id == "1" ){
            keyName = 'driver_comission_Bike';
        }else if(req.parent_id == "2"){
            keyName = 'driver_comission_Car';
        }else if(req.parent_id == "3"){
            keyName = 'driver_comission_Cng';
        }else if(req.parent_id == "4"){
            keyName = 'driver_comission_Micro_Bus';
        }else if(req.parent_id == "5"){
            keyName = 'driver_comission_Ambulance';
        }else{
            keyName = 'driver_comission_Cycle';
        }
       let notResult = await Client.get(keyName);
       let parseNotResult = JSON.parse(notResult);
       //console.log('notResult && keyName >>', notResult +' >>> '+keyName);
       if(parseNotResult){
           //console.log('come here ........', parseNotResult);
            callback(parseNotResult, t('driver_comission_found'), 1);
       }else{ 
        //console.log('Redish not found')
        const query = "SELECT start_time, end_time, driver_percent, owner_percent from tbl_driver_commission WHERE parent_id="+req.parent_id+" AND status = 'enable'";
        con.query(query, async (err, driverComissionResults)=> {
            if(!err){
                callback(driverComissionResults, t('driver_comission_found'), 1);
            }else{
                callback(null, t('driver_comission_not_found'), 1);
            }       
        });
       }
    },
    
    /* To send notification to the Driver for updated comission Fare*/
    vehicle_driver_comission_notification: function (req, callback) {
        if(req.security_key === "DRL@2021Abdullah"){
            common.prepare_notification({
                sender_id: 1,
                sender: "Admin",
                receiver_type: 'AllDriver',
                action_id: 1,
                msg: "1",
                tag: 'UpdateDriverComission',
                title: 'Update',
                status: 'Update',
                updated: 1,
                topic_name: 987654321
            });
            const selectVersion = "SELECT version FROM `tbl_driver_commission` WHERE parent_id="+req.parent_id
            con.query(selectVersion, (err, version)=> {
                if(version.length > 0){
                    let count = parseInt(version[0].version);
                    count++;
                    const updateParam = {
                        version: count
                    }
                    const updateVersionQuery = "UPDATE tbl_driver_commission SET ?";
                    con.query(updateVersionQuery, updateParam, (err, result)=>{});
                }
            })
            callback(null,"update Driver Comission changed for sending notification received successfully", 1);
        }


    },


}
module.exports = Driver;