const Client = require('../../../config/redis-client');
const dateFormat = require("dateformat");
var con = require('../../../config/database');
const globals = require('../../../config/constants');
const {t} = require('localizify');
const common = require('../../../config/common');
const h3 = require("h3-js");
var AWS = require('aws-sdk');
const asyncLoop = require('node-async-loop');
const randomstring = require("randomstring");
const { nanoid } = require("nanoid");
const { customAlphabet }  = require("nanoid");
//const { Service } = require('aws-sdk');

const Parcel = {
    /* Add parcel business*/
    add_parcel_business_info: function (req, callback) {
        let params = {
            user_id: req.user_id,
            business_name: req.business_name,
            business_address: req.business_address,
            b_latitude: req.b_latitude,
            b_longitude: req.b_longitude,
            b_phone_country_code : req.b_phone_country_code,
            b_phone: req.b_phone,
            b_type: req.b_type,
            insert_date: dateFormat('yyyy-mm-dd HH:MM:ss'),
            email:req.email
        }
        //Check whether parcel business already exist
        const selectBusinessInfoQuery = "SELECT id FROM tbl_parcel_business_info WHERE user_id = '" + req.user_id + "'";
        // console.log('selectBusinessInfoQuery >>', selectBusinessInfoQuery);
        con.query(selectBusinessInfoQuery, function (err, result, fields) {
            console.log("PARAMS",params)
            if (!err) {
                if (result.length > 0) {
                    callback(null, t('parcel_business_exist'), '0');
                }else{ //if not exist then insert
                    con.query("INSERT INTO tbl_parcel_business_info SET ?", params, function (err, result, fields) {
                        console.log("ERROR",err)
                        if (!err) {
                            callback(result, t('parcel_business_added_success'), '1');
                        } else {
                            callback(null, t('parcel_business_insert_err'), '0');
                        }
                    });
                }
            }
        });

    },

    /* Add parcel business*/
    add_parcel_business_outlet: function (req, callback) {
        var params = {
            business_id: req.business_id,
            outlet_name: req.outlet_name,
            outlet_address: req.outlet_address,
            o_latitude: req.o_latitude,
            o_longitude: req.o_longitude,
            insert_date: dateFormat('yyyy-mm-dd HH:MM:ss'),
        }
        //console.log('param', params);
        con.query("INSERT INTO tbl_parcel_business_outlet SET ?", params, function (err, result, fields) {
            if (!err) {
                callback(result, t('parcel_business_outlet_added_success'), '1');
            } else {
                callback(null, t('parcel_business_outlet_insert_err'), '0');
            }
        });
    },

    // get parcel business info
    get_parcel_business_info: function (user_id, callback) {
        con.query("SELECT * FROM tbl_parcel_business_info WHERE user_id = '" + user_id + "'", function (err, result, fields) {
            if (!err && result.length > 0) {
                callback(result, t('get_parcel_business_info'), 1);
            } else {
                callback(null, t('not_get_parcel_business_info'), 2);
            }
        });
    },

    /* Add parcel business*/
    add_parcel_business_order: function (req, callback) {
        var params = {
            business_id: req.business_id,
            customer_name: req.customer_name,
            customer_country_code: req.customer_country_code,
            customer_phone: req.customer_phone,
            delivery_address: req.delivery_address,
            delivery_latitude: req.delivery_latitude,
            delivery_longitude: req.delivery_longitude,
            delivery_address: req.delivery_address,
            amount: req.amount,
            total_amount: req.total_amount,
            insert_date: dateFormat('yyyy-mm-dd HH:MM:ss'),
        }
        if(req.outlet_id != undefined && req.outlet_id != ""){
            params['outlet_id'] = req.outlet_id;
        }
        if(req.pickup_address != undefined && req.pickup_address != ""){
            params['pickup_address'] = req.pickup_address;
        }
        if(req.pickup_latitude != undefined && req.pickup_latitude != ""){
            params['pickup_latitude'] = req.pickup_latitude;
        }
        if(req.pickup_longitude != undefined && req.pickup_longitude != ""){
            params['pickup_longitude;'] = req.req.pickup_longitude;
        }
        if(req.base_fare != undefined && req.base_fare != ""){
            params['base_fare'] = req.base_fare;
        }
        if(req.rate_per_km != undefined && req.rate_per_km != ""){
            rules['rate_per_km'] = req.rate_per_km;
        }
        if(req.rate_per_min != undefined && req.rate_per_min != ""){
            params['rate_per_min'] = '';
        }
        if(req.price_ratio != undefined && req.price_ratio != ""){
            params['price_ratio'] = req.price_ratio;
        }
        if(req.surge != undefined && req.surge != ""){
            rules['surge'] = req.surge;
        }
        if(req.discount_amount != undefined && req.discount_amount != ""){
            params['discount_amount'] = req.discount_amount;
        }
        if(req.fixed_amount != undefined && req.fixed_amount != ""){
            params['fixed_amount'] = req.fixed_amount;
        }
        if(req.fixed_amount != undefined && req.fixed_amount != ""){
            rules['fixed_amount'] = req.fixed_amount;
        }
        //console.log('param', params);
        con.query("INSERT INTO tbl_parcel_business_outlet SET ?", params, function (err, result, fields) {
            if (!err) {
                callback(result, t('parcel_business_outlet_added_success'), '1');
            } else {
                callback(null, t('parcel_business_outlet_insert_err'), '0');
            }
        });
    },

    // add corporate place an order
    add_corporate_place_order: function (req, callback) {
        try{
            const nanoid = customAlphabet('1234567890ABCDEFGHIJKLMNOPQRSTUVWXYZ', 14);
            const businessInfoOfUser = "SELECT id, business_name, business_address, b_latitude, b_longitude, b_phone, b_type, fix_price FROM tbl_parcel_business_info WHERE user_id = " + req.user_id + " AND STATUS='Active' AND is_approved = 'yes'";
            con.query(businessInfoOfUser, (err, businessInfo) => {
                if(!err){//if business exist then proceed to insert parcel items
                    //console.log('req.parcel_list.length >>', req.parcel_list.length);
                    let length_of_parcel = req.parcel_list.length;
                    let counter = 0;
                    for (var i = 0; i < req.parcel_list.length; i++) {
                        
                        let parcel_obj = req.parcel_list[i];
                        let param = {
                            parcel_id : nanoid(),
                            customer_id: req.user_id,
                            business_id: businessInfo[0].id,

                            pickup_address: parcel_obj.pickup_address,
                            pickup_latitude: parcel_obj.pickup_latitude,
                            pickup_longitude: parcel_obj.pickup_longitude,
                            

                            dropoff_address: parcel_obj.dropoff_address,
                            dropoff_latitude: parcel_obj.dropoff_latitude,
                            dropoff_longitude: parcel_obj.dropoff_longitude,
                            
                            customer_name : parcel_obj.parcel_receiver_name,
                            customer_country_code: parcel_obj.parcel_receiver_country_code,
                            customer_phone: parcel_obj.parcel_receiver_phone,

                            parcel_type : parcel_obj.parcel_type,
                            parcel_pay_by : parcel_obj.parcel_pay_by,
                            parcel_weight: parcel_obj.parcel_weight,

                            item_price : parcel_obj.item_price,
                            cash_collection :  parcel_obj.cash_collection ? parcel_obj.cash_collection : parcel_obj.item_price,
                            delivery_charge: parcel_obj.delivery_charge,
                            is_item_price_paid : parcel_obj.is_item_price_paid,
                            parcel_pay_by : parcel_obj.parcel_pay_by,
                            customer_order_no: parcel_obj.customer_order_no,
                            status : 'pending',
                            pickup_h3_resolution_8: Parcel.get_req_h3_resolution_8(parcel_obj.pickup_latitude, parcel_obj.pickup_longitude),
                            dropoff_h3_resolution_8: Parcel.get_req_h3_resolution_8(parcel_obj.dropoff_latitude, parcel_obj.dropoff_longitude),
                            insert_date: dateFormat('yyyy-mm-dd HH:MM:ss')
                        };
                        //console.log('param >>>>>....', param);
                        con.query('INSERT INTO tbl_parcel_delivery SET ?', param, function (err, result, fields) {
                            
                            if (!err) {          
                                counter = Number(counter + 1) ;
                                //console.log('counter >> ', counter);                  
                                if(counter === length_of_parcel){
                                    //console.log('counter &  length_of_parcel>>>........', counter + ' >>> '+ length_of_parcel);
                                    callback(result.insertId, t('corporate_parcel_added_successfully'), 1);
                                }

                            } else {
                                callback(null, t('corporate_parcel_fails_to_added'), 0);
                            }
                        });
                    }
                }else{
                    callback(null, 'Business info of user not found', 2);
                }
                
            })
        } catch(err){
            console.log('err >>', err);
            return err;
        }
    },

    // get my corporate parcel, with paging
    get_my_parcel: function (req, callback) {       
        let completedCondition = req.status ==  undefined ? "" :  " AND r.status IN ( '"+req.status+"' )";
        let sql = "SELECT r.id, r.customer_order_no, r.customer_name, r.dropoff_address, r.pickup_address, r.parcel_pay_by, "+
                  "r.parcel_weight, r.item_price, r.delivery_charge, r.status, r.insert_date" +
            " FROM tbl_parcel_delivery as r" +
            " WHERE r.customer_id = " + req.user_id + 
            completedCondition +
            " ORDER BY r.id DESC LIMIT " + ((req.page - 1) * globals.per_page) + "," + globals.per_page + "";
        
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
    },

    // Assign ride to Driver
    corporate_parcel_assign_driver: function (req, callback) {       
        //let completedCondition = req.status ==  undefined ? "" :  " AND r.status IN ( '"+req.status+"' )";
        let sql = "SELECT r.id, r.customer_order_no, r.customer_name, r.dropoff_address, r.pickup_address, r.parcel_pay_by, "+
                    "r.parcel_weight, r.item_price, r.delivery_charge, r.status, r.insert_date" +
            " FROM tbl_parcel_delivery as r" +
            " WHERE r.assign_driver_id = " + req.user_id +
            " AND id in ("+req.ride_id+")";
        
        //console.log(sql);
        con.query(sql, function (err, myrides, fields) {
            if (!err) {
                if (myrides.length > 0) {
                    common.prepare_notification({
                        sender_id: 1,
                        name: 'Corporate Parcel',
                        sender_type: 'Customer',
                        receiver_type: 'Driver',
                        receiver_id: req.user_id,
                        action_id: myrides[0].id,
                        msg: t('push_new_corporate_ride_request'),
                        tag: 'Corporate_parcel_request',
                        title: 'Corporate_parcel_request',
                        status: 'Corporate_parcel_request',
                        pickup_address: myrides[0].pickup_address,
                        dropoff_address: myrides[0].dropoff_address,
                        add_notification: 1,
                    });
                    callback(myrides, t('corporate_ride_assigned'), '1');
                } else {
                    callback(null, t('corporate_ride_not_assigned'), '2');
                }
            } else {
                callback(null, t('text_user_err'), 0);
            }
        });
    },

    // Assign ride to Driver
    driver_corporate_parcel_list: async function (req, callback) { 
        let array = req.status.split(',');
        let status_generator = array.join("','");
        const final_status_generator = "'"+status_generator+"'";
        /*for Date wise query parameter*/
        let start_date = '';
        let end_date = '';
        if(req.start_date == undefined && req.end_date == undefined){
            //if start date not given then start time before 1 year, all assigned and picked_up items
            start_date = dateFormat("yyyy") -1+'-' + dateFormat("mm-dd")+' 00:00:00';
            end_date = dateFormat("yyyy-mm-dd")+' 23:59:59';
        }else{
            start_date = req.start_date;
            end_date = req.end_date;
        }
        
        /*for Date wise query parameter finish*/
        //console.log('status_generator >>', status_generator);
        let sql = "SELECT r.id, r.customer_order_no, r.customer_name, r.dropoff_address, r.pickup_address, r.parcel_pay_by, "+
                    "r.parcel_weight, r.item_price, r.cash_collection, r.delivery_charge, r.discount_amount, r.status, " +
                    "r.is_item_price_paid, r.customer_country_code as phone_country_code, "+ 
                    "r.final_detination, r.customer_phone, r.pickup_latitude, r.pickup_longitude, r.dropoff_latitude, r.dropoff_longitude, r.insert_date," +
                    " pnr.id as sub_n_route_id, pnr.status as sub_status, pnr.pickup_address as sub_pickup_address, pnr.pickup_latitude as sub_pickup_latitude, pnr.pickup_longitude as sub_pickup_longitude,"+
                    " pnr.dropoff_address as sub_dropoff_address, pnr.dropoff_latitude as sub_dropoff_latitude, pnr.dropoff_longitude as sub_dropoff_longitude,"+
                    " tpbi.business_name as merchant_name"+
            " FROM tbl_parcel_delivery as r" +
            " LEFT JOIN tbl_parcel_business_info as tpbi"+
            " ON r.business_id = tpbi.id"+
            " LEFT JOIN("+
            "    SELECT *, ROW_NUMBER() OVER(PARTITION BY parcel_id ORDER BY id DESC) AS RowNo"+
            "    FROM tbl_parcel_n_route"+
            " ) AS pnr ON r.id = pnr.parcel_id AND pnr.RowNo=1"+
            " WHERE r.assign_driver_id = " + req.user_id +
            //" AND r.id = (Select MAX(id) from tbl_parcel_n_route as pnr where r.id=pnr.parcel_id)"+
            " AND r.status in ("+final_status_generator+")" +
            //for date wise query
            " AND r.insert_date BETWEEN '" + dateFormat(start_date, "yyyy-mm-dd HH:MM:ss")+"' AND '" + dateFormat(end_date, "yyyy-mm-dd HH:MM:ss")+"'" +
            " ORDER BY id DESC LIMIT "+ ((req.page - 1) * globals.per_page) + "," + globals.per_page;
        //console.log('sql >> ', sql);
        var mainParcelRide = [];   
        let row = 0; 
        con.query(sql, function (err, myrides, fields) {
            if (!err) {
                if (myrides.length > 0) {
                    asyncLoop(myrides, function (myride, next){
                        if(myride.final_detination =='no'){ //jodi final destination a nah hoi
                            // let datareturn  = Parcel.getSubParcelRoute(myride);
                            // console.log('datareturn >> ', datareturn);
                            mainParcelRide[row] = {
                                id : myride.id,
                                merchant_name : myride.merchant_name,
                                customer_order_no: myride.customer_order_no,
                                customer_name: myride.customer_name,
                                dropoff_address: myride.sub_dropoff_address,
                                pickup_address: myride.sub_pickup_address,
                                parcel_pay_by : myride.parcel_pay_by,
                                item_price : myride.cash_collection ? myride.cash_collection : myride.item_price,
                                cash_collection : myride.cash_collection,
                                delivery_charge : Number(myride.delivery_charge - myride.discount_amount),
                                status : myride.sub_status,
                                is_item_price_paid : myride.is_item_price_paid,
                                phone_country_code : myride.phone_country_code,
                                customer_phone : myride.customer_phone,
                                final_detination : myride.final_detination,
                                pickup_latitude : myride.sub_pickup_latitude,
                                pickup_longitude : myride.sub_pickup_longitude,
                                dropoff_latitude : myride.sub_dropoff_latitude,
                                dropoff_longitude : myride.sub_dropoff_longitude,
                                final_detination : myride.final_detination,
                                sub_n_route_id : myride.sub_n_route_id,
                            }
                            //console.log('mainParcelRide >> length >>', mainParcelRide.length);
                            row++;
                            next();
                        }else{
                            mainParcelRide[row] = {
                                id : myride.id,
                                merchant_name : myride.merchant_name,
                                customer_order_no: myride.customer_order_no,
                                customer_name: myride.customer_name,
                                dropoff_address: myride.dropoff_address,
                                pickup_address: myride.pickup_address,
                                parcel_pay_by : myride.parcel_pay_by,
                                item_price : myride.cash_collection ? myride.cash_collection : myride.item_price,//myride.item_price,
                                delivery_charge : Number(myride.delivery_charge - myride.discount_amount),
                                status : myride.status,
                                is_item_price_paid : myride.is_item_price_paid,
                                phone_country_code : myride.phone_country_code,
                                customer_phone : myride.customer_phone,
                                final_detination : myride.final_detination,
                                pickup_latitude : myride.pickup_latitude,
                                pickup_longitude : myride.pickup_longitude,
                                dropoff_latitude : myride.dropoff_latitude,
                                dropoff_longitude : myride.dropoff_longitude,
                                final_detination : myride.final_detination,
                                sub_n_route_id : 0,
                            };
                            //console.log('mainParcelRide >> length >>', mainParcelRide.length);
                            row++;
                            next();
                        }
                        
                        //console.log('myride >> ', mainParcelRide)
                        
                    });     
                    //console.log('both length >> ',mainParcelRide.length  + ' <<>> '+ myrides.length)
                    if(mainParcelRide.length == myrides.length){
                        callback(mainParcelRide, t('driver_corporate_parcel_list'), '1');
                    }
                } else {
                    callback(null, t('driver_corporate_parcel_list_not_found'), '2');
                }
            } else {
                callback(null, t('text_user_err'), 0);
            }
        });        
    },    

    getSubParcelRoute : function(myride, callback){
        const parcel_N_Route = "SELECT * FROM `tbl_parcel_n_route` WHERE parcel_id = "+ myride.id +" ORDER BY id DESC LIMIT 1";
        //console.log('parcel_N_Route >> ', parcel_N_Route);
        con.query(parcel_N_Route, function (err, parcelSubRoute, fields) {
            if(!err){
                if(parcelSubRoute.length > 0)
                {
                    mainParcelRide = {
                        id : myride.id,
                        customer_order_no: myride.customer_order_no,
                        customer_name: myride.customer_name,
                        dropoff_address: parcelSubRoute[0].dropoff_address,
                        pickup_address: parcelSubRoute[0].pickup_address,
                        parcel_pay_by : myride.parcel_pay_by,
                        item_price : myride.item_price,
                        cash_collection : myride.cash_collection,
                        delivery_charge : myride.delivery_charge,
                        status : parcelSubRoute[0].status,
                        is_item_price_paid : myride.is_item_price_paid,
                        phone_country_code : myride.phone_country_code,
                        customer_phone : myride.customer_phone,
                        final_detination : myride.final_detination,
                        pickup_latitude : parcelSubRoute[0].pickup_latitude,
                        pickup_longitude : parcelSubRoute[0].pickup_longitude,
                        dropoff_latitude : parcelSubRoute[0].dropoff_latitude,
                        dropoff_longitude : parcelSubRoute[0].dropoff_longitude
                    };
                    //console.log('in sub query >> ', mainParcelRide)
                    callback(mainParcelRide, 'got_it', 0);
                }                
            }
        });
    },

    upload_bulk_corporate_parcel : function(req, callback){
        try{
            const nanoid = customAlphabet('1234567890ABCDEFGHIJKLMNOPQRSTUVWXYZ', 14);
            const businessInfoOfUser = "SELECT id, business_name, b_phone, b_type, fix_price FROM tbl_parcel_business_info WHERE user_id = " + req.user_id + " AND STATUS='Active' AND is_approved = 'yes'";
            con.query(businessInfoOfUser, (err, businessInfo) => {
                if(!err){//if business exist then proceed to insert parcel items
                    if (businessInfo.length > 0) {
                        let param = {
                            user_id: req.user_id,
                            business_id: businessInfo[0].id,
                            fix_price : businessInfo[0].fix_price,
                            file_path : req.file_name,
                            insert_date: dateFormat('yyyy-mm-dd HH:MM:ss')
                        };
                        //console.log('param >>>>>....', param);
                        con.query('INSERT INTO tbl_parcel_business_bulk_upload SET ?', param, function (err, result, fields) {
                            //console.log('err >>>........', err);
                            if (!err) {           
                                /*Now go for xlsx file data entry in tbl_parcel_delivery table*/
                                const xlsx = require('xlsx');
                                AWS.config.update({
                                    endpoint : globals.upload_url,
                                    accessKeyId: globals.BUCKET_KEY,
                                    secretAccessKey: globals.BUCKET_SECRET,
                                });
                                var s3 = new AWS.S3();
                                var params = {
                                    Bucket: "corporate_parcel_request",
                                    Key: req.file_name//"parcel_delivery_sample_1.xlsx"
                                };
                                var file = s3.getObject(params).createReadStream();
                                var buffers = [];
                                file.on('data', function (data) {
                                    buffers.push(data);
                                });

                                file.on('end', function () {
                                    var buffer = Buffer.concat(buffers);
                                    var workbook = xlsx.read(buffer);
                                    const sheet_name_list = workbook.SheetNames;
                                    //console.log('sheet_name_list.length', sheet_name_list[0].length);
                                    let jsonData = xlsx.utils.sheet_to_json(workbook.Sheets[sheet_name_list[0]]);
                                    //console.log('to json >> ', xlsx.utils.sheet_to_json(workbook.Sheets[sheet_name_list[0]]));
                                    let lengthUploadedItems = jsonData.length;
                                    //console.log("jsonData >> ", jsonData.length);
                                    let counter = 0;
                                    for(var item of jsonData) {
                                        let corporateOrderParams = {
                                            parcel_id : nanoid(),
                                            customer_order_no: item.order_no,
                                            customer_name: item.receiver_name,
                                            customer_country_code: '+880',
                                            customer_phone: parseInt(item.receiver_phone),
                                            pickup_address: item.pickup_address,
                                            dropoff_address: item.dropoff_address,                    
                                            parcel_type: item.parcel_type,
                                            parcel_pay_by: item.parcel_pay_by,
                                            parcel_weight: item.parcel_weight,
                                            item_price: item.product_price,
                                            cash_collection: item.cash_collection,
                                            is_item_price_paid: item.is_product_price_paid,
                                            customer_id: req.user_id,
                                            business_id: businessInfo[0].id,
                                            fixed_amount : 'yes',
                                            delivery_charge : businessInfo[0].fix_price,
                                            status : 'pending',
                                            insert_date : dateFormat('yyyy-mm-dd HH:MM:ss')
                                        }
                                        con.query('INSERT INTO tbl_parcel_delivery SET ?', corporateOrderParams, function (err, result, fields) {                                            
                                            if (!err) {    
                                                counter++;
                                                let trackerEntry = {
                                                    parcel_id : result.insertId,
                                                    event_name : 'create',
                                                    event_time : dateFormat('yyyy-mm-dd HH:MM:ss')
                                                }
                                                con.query('INSERT INTO tbl_parcel_tracker SET ?', trackerEntry);
                                                if(counter == lengthUploadedItems){
                                                    callback(result.insertId, t('corporate_parcel_added_successfully'), 1);
                                                    //callback(result.insertId, t('corporate_parcel_added_successfully'), 1);
                                                }                                                
                                            } else {
                                                callback(null, t('corporate_parcel_fails_to_added'), 0);
                                            }
                                        });
                                     }
                        
                                });

                                /**Finish file data entry */
                                //callback(result.insertId, t('corporate_parcel_added_successfully'), 1);
                            } else {
                                callback(null, t('corporate_parcel_fails_to_added'), 0);
                            }
                        });
                    }else{
                        callback(null, 'Business info of user not found', 2);    
                    }
                }else{
                    callback(null, 'Business info of user not found', 2);
                }
                
            })
        } catch(err){
            callback(null, t('text_user_err'), 0);
            return err;
        }
        
        // const xlsx = require('xlsx');
        // AWS.config.update({
        //     endpoint : globals.upload_url,
        //     accessKeyId: globals.BUCKET_KEY,
        //     secretAccessKey: globals.BUCKET_SECRET,
        // });
        // var s3 = new AWS.S3();
        // var params = {
        //     Bucket: "corporate_parcel_request",
        //     Key: "parcel_delivery_sample_1.xlsx"//"parcel_delivery_sample.xlsx"
        // };
        // var file = s3.getObject(params).createReadStream();
        // var buffers = [];

        // file.on('data', function (data) {
        //     buffers.push(data);
        //     //console.log('data >> ', data);
        // });

        // file.on('end', function () {
        //     var buffer = Buffer.concat(buffers);
        //     var workbook = xlsx.read(buffer);
        //     const sheet_name_list = workbook.SheetNames;
        //     //console.log('sheet_name_list.length', sheet_name_list[0].length);
        //     let jsonData = xlsx.utils.sheet_to_json(workbook.Sheets[sheet_name_list[0]]);
        //     //console.log('to json >> ', xlsx.utils.sheet_to_json(workbook.Sheets[sheet_name_list[0]]));
        //     let lengthUploadedItems = jsonData.length;
        //     console.log("jsonData >> ", jsonData.length);
        //     for(var item of jsonData) {
        //         let corporateOrderParams = {
        //             order_no: item.order_no,
        //             receiver_name: item.receiver_name,
        //             receiver_phone: item.receiver_phone,
        //             pickup_address: item.pickup_address,
        //             dropoff_address: item.dropoff_address,                    
        //             parcel_type: item.parcel_type,
        //             parcel_pay_by: item.parcel_pay_by,
        //             parcel_weight: item.parcel_weight,
        //             product_price: item.product_price,
        //             is_product_price_paid: item.is_product_price_paid,
        //             user_id: req.user_id,
        //             business_id: businessInfo[0].id,
        //             fix_price : businessInfo[0].fix_price,
        //             insert_date : dateFormat('yyyy-mm-dd HH:MM:ss')
        //         }
        //         con.query('INSERT INTO tbl_parcel_delivery SET ?', corporateOrderParams, function (err, result, fields) {
                    
        //             if (!err) {    
        //                 counter++;
        //                 if(counter == lengthUploadedItems)     {
        //                     callback(result.insertId, t('corporate_parcel_added_successfully'), 1);
        //                 }                      
                        
        //             } else {
        //                 callback(null, t('corporate_parcel_fails_to_added'), 0);
        //             }
        //         });
        //      }

        // });         
        
    },

    upload_bulk_corporate_parcel_from_panel : function(req, callback){
        if(req.security_key === "DRL@2021Abdullah"){
            try{
                const nanoid = customAlphabet('1234567890ABCDEFGHIJKLMNOPQRSTUVWXYZ', 14);
                const businessInfoOfUser = "SELECT tpbi.id, tpbi.business_name, tpbi.b_phone, tpbi.b_type, tpbi.fix_price,"+
                                        " tpbd.discount_amount, tpbd.max_discount_amount, tpbd.discount_type,"+
                                        " tpbd.start_date, tpbd.end_date, tpbd.is_active"+
                                        " FROM tbl_parcel_business_info  AS tpbi"+
                                        " LEFT JOIN tbl_parcel_business_discount AS tpbd"+
                                        " ON tpbi.id = tpbd.business_info_id"+
                                        " WHERE user_id = " + req.customer_id + ""+
                                        " AND tpbi.STATUS='Active' "+
                                        " AND tpbi.is_approved = 'yes'";
                con.query(businessInfoOfUser, (err, businessInfo) => {
                    //console.log('err >>', err)
                    if(!err){//if business exist then proceed to insert parcel items
                        if (businessInfo.length > 0) {
                            let param = {
                                user_id: req.user_id,
                                business_id: businessInfo[0].id,
                                file_path : req.file_name,
                                insert_date: dateFormat('yyyy-mm-dd HH:MM:ss')
                            };
                            if(businessInfo[0].fix_price > 0){
                                param['fix_price'] = businessInfo[0].fix_price;
                            }
                            //console.log('param >>>>>....', param);
                            con.query('INSERT INTO tbl_parcel_business_bulk_upload SET ?', param, function (err, result, fields) {
                                //console.log('err >>>........', err);
                                if (!err) {           
                                    /*Now go for xlsx file data entry in tbl_parcel_delivery table*/
                                    const xlsx = require('xlsx');
                                    AWS.config.update({
                                        endpoint : globals.upload_url,
                                        accessKeyId: globals.BUCKET_KEY,
                                        secretAccessKey: globals.BUCKET_SECRET,
                                    });
                                    var s3 = new AWS.S3();
                                    var params = {
                                        Bucket: "corporate_parcel_request",
                                        Key: req.file_name//"parcel_delivery_sample_1.xlsx"
                                    };
                                    var file = s3.getObject(params).createReadStream();
                                    var buffers = [];
                                    file.on('data', function (data) {
                                        buffers.push(data);
                                    });

                                    file.on('end', function () {
                                        var buffer = Buffer.concat(buffers);
                                        var workbook = xlsx.read(buffer);
                                        const sheet_name_list = workbook.SheetNames;
                                        //console.log('sheet_name_list.length', sheet_name_list[0].length);
                                        let jsonData = xlsx.utils.sheet_to_json(workbook.Sheets[sheet_name_list[0]]);
                                        //console.log('to json >> ', xlsx.utils.sheet_to_json(workbook.Sheets[sheet_name_list[0]]));
                                        let lengthUploadedItems = jsonData.length;
                                        //console.log("jsonData >> ", jsonData.length);
                                        let counter = 0;
                                        for(var item of jsonData) {
                                            let corporateOrderParams = {
                                                parcel_id : nanoid(),
                                                customer_order_no: item.order_no,
                                                customer_name: item.receiver_name,
                                                customer_country_code: '+880',
                                                customer_phone: parseInt(item.receiver_phone),
                                                pickup_address: item.pickup_address,
                                                dropoff_address: item.dropoff_address,                    
                                                parcel_type: item.parcel_type,
                                                parcel_pay_by: item.parcel_pay_by,
                                                parcel_weight: item.parcel_weight,
                                                item_price: item.product_price,
                                                cash_collection : item.cash_collection,
                                                is_item_price_paid: item.is_product_price_paid,
                                                customer_id: req.user_id,
                                                business_id: businessInfo[0].id,
                                                //fixed_amount : 'yes',
                                                delivery_charge : businessInfo[0].fix_price,
                                                status : 'pending',
                                                insert_date : dateFormat('yyyy-mm-dd HH:MM:ss')
                                            }
                                            /*start Fixing Price with Fix and Discount Parcel*/
                                            if(businessInfo[0].fix_price > 0){
                                                corporateOrderParams['delivery_charge'] = businessInfo[0].fix_price;
                                                corporateOrderParams['discount_amount'] = 0;
                                                corporateOrderParams['fixed_amount'] = 'yes';
                                            }else if(businessInfo[0].discount_amount > 0){ //When no Fixed But Discount
                                                corporateOrderParams['discount_amount'] = businessInfo[0].discount_amount;
                                                corporateOrderParams['fixed_amount'] = 'no';
                                                if(item.parcel_weight < 2){
                                                    corporateOrderParams['delivery_charge'] = 60;
                                                }else if(item.parcel_weight < 3){
                                                    corporateOrderParams['delivery_charge'] = 75;
                                                }else if(item.parcel_weight < 4){
                                                    corporateOrderParams['delivery_charge'] = 90;
                                                }else{
                                                    corporateOrderParams['delivery_charge'] = 60;
                                                }
                                            }else{ //From Dhaka City Delivery Charge
                                                corporateOrderParams['discount_amount'] = 0;
                                                corporateOrderParams['fixed_amount'] = 'no';
                                                if(item.parcel_weight < 2){
                                                    corporateOrderParams['delivery_charge'] = 60;
                                                }else if(item.parcel_weight < 3){no
                                                    corporateOrderParams['delivery_charge'] = 75;
                                                }else if(item.parcel_weight < 4){
                                                    corporateOrderParams['delivery_charge'] = 90;
                                                }else{
                                                    corporateOrderParams['delivery_charge'] = 60;
                                                }
                                            }
                        
                                            /*End Fixing Price with Fix and Discount Parcel*/
                                            con.query('INSERT INTO tbl_parcel_delivery SET ?', corporateOrderParams, function (err, result, fields) {                                            
                                                if (!err) {    
                                                    counter++;
                                                    let trackerEntry = {
                                                        parcel_id : result.insertId,
                                                        event_name : 'create',
                                                        event_time : dateFormat('yyyy-mm-dd HH:MM:ss')
                                                    }
                                                    con.query('INSERT INTO tbl_parcel_tracker SET ?', trackerEntry);
                                                    if(counter == lengthUploadedItems){
                                                        //console.log('corporateOrderParams >> ', counter + ' >> '+ lengthUploadedItems);    
                                                        callback(1, t('corporate_parcel_added_successfully'), 1);
                                                        //callback(result.insertId, t('corporate_parcel_added_successfully'), 1);
                                                    }                                                
                                                } else {
                                                    console.log('corporateOrderParams >> ', counter + ' >> '+ lengthUploadedItems);
                                                    callback(null, t('corporate_parcel_fails_to_added'), 0);
                                                }
                                            });
                                        }
                            
                                    });

                                    /**Finish file data entry */
                                    //callback(result.insertId, t('corporate_parcel_added_successfully'), 1);
                                } else {
                                    callback(null, t('corporate_parcel_fails_to_added'), 0);
                                }
                            });
                        }else{
                            callback(null, 'Business info of user not found', 2);    
                        }
                    }else{
                        callback(null, 'Business info of user not found', 2);
                    }
                    
                })
            } catch(err){
                callback(null, t('text_user_err'), 0);
                return err;
            }
        }
    },    

    /* parcel Status Update 
     * First check whether    
    */
    corporate_parcel_status_update: async function (req, callback) {       
        //console.log('parcel >> ', req);
        let sql = "SELECT r.id, r.customer_order_no, otp_code, customer_country_code, customer_phone FROM tbl_parcel_delivery as r" +
            " WHERE r.assign_driver_id = " + req.user_id 
            +" AND id = '" +req.ride_id +"'"
            +" AND status = '" +req.current_status +"'";
        
        //console.log(sql);
        con.query(sql, function (err, myrides, fields) {
            if (!err) {
                if (myrides.length > 0) {
                    let params = {
                        status : req.status
                    }
                    let trackerEntry = {
                        parcel_id : req.ride_id,
                        event_time : dateFormat('yyyy-mm-dd HH:MM:ss')
                    }
                    if(req.status === 'picked_up'){                     
                        trackerEntry['event_name'] = 'picked_up';
                    }else if(req.status === 'delete'){                      
                        trackerEntry['event_name'] = 'delete';
                    }else if(req.status === 'delivered'){                      
                        trackerEntry['event_name'] = 'delivered';
                    }else if(req.status === 'returned'){                    
                        trackerEntry['event_name'] = 'returned';
                    }else if(req.status === 'hold'){                    
                        trackerEntry['event_name'] = 'hold';
                    }else if(req.status === 'return_received'){
                        //params['return_received_time'] = dateFormat('yyyy-mm-dd HH:MM:ss');
                        trackerEntry['event_name'] = 'return_received';
                    }

                    if(req.status === 'delivered'){
                        /*Facilitate OTP verification */

                        if(myrides[0].otp_code == undefined){
                            let otp = randomstring.generate({length: 4, charset: 'numeric'});
                            let otp_params = {
                                country_code: myrides[0].customer_country_code,
                                phone: parseInt(myrides[0].customer_phone),
                                message: "Dear Customer, "+otp+" is your one time (OTP) for Parcel Verification. Thank you, "+globals.app_name,
                            };
                            let otpParams = {
                                otp_code : otp,
                                otp_send_at : dateFormat('yyyy-mm-dd HH:MM:ss')
                            }
                            con.query("UPDATE tbl_parcel_delivery SET ? WHERE id = "+req.ride_id, otpParams, function (err, result, fields) {                                                            //Send OTP
                                //console.log('otp_params >> ', otp_params);
                                common.send_sms(otp_params, function(otp_status){
                                    if(otp_status == true)
                                    {
                                        callback(otp, t('corporate_parcel_otp_send_success'), 1);
                                    }
                                    else
                                    {
                                        callback(otp, t('corporate_parcel_otp_send_not_success'), 0);
                                    }
                                });
                            });/*OTP Verification Finished */
                        }else if(myrides[0].otp_code != undefined && req.otp_code == undefined)
                        {  //another condition when there is otp data in database and no otp send
                            callback(myrides[0].otp_code, t('corporate_parcel_otp_send_success'), 1);
                        }
                        else{ //Now for For settlement
                        if(req.otp_code == myrides[0].otp_code){
                            let driver_dataUpdate = Parcel.driver_delivery_update(req.user_id, req.ride_id, req.final_destination);
                             console.log('driver_dataUpdate >> ', 1);
                            // let corporateParcelCurrentInfo = "SELECT owner_percent, driver_percent, delivery_charge from tbl_parcel_delivery WHERE id = "+req.ride_id;
                            //console.log('corporateParcelCurrentInfo >>', corporateParcelCurrentInfo);
                            //con.query(corporateParcelCurrentInfo, function (err, rideInfos, fields) {
                                // let owner_earning = ((rideInfos[0].delivery_charge * rideInfos[0].owner_percent) / 100).toFixed(2);
                                // let driver_earning = ((rideInfos[0].delivery_charge * rideInfos[0].driver_percent) / 100).toFixed(2);

                                // let parcelParamUpdate = {
                                //     owner_earning : owner_earning,
                                //     driver_earning : driver_earning
                                // }
                                //No need to Update
                                // con.query("UPDATE tbl_parcel_delivery SET ? WHERE assign_driver_id = '" + req.user_id + "' AND id = "+req.ride_id, parcelParamUpdate, function(err,result,fields){
                                    // if(!err){ 
                                        console.log('going to update settlement amount..');
                                        //Now UPDATE delivery Table
                                        let deliveryUpdateParams = {
                                            status : req.status
                                        }
                                        con.query("UPDATE tbl_parcel_delivery SET ? WHERE assign_driver_id = '" + req.user_id + "' AND id = "+req.ride_id, deliveryUpdateParams, function(err,result,fields){
                                            //console.log('err >>', err)
                                            if(!err){
                                                con.query('INSERT INTO tbl_parcel_tracker SET ?', trackerEntry);
                                                callback(req.ride_id, t('corporate_parcel_status_update_success'), '1');
                                            }else{
                                                callback(req.ride_id, t('corporate_parcel_status_update_not_success'), '2');
                                            }
                                        });
                                        //For settlement table, NO need(Digital Ride own Driver)
                                        // var driverSettlementQuery = "SELECT * FROM tbl_driver_settlement_amount WHERE driver_id="+req.user_id;
                                        // //console.log('driverSettlementQuery >> ', driverSettlementQuery);
                                        // con.query(driverSettlementQuery, function (err, settlementresult, fields) {
                                        //     let adjustAmount = 0;
                                        //     let last_adjust_amount = 0;
                                        //     if (settlementresult.length > 0) {
                                        //         //update with previous adjust amount for that driver
                                        //         //Hope all payment are cash
                                        //         adjustAmount = ( Number(settlementresult[0].current_adjust_amount) + Number(owner_earning) ).toFixed(2);
                                        //         last_adjust_amount = Number(owner_earning).toFixed(2);  //Digital Ride will get this amount                 

                                        //         var settlementParams = {
                                        //             driver_id: req.user_id,
                                        //             current_adjust_amount: adjustAmount,
                                        //             last_adjust_amount: last_adjust_amount,
                                        //             last_ride_adjust_date_time: dateFormat('yyyy-mm-dd HH:MM:ss'),
                                        //         };

                                        //     // console.log('settlementParams >> ', settlementParams);

                                        //         //now update into the database
                                        //         con.query("UPDATE tbl_driver_settlement_amount SET ? WHERE driver_id = "+req.user_id, settlementParams, function (err, result, fields) {
                                        //             if(!err){
                                        //                 let deliveryUpdateParams = {
                                        //                     status : req.status
                                        //                 }
                                        //                 //Now UPDATE delivery Table
                                        //                 con.query("UPDATE tbl_parcel_delivery SET ? WHERE assign_driver_id = '" + req.user_id + "' AND id = "+req.ride_id, deliveryUpdateParams, function(err,result,fields){
                                        //                     //console.log('err >>', err)
                                        //                     if(!err){
                                        //                         callback(req.ride_id, t('corporate_parcel_status_update_success'), '1');
                                        //                     }else{
                                        //                         callback(req.ride_id, t('corporate_parcel_status_update_not_success'), '2');
                                        //                     }
                                        //                 });
                                                        
                                        //             }else
                                        //             {
                                        //                 callback(null, t('text_user_err'), 0);
                                        //             }
                                        //         });
                                        //     }
                                        //     else {
                                        //         //Insert into tbl_driver_settlement_amount, if the driver is not exist
                                        //             adjustAmount = Number(owner_earning).toFixed(2);
                                        //             last_adjust_amount = adjustAmount;

                                        //         var params = {
                                        //             driver_id: req.user_id,
                                        //             current_adjust_amount: adjustAmount,
                                        //             last_adjust_amount: last_adjust_amount,
                                        //             last_settlement_amount: '0.00',
                                        //             last_ride_adjust_date_time: dateFormat('yyyy-mm-dd HH:MM:ss')
                                        //         };
                                        //         //Now insert into data table
                                        //         con.query('INSERT INTO tbl_driver_settlement_amount SET ?', params, function (err, result, fields) {
                                        //             con.query("UPDATE tbl_parcel_delivery SET ? WHERE assign_driver_id = '" + req.user_id + "' AND id = "+req.ride_id, params, function(err,result,fields){
                                        //                 //console.log('err >>', err)
                                        //                 if(!err){
                                        //                     callback(req.ride_id, t('corporate_parcel_status_update_success'), '1');
                                        //                 }else{
                                        //                     callback(req.ride_id, t('corporate_parcel_status_update_not_success'), '2');
                                        //                 }
                                        //             });
                                        //         });
                                        //     }
                                        // });
                                    // }
                                // });
                        //});
                     }//OTP CODE check
                    }
                    }
                    else{
                        if(req.final_detination == 'yes'){
                            //console.log('params >> ', params);
                            con.query('INSERT INTO tbl_parcel_tracker SET ?', trackerEntry);
                            con.query("UPDATE tbl_parcel_delivery SET ? WHERE assign_driver_id = '" + req.user_id + "' AND id = "+req.ride_id, params, function(err,result,fields){
                                //console.log('err >>', err)
                                if(!err){
                                    callback(req.ride_id, t('corporate_parcel_status_update_success'), '1');
                                }else{
                                    callback(req.ride_id, t('corporate_parcel_status_update_not_success'), '2');
                                }
                            });
                        }else{
                        //console.log('params >> ', params);
                        //assign_driver_id = '" + req.user_id + "' AND
                        con.query("UPDATE tbl_parcel_n_route SET ? WHERE  id = "+req.sub_n_route_id, params, function(err,result,fields){
                            //console.log('come here >>', params)
                            if(!err){
                                trackerEntry['event_note'] = 'In HUb'; //Need to work For HUB
                                con.query('INSERT INTO tbl_parcel_tracker SET ?', trackerEntry);
                                callback(req.ride_id, t('corporate_parcel_status_update_success'), '1');
                            }else{
                                callback(req.ride_id, t('corporate_parcel_status_update_not_success'), '2');
                            }
                        });
                        }

                    }                    
                } else {
                    callback(null, t('past_ride_list_not_found'), '2');
                }
            } else {
                callback(null, t('text_user_err'), 0);
            }
        });
    },
    /**
     * 
     * @param {*} driver_id 
     * @param {*} ride_id 
     * @param {*} final_destination 
     */
    driver_delivery_update : async function(driver_id, ride_id, final_destination){
        if(final_destination !== 'yes')
        {
            let findSql = "SELECT item_price, is_item_price_paid FROM tbl_parcel_delivery WHERE assign_driver_id = "+driver_id+" AND id="+ride_id; 
            con.query(findSql, function(err, result, fields){
                if(!err){
                    if(result.length > 0){
                        let findDayDriverDelivery = "SELECT id, total_item_delivered, total_amount_receivable, operation_date FROM tbl_parcel_driver_disburse WHERE driver_id="+driver_id + " AND operation_date = '"+dateFormat('yyyy-mm-dd')+"'";
                        con.query(findDayDriverDelivery, function(err, disburseResult, fields){
                            if(!err){ //if there is result the update
                                let updateParams = {}                         
                                if(disburseResult.length > 0){
                                    if(result[0].is_item_price_paid =='no'){
                                        //jodi item price paid na hoi, previous value ar sathe current item price add hobe
                                        updateParams = {
                                            total_item_delivered : Number(disburseResult[0].total_item_delivered + 1),
                                            total_amount_receivable : Number(disburseResult[0].total_amount_receivable + result[0].item_price).toFixed(2),                                        
                                        }
                                        con.query("UPDATE tbl_parcel_driver_disburse SET ? WHERE  id = "+disburseResult[0].id, updateParams, function(err,result,fields){
                                            return 1;
                                        })
                                    }else{
                                        updateParams = {
                                            total_item_delivered : Number(disburseResult[0].total_item_delivered + 1),                                        
                                        }
                                        con.query("UPDATE tbl_parcel_driver_disburse SET ? WHERE  id = "+disburseResult[0].id, updateParams, function(err,result,fields){
                                            return 1;
                                        })
                                    } 
                                }else{//Otherwise Insert
                                    updateParams = {
                                        driver_id : Number(driver_id),
                                        total_item_delivered :  Number(1),  
                                        total_amount_receivable :  Number(result[0].item_price),
                                        operation_date : dateFormat('yyyy-mm-dd')                         
                                    }
                                    console.log('updateParams >> ', updateParams);
                                    //updateParams['operation_date"'] = dateFormat('yyyy-mm-dd')
                                    con.query("INSERT INTO tbl_parcel_driver_disburse SET ?", updateParams, function (err, result, fields) {
                                       if(!err){
                                            return 1;
                                       }                                        
                                    })
                                }
                            }
                        });

                    }
                }
            })
        }
        
    },

    /**
     * 
     * @param {driver_id} req 
     * @param {driver to day amount Due info} callback 
     */
     driver_parcel_current_due : function(req, callback){
        const DriverParcelDueQuery = "SELECT total_item_delivered, total_amount_receivable FROM tbl_parcel_driver_disburse WHERE driver_id = "+ req.user_id +" AND operation_date='"+dateFormat('yyyy-mm-dd')+"'";
        con.query(DriverParcelDueQuery, function (err, result, fields) {
            console.log('err >> ', err );
            if(!err){
                callback(result, t('past_ride_list_not_found'), 1);          
            }else {
                callback(null, t('text_user_err'), 0);
            }
        });
    },
    /**
     * 
     * @param {ride_id, final_destination, sub_n_route_id} req 
     * @param {*} callback 
     */
    resend_corporate_parcel_otp : function (req, callback){
        let sql = "SELECT r.id, r.customer_order_no, otp_code, customer_country_code, customer_phone FROM tbl_parcel_delivery as r" +
            " WHERE r.assign_driver_id = " + req.user_id 
            +" AND id = '" +req.ride_id +"'";
        
        //console.log(sql);
        con.query(sql, function (err, myrides, fields) {
            if(!err){
                let otp = randomstring.generate({length: 4, charset: 'numeric'});
                let otp_params = {
                    country_code: myrides[0].customer_country_code,
                    phone: parseInt(myrides[0].customer_phone),
                    message: "Dear Customer, "+otp+" is your one time (OTP) for Parcel Verification. Thank you, "+globals.app_name,
                };
                let otpParams = {
                    otp_code : otp,
                    otp_send_at : dateFormat('yyyy-mm-dd HH:MM:ss')
                }
                con.query("UPDATE tbl_parcel_delivery SET ? WHERE id = "+req.ride_id, otpParams, function (err, result, fields) {                                                            //Send OTP
                    //console.log('otp_params >> ', otp_params);
                    common.send_sms(otp_params, function(otp_status){
                        if(otp_status == true)
                        {
                            callback(otp, t('corporate_parcel_otp_send_success'), 1);
                        }
                        else
                        {
                            callback(otp, t('corporate_parcel_otp_send_not_success'), 0);
                        }
                    });
                });/*OTP Verification Finished */
        
            }else{
                callback(null, t('text_user_err'), 0);
            }
        });    
    },
    /**
     * 
     * @param {point} latitude 
     * @param {point} longitude 
     * @returns 
     */
    get_req_h3_resolution_8 : function(latitude, longitude){
        return h3.geoToH3(latitude, longitude, 8);
    },

    // Corporate Prcel tracker
    corporate_parcel_tracker: function (req, callback) {
        let sql = "SELECT tbl_parcel_tracker.id, event_name, event_note, event_time FROM tbl_parcel_delivery" +
                  " LEFT JOIN tbl_parcel_tracker"+
                  " ON tbl_parcel_delivery.id = tbl_parcel_tracker.parcel_id"+
                  " WHERE tbl_parcel_delivery.parcel_id = '"+req.parcel_id+"'"+
                  " ORDER BY tbl_parcel_tracker.id ASC";
        
        //console.log(sql);
        con.query(sql, function (err, myrides, fields) {
            if (!err) {
                if (myrides.length > 0) {
                    let deliverySql = "SELECT CONCAT(`customer_country_code`, `customer_phone`) AS customer_phone,"+
                              " customer_name, dropoff_address"+
                              " FROM tbl_parcel_delivery"+
                              " WHERE parcel_id = '"+req.parcel_id+"'";
                    con.query(deliverySql, function (errS, deliveryData, fields) {
                        if(!errS){
                            myrides[0].parcelData = deliveryData[0];
                            //console.log('myrides >>> ', myrides)
                            callback(myrides, t('corporate_parcel_history_found'), '1');
                        }
                    });                    
                } else {
                    callback(null, t('corporate_parcel_history_not_found'), '2');
                }
            } else {
                callback(null, t('text_user_err'), 0);
            }
        });
    },

    
}
module.exports = Parcel;