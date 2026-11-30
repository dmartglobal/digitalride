var con = require('./database');
var globals = require('./constants');
var thumb = require('node-thumbnail').thumb;
var cryptoLib = require('cryptlib');
// var _randomhash = require('crypto-toolkit').RandomHash('base64-urlsafe');
var shaKey = cryptoLib.getHashSha256(globals.key, 32); // This line is not needed on Android or iOS. Its already built into CryptLib.m and CryptLib.java
var randomstring = require("randomstring");
var dateFormat = require('dateformat');
var moment = require('moment');
var AWS = require('aws-sdk');
var asyncLoop = require('node-async-loop');
const localizify = require('localizify');
const { t } = require('localizify');

var featureCollection = require('./dhaka');
var featureCollectionDhakaCity = require('./dhaka_city_corporation_area');
var featureCollectionDhakaCityNew = require('./dhaka_city_corporation_new_area');
var featureCollectionBangladeshMap = require('./bangladesh_map');
var intercity_charge_area = require('./intercity_charge_area');
var PolygonLookup = require( 'polygon-lookup' );
const distance = require("google-distance");
const mqtt = require('mqtt');
const Client = require('./redis-client');
const {apiCall} = require("../helper/api_call_helper");
const PushNotifications = require("node-pushnotifications");


console.log('CRYPTLIB CHECK:', {
    keyExists: !!globals.key,
    keyLength: globals.key ? globals.key.length : 0,
    ivExists: !!globals.iv,
    ivLength: globals.iv ? globals.iv.length : 0,
    shaKeyExists: !!shaKey,
    shaKeyLength: shaKey ? shaKey.length : 0
});

var Validate = {
    /*
    * client on with mqtt
    */
    mqtt_client: async (topic_name, push_data) =>{
        let message = JSON.stringify(push_data);
        let topic_name_get = JSON.stringify(topic_name);
        let client  = mqtt.connect('mqtt://18.132.178.23');
        //console.log('client------->', client.connected);
        await client.on('connect', function () {
           //console.log('connected');
            client.subscribe(topic_name, null, (err) =>{
                if (!err) {
                    console.log('subscribed');

                    client.publish(topic_name_get, message, null, (err)=>{});
                }
            });
        });

        // client.on('message', (topic_name,message)=> {
        //     console.log('Received query from client: ', message.toString());
        //     client.publish(topic_name,'Hello I can hear from you');
        //     console.log('responded to client');
        //     client.end();
        // })

        //console.log('client-------->', client.getLastMessageId());
        if(client.connected){
            await client.end();
            //console.log('Closed MQTT client...')
        }


    },
    /*
    * Validate token
    */
    validate_token: async function(req,res,callback){
        var path_data = req.path.split("/");
        var method = new Array ("otp_verification","verification","verify_referral_code","signup","login","get_vehicle_list","forgotpassword","get_service_city_list", "api_version", "get_vehicle_make_list", "get_vehicle_make_by_made_list", "get_current_promotions_home_pages", "h3_query", "b2c-payment", "grant-token","drl-balance","intra-account-transfer","transaction-details","transaction-details-driver","success","fail", "cancel", "fake_ride", "get-driver", "get-total-driver", "save-token", "get_current_promotions_home_pages_admin", "save-h3-resolution", "update-vehicle-list", "get_vehicle_list_for_app_backup", "terms_and_condition", "referral_bonuses", "wallet_amount_add", "update_campaign_wallet", "update-driver-comission", "upload_bulk_corporate_parcel_from_panel");
        const nonApiKeyPath = ["success","fail", "cancel", "success.png", "failed.png", "cancel.png"];
        if(nonApiKeyPath.includes(path_data[path_data.length-2])){
          return  callback();
        }


        const rejectInvalidApiKey = () => {
            const responseData = {
                code: '-1',
                message: 'Invalid api-key',
                data: ''
            };

            Validate.encryption(responseData, function(encryptedResponse) {
                res.status(401);
                res.json(encryptedResponse);
            });
        };

        const encryptedApiKey = req.headers['api-key'];

        if (
            typeof encryptedApiKey !== 'string' ||
            encryptedApiKey.trim() === '' ||
            typeof globals.api_key !== 'string' ||
            globals.api_key.trim() === ''
        ) {
            return rejectInvalidApiKey();
        }

        let api_key;

        try {
            api_key = cryptoLib.decrypt(
                encryptedApiKey,
                shaKey,
                globals.iv
            );
        } catch (error) {
            return rejectInvalidApiKey();
        }

        if (api_key === globals.api_key) {
            if (method.indexOf(path_data[path_data.length-1]) === -1) {
                if (req.headers['token']) {
                    const token = '';//await Client.get(cryptoLib.decrypt(req.headers['token'], shaKey, globals.iv));
                    //const parseToken = JSON.parse(token);
                    if (token == ''){    
                        //if (!token){
                                con.query("SELECT ud.user_id,us.name, ud.token FROM tbl_user_device ud JOIN tbl_user us ON ud.user_id=us.id WHERE token ='"+cryptoLib.decrypt(req.headers['token'], shaKey, globals.iv)+"'", function (err, result) {
                                    if (result.length > 0) {
                                        if (result[0] === undefined || result[0] === ''){
                                            response_data = {
                                                code: '-1',
                                                message: 'Invalid token',
                                                data: ''
                                            };
                                            Validate.encryption(response_data,function(responseData){
                                                res.status(401);
                                                res.json(responseData);
                                            })
                                        }
                                        else {
                                            req.user_id = result[0].user_id
                                            req.name = result[0].name
                                            globals.login_user_id = result[0].user_id;
                                            globals.login_user = result[0].name+" "+result[0].lastname;
                                            callback();
                                        }
                                    }else{
                                        response_data = {
                                            code: '-1',
                                            message: 'Invalid token',
                                            data: ''
                                        };
                                        Validate.encryption(response_data,function(responseData){
                                            res.status(401);
                                            res.json(responseData);
                                        })
                                    }
                                });
                            }
                            else {
                                req.user_id = parseToken.user_id
                                req.name = parseToken.name
                                globals.login_user_id = parseToken.user_id;
                                callback();
                            }
                }
                else{
                    response_data = {
                        code: '-1',
                        message: 'Invalid token',
                        data: ''
                    };
                    Validate.encryption(response_data,function(responseData){
                        res.status(401);
                        res.json(responseData);
                    })
                }
            }
            else{
                callback();
            }
        }
        else{
            response_data = {
                code: '-1',
                message: 'Invalid api-key',
                data: ''
            };
            Validate.encryption(response_data,function(responseData){
                res.status(401);
                res.json(responseData);
            })
        }
    },

    /*
    * Request decryption
    */
    decryption: function(req,callback){
         try {
             if (  req !== undefined && req !== null && req !== '' &&     Object.keys(req).length !== 0 )
            {
                          if (!shaKey || !globals.iv) {
                                throw new Error('Encryption key or IV is missing');
                         }

                const request = JSON.parse(
                   cryptoLib.decrypt(req, shaKey, globals.iv)
                 );

               callback(request);
        } else {
            callback('');
        }
    } catch (err) {
        console.error('Decryption error:', err.message);
        callback([]);
          }

    },

    /*
    * Request encryption
    */
    encryption: function(req,callback){
          try {
        if (req === undefined || !shaKey || !globals.iv) {
            throw new Error('Missing request data, encryption key, or IV');
        }

        var response = cryptoLib.encrypt(
            JSON.stringify(req),
            shaKey,
            globals.iv
        );

        callback(response);

    } catch (error) {
        console.error('Encryption error:', error.message);
        callback(null);
                }
    },

    /*
    * Send SMS
    */
    send_sms: function(req,callback) {
        let phoneString = parseInt(req.phone).toString();
        if(phoneString.startsWith("13") || phoneString.startsWith("17")){
            var user = "Digitaladmin_002";
            var pass = "Digi21@mqvrCVG!";
            var axios = require("axios");
            var apiEnd = 'https://gpcmp.grameenphone.com/ecmapigw/webresources/ecmapigw.v2';

            axios({
                method: 'post',
                url: apiEnd,
                data:
                    {
                        "username": user,
                        "password": pass,
                        "apicode": "1",
                        "msisdn": "0"+req.phone,//"1535114774",
                        "countrycode": req.country_code.slice(1, 4),//"880",
                        "cli": "DigitalRide",//"200",
                        "messagetype": "1",
                        "message": req.message,//"SingleSMS_JesonTest1",
                        "messageid": "0"
                    }
            })
            //ax.post(apiEnd, payload)
            .then(function (response) {
                // console.log("response :: ",response.data)
                if(response.data.statusCode == '200')
                    callback(true);
                else
                    callback(false);
            })
            .catch(function (error) {
                // console.log("error :: ",error)
                callback(false);
            });
        }
        else{
            var user = "Digital_ride";
            var pass = "43@8P63f";
            var sid = "DRBRANDENG";
            var ax = require("axios");
            var apiEnd = 'https://sms.sslwireless.com/pushapi/dynamic/server.php';
            let payload= "user="+encodeURI(user)+"&pass="+encodeURI(pass)+"&sid="+
            encodeURI(sid)+"&sms[0][0]="+req.country_code+""+req.phone+"&sms[0][1]="+encodeURI(req.message)+"&sms[0][2]="+""+req.country_code+" "+req.phone+"";

            ax.defaults.headers.post['Content-Type'] = 'application/x-www-form-urlencoded';
            
            ax.post(apiEnd, payload)
            .then(function (response) {
                // console.log("response :: ",response)
                callback(true);
            })
            .catch(function (error) {
                // console.log("error :: ",error)
                callback(false);  
            });
        }
    },

    /*
    * Get get_vehicle
    */
    get_vehicle : function (id, callback) {
        con.query("SELECT * FROM tbl_vehicle WHERE id = '"+id+"'", function (error, result) {
            if (error) {
                callback(null, error.sqlMessage)
            }
            else
            {
                callback(result[0]);
            }
        });
    },
        
    /*
    * Send mail
    */
    send_mail : function(to, subject, message, callback) {
        var nodemailer = require('nodemailer');

        var transporter = nodemailer.createTransport({
            host: 'smtp.gmail.com',
            port: 465,
            secure: true, // true for 465, false for other ports
            auth: {
                user: globals.smpt_email, // generated ethereal user
                pass: globals.smtp_password // generated ethereal password
            }
        });

        // setup email data with unicode symbols
        var mailOptions = {
            from: globals.app_name+' Application', // sender address
            to: to, // list of receivers
            subject: subject, // Subject line
            html: message // html body
        };

        // send mail with defined transport object
        transporter.sendMail(mailOptions, (error, info) => {
            if (error) {
                callback(null, error);
            }else{
                callback(true);
            }
        });
    },

    /*
    * Generate user session token
    */
    generate_session_token : function(user_id) {
        var token = Math.round((new Date()).getTime() / 100) + user_id + randomstring.generate(24);
        var query = con.query("SELECT * FROM tbl_user_device WHERE user_id = '"+user_id+"'", function (err, result) {
            if (result == ''){
                var params  = {
                        token: token, 
                        user_id: user_id, 
                    };
                var query = con.query('INSERT INTO tbl_user_device SET ?', params, function (err, result, fields) {
                    return token;
                });
            }
            else {
                var params  = {
                        token: token,
                    };
                var query = con.query('UPDATE tbl_user_device SET ? WHERE user_id = ?', [params,user_id], function (err, result, fields) {
                    return token;
                });
            }
        });
    },

    /*
    * Get tbl_cms_pages
    */
    get_cms_page_contents : function (page_name, user_type, callback) {
        con.query("SELECT * FROM tbl_cms_pages WHERE page_name = '"+page_name+"' AND user_type = '"+user_type+"'", function (error, result) {
            if (error) {
                callback(null, error.sqlMessage)
            }
            else
            {
                callback(result[0]);
            }
        });
    },  

    /*
    * Upload image in s3 bucket
    */
    uploadImageS3 : function ( map_path, callback ) {
        
        var path = require('path')
        const fs = require('fs');
        var download = require('download-file')
        var url = map_path;
        var filename = Math.round((new Date()).getTime() / 100);
        var options = {
            directory: "./public/images/path_images",
            filename: filename+'.png'
        }   

        
        const uploadFile = (fileName) => {
            // Read content from the file
            const fs = require('fs');
            const fileContent = fs.readFileSync(fileName);
            var filenameCreator = Math.round((new Date()).getTime() / 100);
            var Nowfilename = filenameCreator+'.png';
        
            // Setting up S3 upload parameters
            const params = {
                Bucket: "path_images",
                Key: Nowfilename,//'cat.jpg', // File name you want to save as in S3
                Body: fs.createReadStream(fileName),
            };

            const s3 = new AWS.S3({
                endpoint : globals.upload_url,
                accessKeyId: globals.BUCKET_KEY,
                secretAccessKey: globals.BUCKET_SECRET,
            });
        
            // Uploading files to the bucket
            s3.upload(params, function(err, data) {
                if (err) {
                    throw err;
                }
                console.log(`File uploaded successfully. ${data.Location}`);
                //callback(filename.toString());
            });
        };
        //uploadFile(map_path);

        download(url, options, function(err, result){
            AWS.config.update({
                endpoint : globals.upload_url,
                accessKeyId: globals.BUCKET_KEY,
                secretAccessKey: globals.BUCKET_SECRET,
            });
            var s3 = new AWS.S3();
            var filePath = result;
            
            //configuring parameters
            var params = {
                ACL: 'public-read',
                Bucket: "path_images",
                Body : fs.createReadStream(filePath),
                Key : filename+'.png'
            };
            s3.upload(params, function (err, data) {
              //handle error
              //success
              if (data) {
                callback(filename.toString());
                // console.log('Bucket Created Successfully', data.Location);
              }
              else {
                //console.log(err);
                callback(filename.toString()); 
              }
            });
        });
    },  

    /*
    * Get main category list
    */
    get_main_category : function (callback) {
        con.query("SELECT *, CONCAT('"+globals.SELECTED_IMAGE+"',selected_image) as selected_image, CONCAT('"+globals.UNSELECTED_IMAGE+"',unselected_image) as unselected_image FROM tbl_vehicle WHERE parent_id = '0' AND id !=25 AND status = 'Active'", function (error, main_category) {
            if (error) {
                callback(null, error.sqlMessage)
            }
            else
            {
                callback(main_category);
            }
        });
    },

    /*
    * Get main category list
    */
    get_customer_main_category : function (callback) {
        con.query("SELECT *, CONCAT('"+globals.SELECTED_IMAGE+"',selected_image) as selected_image, CONCAT('"+globals.UNSELECTED_IMAGE+"',unselected_image) as unselected_image FROM tbl_vehicle WHERE parent_id = '0' AND status = 'Active'", function (error, main_category) {
            if (error) {
                callback(null, error.sqlMessage)
            }
            else
            {
                callback(main_category);
            }
        });
    },

    /*
    * Get main category list by type
    */
    get_main_category_by_type : function (req,callback) {
        con.query("SELECT *, CONCAT('"+globals.SELECTED_IMAGE+"',selected_image) as selected_image, CONCAT('"+globals.UNSELECTED_IMAGE+"',unselected_image) as unselected_image FROM tbl_vehicle WHERE parent_id = '0' AND  status = 'Active'", function (error, main_category) {
            if (error) {
                callback(null, error.sqlMessage)
            }
            else
            {
                callback(main_category);
            }
        });
    },

    /*
    * Get sub category list
    */
    get_sub_category : function (parent_id,callback) {
        con.query("SELECT *, CONCAT('"+globals.SELECTED_IMAGE+''+"',selected_image) as selected_image, CONCAT('"+globals.UNSELECTED_IMAGE+"',unselected_image) as unselected_image FROM tbl_vehicle WHERE parent_id = '"+parent_id+"' AND parent_id != 3 AND parent_id != 1 AND status = 'Active'", function (error, sub_category) {
            if (error) {
                callback(null, error.sqlMessage)
            }
            else
            {
                callback(sub_category);
            }
        });
    },

    get_sub_category_customer : function (parent_id,callback) {
        con.query("SELECT *, CONCAT('"+globals.SELECTED_IMAGE+''+"',selected_image) as selected_image, CONCAT('"+globals.UNSELECTED_IMAGE+"',unselected_image) as unselected_image FROM tbl_vehicle WHERE parent_id = '"+parent_id+"' AND parent_id != 3 AND status = 'Active'", function (error, sub_category) {
            if (error) {
                callback(null, error.sqlMessage)
            }
            else
            {
                callback(sub_category);
            }
        });
    },

    /*
    * Get customer sub category list
    */
    get_customer_sub_category : function (req,parent_id,callback) {
        con.query("SELECT *, CONCAT('"+globals.SELECTED_IMAGE+''+"',selected_image) as selected_image, CONCAT('"+globals.UNSELECTED_IMAGE+"',unselected_image) as unselected_image FROM tbl_vehicle WHERE parent_id = '"+parent_id+"' AND status = 'Active'", function (error, sub_category) {
            if (error) {
                callback(null, error.sqlMessage)
            }
            else
            {
                var subcategory_list = [];
                if(sub_category.length > 0)
                {
                    var row = 0;
                    asyncLoop(sub_category, function (subcategory, next)
                    { 
                        /*Get sub category list*/
                        Validate.get_fareestimation(req,subcategory.id, function(estimationdata){
                            subcategory['estimation_data'] = estimationdata;
                            subcategory_list[row] = subcategory;
                            row++;
                            next();
                        });
                    }, function ()
                    {
                        callback(subcategory_list);
                    });
                }
                else{
                    callback(subcategory_list);
                }
                    
            }
        });
    },

    get_fareestimation : function(req, subcategory, callback) {           
        con.query("SELECT * FROM tbl_vehicle WHERE id = '" + subcategory + "'", function (err, vehicle_result, fields) { 
            if (!err && vehicle_result.length > 0) {
                Validate.get_google_matrix(req,null,function(result){
                    if (result == null) {
                        callback(null, t('text_user_err'), 0);
                    }
                    else {
                        var total_distance = result.index === 1 ? ((result.distanceValue) / 1000) : ((result.routes[0].distance) /1000);
                        var total_time = result.index === 1 ? ((result.durationValue) / 60) : ((result.routes[0].duration) /60 );
                        var min_amount = (vehicle_result[0].base_fare + (vehicle_result[0].rate_per_km * total_distance) + (vehicle_result[0].rate_per_min * total_time));
                        var max_amount = min_amount+20;
                        var total_data = {
                            'pickup_address' : req.pickup_address,
                            'pickup_latitude' : req.pickup_latitude,
                            'pickup_longitude' : req.pickup_longitude,
                            'dropoff_address' : req.dropoff_address,
                            'dropoff_latitude' : req.dropoff_latitude,
                            'dropoff_longitude' : req.dropoff_longitude,
                            'selected_image': globals.SELECTED_IMAGE + vehicle_result[0].selected_image,
                            'name': vehicle_result[0].name,
                            'base_fare': vehicle_result[0].base_fare,
                            'minimum_fare': vehicle_result[0].minimum_fare,
                            'rate_per_min': vehicle_result[0].rate_per_min,
                            'rate_per_km': vehicle_result[0].rate_per_km,
                            'cancellation': vehicle_result[0].cancellation,
                            'total_distance' : total_distance, 
                            'total_time' : total_time, 
                            'duration_value' : result.durationValue, 
                            'min_amount':min_amount, 
                            'max_amount':max_amount
                        };
                        callback(total_data);        
                    }
                });      
            }
            else {
                callback(null);
            }
        });
    },

    add_to_table: function(table, params,callback){
        //console.log(params);
        var query = con.query('INSERT INTO '+table+' SET ?', params, function (error, results, fields) {
            // console.log(this.sql)
            if (error) {
                callback(null, error.sqlMessage)
            }else{
                callback(results.insertId);
            }
        });
    },

    update_user: function(user_id,params,callback){
        var query = con.query("UPDATE tbl_user SET ? WHERE id = "+user_id,params, function (error, results, fields) {
            if (error) {
                callback(null, error.sqlMessage)
            }else{
                callback(results.affectedRows);
            }
        });
    },

    delete_user_token(user_id){
        con.query("UPDATE tbl_user_device SET ? WHERE user_id = '"+user_id+"'",{"token":"","device_token":""});
    },

    /*
    * Add tbl_notification
    */
    add_notification : function ( req,callback ) {
        var query = con.query('INSERT INTO tbl_notification SET ?', req, function (error, results, fields) {
            if (error) {
                callback(null, error.sqlMessage)
            }else{
                callback(results.insertId);
            }
        });
    },

    /*
    * Update tbl_notification
    */
    update_to_read_notification : function ( id, callback ) {
        con.query("UPDATE tbl_notification SET ? WHERE id = '"+id+"'", {status: 'Read'}, function (error, result, fields) {
            if (error) {
                callback(null, error.sqlMessage);
            }else{
                callback(result.affectedRows);
            }
        });
    },

    /*
    * Get days difference 
    */
    get_days_difference : function(date1, date2,callback) {
        // The number of milliseconds in one day
        const ONE_DAY = 1000 * 60 * 60 * 24;
        // console.log(ONE_DAY); return false;
        // Calculate the difference in milliseconds
        var now  = date1;
        var then = date2;

        var diff = moment.duration(moment(then).diff(moment(now)))
        var days = parseInt(diff.asDays()); //84 
        var d = moment.duration(diff);
        var total ;

        if (d.days() != '0') {
            total = d.days()+' days' ;
        }  
        else if (d.hours() > '00') {
            total = d.hours()+' hours' ;  
        }
        else if (d.minutes() > '00') {
            total = d.minutes()+' minutes' ;   
        }
        else {
            total = d.seconds()+' seconds' ;
        }
        // Convert back to days and return
        callback(total);    
    },

    /*
    * Get notification list
    */
    get_notification_list : function ( req, callback ) {
        var sql = "";
        if(req.user_type == "User")
        {
            sql = "SELECT n.*, DATE_FORMAT(n.insertdate, '%Y-%m-%d %H:%i:%s') as insertdate FROM tbl_notification as n WHERE n.user_id = '"+req.user_id+"' AND n.user_type = 'User' order by n.id DESC limit " + req.page + "," + req.per_page + " ";
        }
        else if(req.user_type == "Vendor")
        {
            sql = "SELECT n.*, DATE_FORMAT(n.insertdate, '%Y-%m-%d %H:%i:%s') as insertdate FROM tbl_notification as n WHERE n.user_id = '"+req.user_id+"' AND n.user_type = 'Vendor' order by n.id DESC limit " + req.page + "," + req.per_page + " ";
        }
        else if(req.user_type == "Driver")
        {
            sql = "SELECT n.*, DATE_FORMAT(n.insertdate, '%Y-%m-%d %H:%i:%s') as insertdate FROM tbl_notification as n WHERE n.user_id = '"+req.user_id+"' AND n.user_type = 'Driver' order by n.id DESC limit " + req.page + "," + req.per_page + " ";
        }
        //console.log(sql)
        con.query(sql, function (error, notification_list, fields) {
            if (error) {
                callback(null, error.sqlMessage);
            }
            else
            {
                callback(notification_list);
            }
        });
    },

    /*
    * Get notification counts
    */
    get_notification_counts : function (req,callback) {
        var sql_where = '';
        if(req.order_type != undefined)
            sql_where = " AND n.order_type = '"+req.order_type+"'";
        var sql = "SELECT n.*, DATE_FORMAT(n.insertdate, '%Y-%m-%d %H:%i:%s') as insertdate FROM tbl_notification as n WHERE n.user_id = '"+req.user_id+"' AND n.user_type = '"+req.user_type+"' AND status = 'Unread' "+sql_where+" order by n.id DESC ";
        con.query(sql, function (error, notification_list, fields) {
            if (error) {
                callback(null, error.sqlMessage);
            }
            else
            {
                callback(notification_list.length);
            }
        });
    },

    /*
    * Get tbl_settings
    */
    get_settings : function (attribute_name, callback) {
        con.query("SELECT * FROM tbl_settings WHERE attribute_name = '"+attribute_name+"'", function (error, result) {
            if (error) {
                callback(null, error.sqlMessage)
            }
            else
            {
                callback(result[0]);
            }
        });
    },

    /*
    * Get tbl_settings
    */
    get_all_settings : function (callback) {
        con.query("SELECT attribute_name, attribute_value FROM tbl_settings", function (error, result) {
            if (error) {
                callback(null, error.sqlMessage)
            }
            else
            {
                if(result.length > 0)
                {
                    var setting_data = {};
                    var row = 0;
                    asyncLoop(result, function (item, next)
                    { 
                        setting_data[item.attribute_name] = item.attribute_value;
                        row++;
                        next();
                    }, function ()
                    {
                        callback(setting_data);
                    });
                }
                else
                    callback(result);
            }
        });
    },

    /*
    * Create a image thumb
    */
    create_thumb : function (name,source_path,destination_path,callback) {
        //console.log(name);
        thumb({
          source: source_path+name,
          destination: destination_path,
          concurrency: 5,
          quiet: true,
          width: 350,
          suffix: '',
        }, function(files, err, stdout, stderr) {
        });
    },    

    send_email: function(subject,to_email,message,callback){
        const nodemailer = require('nodemailer');
        const transporter = nodemailer.createTransport({
            host: 'n3plcpnl0294.prod.ams3.secureserver.net',//'smtp.digitalrideglobal.com',
            port: 465,
            secure: true, // true for 465, false for other ports
            auth: {
                user: globals.email_id, // generated ethereal user
                pass: globals.email_pass // generated ethereal password
            }
        });
        // setup email data with unicode symbols
        const mailOptions = {
            from: globals.from_email,  // sender address
            to: to_email,
            subject: subject, // Subject line
            html: message
        };
    
        // send mail with defined transport object
        transporter.sendMail(mailOptions, (error, info) => {
            if (error) {
                return error;
            }
            callback(true);
        });
    },

    /*
    * Send mail
    */
    send_mail : function (to, subject, message, callback) {
        var nodemailer = require('nodemailer');

        var transporter = nodemailer.createTransport({
            host: 'n3plcpnl0294.prod.ams3.secureserver.net',
            port: 465,
            secure: true, // true for 465, false for other ports
            auth: {
                user: globals.smpt_email, // generated ethereal user
                pass: globals.smtp_password // generated ethereal password
            }
        });

        // setup email data with unicode symbols
        var mailOptions = {
            from: globals.app_name+' Application', // sender address
            to: to, // list of receivers
            subject: subject, // Subject line
            html: message // html body
        };

        // send mail with defined transport object
        transporter.sendMail(mailOptions, (error, info) => {
            if (error) {
                callback(null, error);
            }else{
                callback(true);
            }
        });
    },

    /*
     * Verify promocode is applied or not this one applied one
     */
    verifyPromocode : function( req, callback ) {
        var current_date = moment().format('YYYY-MM-DD');       
        // AND '"+current_date+"' >= start_date and '"+current_date+"' <= end_date

        var vehiclecondition = " (vehicle_id is null) ";
        if( req.vehicle_pid != undefined )
            vehiclecondition = " (vehicle_id is null OR vehicle_id = '"+req.vehicle_pid+"') ";
        
        con.query("SELECT p.*, pt.id as promocodetypeid, pt.name as promocodetypename FROM tbl_promocode as p JOIN tbl_promocode_type as pt on p.promocodetype = pt.id WHERE "+vehiclecondition+" AND UPPER(promocode) = UPPER('"+(req.promocode).trim()+"') AND count > 0 ORDER BY vehicle_id DESC ", function (err, result, fields) {
            if (!err) {
                if (result.length > 0) {
                    var resPromocode = result[0];
                    var end_date = moment(resPromocode.end_date).format('YYYY-MM-DD');

                    if (resPromocode != undefined && resPromocode.is_active === 0) {
                        callback(null, t('ride_inactivepromocode'), '0');        
                    }
                    else if (end_date < dateFormat('yyyy-mm-dd')) {
                        callback(null, t('ride_promocodeexpired'), '0');        
                    }
                    else {
                        var promocode_used_num = 0;
                        con.query('Select count(id) as promocode_used_num FROM tbl_usedpromocode WHERE user_id = "'+req.user_id+'" and promocode_id="'+resPromocode.id+'"', function(err, promoresult, fields) {
                            if (!err && promoresult.length > 0) {
                                promocode_used_num = promoresult[0].promocode_used_num;
                                if(promocode_used_num >= resPromocode.per_user_count){
                                    callback(null, t('ride_usedpromocodelimit'), '0');
                                }
                                else{
                                    callback(result, t('promocode_applied'), '1')           
                                }        
                            }
                        });
                    }
                }
                else {
                    callback(null, t('invalid_promocode'), '0');
                }
            }
            else {
                callback(null, t('text_user_err'), '0');
            }
        });
    },

    /*
     * Verify discount is applied or not this one applied one
     */
    verifyDiscount : function( req, callback ) {
        const user_id = req;
        const selectTblParcelBusinessInfo = "SELECT id, fix_price, business_name FROM tbl_parcel_business_info WHERE user_id = " + user_id;
        //console.log('selectTblParcelBusinessInfo >>', selectTblParcelBusinessInfo);
        con.query(selectTblParcelBusinessInfo, (err, businessInfo) => {
                if (!err) {
                    if (businessInfo.length >0 ) {
                        const selectParcelBusinessDiscount = "SELECT * FROM tbl_parcel_business_discount WHERE business_info_id = " + businessInfo[0].id;
                        //console.log('selectParcelBusinessDiscount >>', selectParcelBusinessDiscount);
                        con.query(selectParcelBusinessDiscount, (err, businessDiscount) => {
                            if(!err){
                                if(businessDiscount.length > 0){
                                    let end_date = moment(businessDiscount[0].end_date).format('YYYY-MM-DD');
                                    if (businessDiscount[0].is_active === 0) {
                                        callback(null, t('ride_inactivepromocode'), '0');
                                    }
                                    else if (end_date < dateFormat('yyyy-mm-dd')) {
                                        callback(null, t('ride_promocodeexpired'), '0');
                                    } else{
                                        //console.log('businessDiscount >> ', businessDiscount)
                                        //businessDiscount[0].fixed_price = businessInfo[0].fix_price == undefined ? 0.00 : businessInfo[0].fix_price;
                                        businessDiscount.map(function(businessDiscounts) {
                                            businessDiscounts['business_name'] = businessInfo[0].business_name;
                                            businessDiscounts['fix_price'] = businessInfo[0].fix_price == undefined ? 0.00 : businessInfo[0].fix_price;
                                        });             
                                        callback(businessDiscount, t('promocode_applied'), '1');
                                    }
                                }
                            }else{
                                callback(null, t('text_user_err'), '0');
                            }

                        });
                    } else {
                        const businessDiscount = [{
                            id: 0,
                            business_info_id: 0,
                            discount_amount: 10.00,
                            max_discount_amount: 1000.00,
                            discount_type: 'Percentage',
                            start_date: '2022-02-23',
                            end_date: '2022-12-31',
                            is_active: 1
                        }];
                        callback(businessDiscount, t('promocode_applied'), '1');
                    }
                } else {
                    callback(null, t('text_user_err'), '0');
                }
        });
    },

    /*
    * get distance using the google matrix
    */
    get_google_matrix : async function(source_data,ride_id, callback) {
        var distance = require('google-distance');
        distance.apiKey = globals.google_api_key;
        if(!source_data.pickup_latitude || !source_data.pickup_longitude || !source_data.dropoff_latitude || !source_data.dropoff_longitude) {
            callback(null);
        }
        else if(source_data.parcel_reciver_phone){
                distance.get(
                    {
                        index: 1,
                        origin: '' + source_data.pickup_latitude + ',' + source_data.pickup_longitude + '',
                        destination: '' + source_data.dropoff_latitude + ',' + source_data.dropoff_longitude + ''
                    },
                    function (err, data) {
                        if (err)
                            callback(null)
                        else{
                            callback(data);
                        }

                    });
        }
        else{
            const selectRideLocaltionLatLon = "SELECT CONCAT(longitude, ',',latitude, ';') AS latLon FROM tbl_ride_location WHERE ride_id="+ride_id;
            con.query(selectRideLocaltionLatLon, async (err, rideLatLon)=> {
                if(!err){
                    let fullUrl = "https://route.digitalrideglobal.com/route/v1/driving/"
                    let latLonUrl='';
                    if(rideLatLon.length > 0) {
                        let ridesLatLon = [];
                        if(rideLatLon.length > 150){
                            let diffBetweenRideLatLon = Math.floor(rideLatLon.length/150);
                            let count = 0;
                            for(let x in rideLatLon){
                                if(parseInt(x)===count){
                                    count += diffBetweenRideLatLon;
                                    ridesLatLon.push(rideLatLon[x]);
                                }
                            }
                        }


                        if(ridesLatLon.length === 0){
                            rideLatLon.map(latLon => {
                                latLonUrl += latLon.latLon;
                            });
                        }else{
                            ridesLatLon.map(latLon => {
                                latLonUrl += latLon.latLon;
                            })
                        }
                        fullUrl += latLonUrl;
                        fullUrl = fullUrl.slice(0, -1);

                        const response = await apiCall('get', fullUrl, null, null, 'get_google_matrix');
                        if(response!=undefined){
                            callback(response.data);
                        }else{
                            distance.get(
                                {
                                    index: 1,
                                    origin: '' + source_data.pickup_latitude + ',' + source_data.pickup_longitude + '',
                                    destination: '' + source_data.dropoff_latitude + ',' + source_data.dropoff_longitude + ''
                                },
                                function (err, data) {
                                    if (err)
                                        callback(null)
                                    else{
                                        callback(data);
                                    }

                                });
                        }
                    } else{
                        distance.get(
                            {
                                index: 1,
                                origin: '' + source_data.pickup_latitude + ',' + source_data.pickup_longitude + '',
                                destination: '' + source_data.dropoff_latitude + ',' + source_data.dropoff_longitude + ''
                            },
                            function (err, data) {
                                if (err)
                                    callback(null)
                                else{
                                    callback(data);
                                }

                            });
                    }

                }else{
                    distance.get(
                        {
                            index: 1,
                            origin: '' + source_data.pickup_latitude + ',' + source_data.pickup_longitude + '',
                            destination: '' + source_data.dropoff_latitude + ',' + source_data.dropoff_longitude + ''
                        },
                        function (err, data) {
                            if (err)
                                callback(null)
                            else{
                                callback(data);
                            }

                        });
                }
            })


        }
    },

    // get notification badge counts
    get_badge_counts(user_id, receiver_type, callback){
        con.query("SELECT COUNT(receiver_id) as counts FROM tbl_notification WHERE receiver_id = ? AND receiver_type = ? AND is_read = ?", [user_id, receiver_type,'Unread'], function (error, result) {
            if (error) {
                callback(0)
            }
            else
            {
                var badge = result[0]['counts'] + 1;
                callback(badge);
            }
        });
    },

     // Prepare data for push notification
        prepare_notification: function (data) {
        if(data.receiver_type === "Driver"){
            var topic = globals.driver_bundle_id
            var sql = "SELECT ud.device_token, ud.device_type FROM tbl_user_device ud  WHERE ud.device_token!='' AND ud.user_id='"+data.receiver_id+"' AND ud.user_type = 'Driver'"
        }else if(data.receiver_type === "Customer"){
            var topic = globals.customer_bundle_id
            var sql = "SELECT ud.device_token,ud.device_type FROM tbl_user_device ud  WHERE ud.device_token!='' AND ud.user_id='"+data.receiver_id+"' AND ud.user_type = 'Customer'"
        }else if(data.receiver_type === "AllCustomer"){
            var topic= "com.digitalride";
            var sql = "SELECT ud.device_token, ud.device_type FROM tbl_user_device where user_type='Customer'";
        }else if(data.receiver_type === "AllDriver"){
            var topic= globals.driver_bundle_id
            var sql = "SELECT ud.device_token, ud.device_type FROM tbl_user_device where user_type='Driver'";
        }
        con.query(sql,function (err, result) {
            // console.log(this.sql);
            let globalTopic = data.topic_name;
            let globalTopicPush = '/topics/broadcast';
            var msg = t(data.msg, {field: data.name })

            if (!err && result[0] !== undefined && result[0].device_token !== 0) {
                // console.log(result[0])
                const localizify = require('localizify')
                localizify.setLocale((result[0].language !== '') ? result[0].language : 'en');
                Validate.get_badge_counts(data.receiver_id,data.receiver_type,function(badge_count){
                    //Send push notification
                    const push_message = {
                        title: globals.app_name, 
                        message: msg,
                        action_id: data.action_id,
                        sender_id: data.sender_id,
                        receiver_id: data.receiver_id,
                        tag: data.tag,
                    }
                    const pushMessageMqtt = {
                        title: globals.app_name,
                        message: msg,
                        action_id: data.action_id,
                        sender_id: data.sender_id,
                        receiver_id: data.receiver_id,
                        tag: data.tag,
                        setTimeOut: dateFormat('yyyy-mm-dd HH:MM:ss')
                    }
                    if(data.pickup_address !== undefined)
                    {
                        push_message['pickup_address'] = data.pickup_address
                        push_message['dropoff_address'] = data.dropoff_address
                    }
                    // console.log(push_message);
                    const push_data = {
                        topic : topic,
                        badge: badge_count,
                        alert: {
                            title: globals.app_name,
                            body: msg
                        },
                        custom: {
                            title: globals.app_name,
                            body: msg,
                            message: push_message,
                            action_id: data.action_id,
                            tag: data.tag,
                            setTimeOut: dateFormat('yyyy-mm-dd HH:MM:ss')
                        },
                    };
                    const mqttPushData = {
                        topic : topic,
                        badge: badge_count,
                        alert: {
                            title: globals.app_name,
                            body: msg
                        },
                        message: pushMessageMqtt,

                    }
                    if(result[0].device_type === "I"){
                        push_data['sound'] = "default"
                    }
                    if(push_message.receiver_id != undefined){
                        globalTopic = push_message.receiver_id;
                        globalTopicPush = result[0].device_token
                    }

                    //For Sending Broadcast to all audience
                    if(data.topic_name === 123456789){
                        push_data.to = '/topics/broadcast';
                        delete push_data.receiver_id
                    }
                    if(data.topic_name === 987654321){
                        push_data.to = '/topics/broadcast';
                        delete push_data.receiver_id
                    }
                    console.log('push_data >>> ', push_data);
                    Validate.send_push(globalTopicPush, push_data);
                    Validate.mqtt_client(globalTopic,mqttPushData);
                } )
            }
            //insert data in notification list table
            if(data.add_notification != undefined && data.add_notification === 1){
                // con.query("DELETE FROM tbl_notification WHERE ?", {action_id : data.action_id}, function (err, result) {  
                    Validate.insert_notification({
                        sender_id : data.sender_id,
                        sender_type : data.sender_type,
                        receiver_type : data.receiver_type,
                        receiver_id: data.receiver_id,
                        action_id: data.action_id,
                        message: msg,
                        tag: data.tag,
                        status : data.status
                    })
                // });
            }
        });
    },
        
    /*
    * Update the schedule order request
    */
    later_ride_request_cron(callback){
        var datetime = require('node-datetime');
        var customer_model = require('../modules/v1/Customer/customer_model');
        var dt = datetime.create();
        var date = dt.format('Y-m-d H:M:S');
        //con.query("SELECT r.*,r.id as ride_id FROM tbl_ride r WHERE r.ride_type = 'Later' AND SUBTIME(r.start_datetime, '1:00:0.00000') <= '"+date+"' AND status = 'Pending'",function (err, result, fields){
        con.query("SELECT r.*,r.id as ride_id FROM tbl_ride r WHERE r.ride_type = 'Later' AND r.start_datetime <= '"+date+"' AND status = 'Pending'",function (err, result, fields){
        if(!err){
                if (result.length > 0) {
                    asyncLoop(result, function (item, next) {
                            // console.log(item)
                            //Update ride type
                            /*Get Current Fare*/
                            var city_of_find = 'Dhaka';
                            var vehicle_id = item.vehicle_id;
                            var query_fare_with_time = "SELECT * FROM `tbl_fare_with_time` WHERE"+
                                                        " city_name = '"+city_of_find.trim()+"'"+
                                                        " AND STATUS = 'Active'"+
                                                        " AND vehicle_id = "+vehicle_id+""+
                                                        " AND '"+ dateFormat('HH:MM:ss')+"' between start_time and end_time";
                            //console.log(query_fare_with_time);
                            con.query(query_fare_with_time,function(err, fare_result, fields){
                                if(!err && fare_result.length > 0){
                                    //return result[0];
                                    con.query('UPDATE tbl_ride SET ? WHERE id=?', [{ ride_type: 'Now', base_fare: fare_result[0].base_fare, rate_per_km: fare_result[0].rate_per_km, rate_per_min: fare_result[0].rate_per_min, cancellation: fare_result[0].cancellation}, item.ride_id]);
                                    customer_model.send_next_near_driver(item.ride_id, function(ride_status){ });
                                    next();
                                }else{
                                    //return null;
                                    callback({},t('text_estimation_not_found'),2)
                                }
                            });
                            /*Get Current Time Fare Finish*/
                            /*con.query('UPDATE tbl_ride SET ? WHERE id=?', [{ ride_type: 'Now' }, item.ride_id]);
                                   
                            customer_model.send_next_near_driver(item.ride_id, function(ride_status){ });
                            next();*/
                        }, function () {
                            callback(true)    
                    });
                }else{
                    callback(true);
                }

            }else{
                callback(true);                
            }
        });
    },    

    //insert into notification table
    insert_notification: function (data, callback) {
        //find individual query
        con.query("INSERT INTO tbl_notification SET ?", data, function (err, result) {  });
    },
    //delete notification table
    delete_notification: function (where, callback) {
        //find individual query
        con.query("DELETE FROM tbl_notification WHERE ?", where, function (err, result) {  });
    },

    /*
    * Send GCM push notification
    */
    send_push: async function(Ids,data){
        if(Ids === '/topics/broadcast'){
            const header = {
                Authorization: 'key='+globals.gcm,
            }
            const fcmPush = await apiCall('post', 'https://fcm.googleapis.com/fcm/send', data, header, 'send_push');
            if(fcmPush.data){
                    // console.log(fcmPush.data);
            }
        }else{
            const settings = {
                gcm: {
                    id: globals.gcm,
                },
                apn: {
                    token: {
                        key: globals.p8_name, // optionally: fs.readFileSync('./certs/key.p8')
                        keyId: globals.key_id,
                        teamId: globals.team_id,
                    },
                    production: true
                }
            };
            // console.log(settings);
            const PushNotifications = require('node-pushnotifications');
            const push = new PushNotifications(settings);
            push.send(Ids, data, (err, result) => {
                if (err)
                    console.log(err);
                else{
                    // console.log(result);
                    // console.log("results-------->",result[0]);
                }
            });
        }

    },

    // get notification badge counts
    get_static_otp(country_code, phone, user_type, callback){
        con.query("SELECT * FROM tbl_static_otp WHERE country_code = ? AND phone = ? AND user_type = ?", [country_code, parseInt(phone), user_type], function (error, result) {
            if (error) {
                callback(0)
            }
            else if(result.length > 0){
                callback(1);
            }
            else
            {
                callback(2);
            }
        });
    },

    /*
    * Unlink file from server
    */
    unlink_file(fileName){
        var fs = require('fs'); 
        var directory = "./public/images/path_images/";
        var filename = fileName+'.png'
        var filePath = directory+filename;//'c:/book/discovery.docx'; 
        try {
            fs.unlinkSync(filePath);
            //file removed
          } catch(err) {
            console.error(err)
          }
    },

    /*
    * Get referral Bonus amount
    */
   get_referral_amount_settings : function (param, callback) {
        try {
            var needVehicle = param.user_type == 'Driver' ? " AND trb.vehicle_id = "+param.vehicle_id+"" : "";
            var query = "SELECT trb.amount, trb.max_no_of_referral, trb.no_of_ride, trb.ride_amount, trb.referral_user_percentage, trb.referred_user_percentage,"+
                        " (SELECT  COUNT(tru.id) FROM tbl_referral_use AS tru WHERE tru.referral_user = "+param.refer_by+" ) AS no_of_current_referral"+
                        " FROM `tbl_referral_bonus` AS trb"+
                        " WHERE"+ 
                        " trb.user_type = '"+param.user_type+"'"+
                        " AND trb.status = 'Active'"+needVehicle+ //whether need Vehicle
                        " AND trb.city_id = "+param.city_id+"";
            //console.log(query);
            con.query(query, function (error, result) {
                if (error) {
                    callback(null, error.sqlMessage)
                }
                else
                {
                    callback(result[0]);
                }
            });
        }catch(err){
            callback(err, err.message, 1064);
        }
    },

    /* get driver Vehicle and Country */
    get_user_data_for_referral : function (id, callback) {
        try{
            con.query("SELECT city_id, vehicle_id, user_type, latitude, longitude, currently_online, user_type FROM tbl_user WHERE id = '"+id+"' ",function(err, result, fields){
                if(!err && result.length > 0){
                    //console.log(result[0]);
                    callback( result[0] );
                }else{
                    callback( null );
                }
            });
        }catch(err){
            callback(err, err.message, 1064);
        }
    },    


    // get promocode type list
    get_service_city_list : function(req,callback) {
        const lang = localizify.detectLocale(req.headers['accept-language']) || "en";
        var query = "";
        if (lang == 'en') {
            query = "SELECT id, name FROM tbl_city where status = 'Active'"; 
        }
        else if (lang == 'bn') {
            query = "SELECT id, name_bn FROM tbl_city where status = 'Active'";
        } 
        //console.log(query);
        con.query(query, function (err, result, fields) {
            if (!err) {
                if (result.length > 0) {
                    callback(result, t('service_city_typelist_found'), 1);    
                }
                else {
                    callback(null, t('service_city_typelist_notfound'), 1);
                }
            }
            else {
                callback(null, t('text_user_err'), 0);
            }
        });
    },

    // get bonus listing
    get_current_bonus : function(req,callback) {
        var query = "SELECT tru.user_id, tru.referral_amount, tru.no_of_ride, tru.ride_amount, tru.status, tru.current_no_of_ride,"+
        " tru.current_ride_amount, tu.name "+
        " FROM tbl_referral_use AS tru"+
        " LEFT JOIN tbl_user AS tu ON tru.user_id = tu.id"+
        " WHERE tru.referral_user = "+req.user_id+
        " ORDER BY tru.id DESC LIMIT "+((req.page - 1) * globals.per_page)+","+ globals.per_page +" ";
        //var query = "CALL GetCurrentBonusByUserId('"+req.user_id+"', @user_id, @referral_amount, @no_of_ride, @current_status, @current_no_of_ride, @current_ride_amount, @referrer_name)";
        //console.log(query);
        con.query(query, function (err, result, fields) {
            if (!err) {
                //console.log(result);
                if (result.length > 0) {
                    callback(result, t('driver_bonus_found'), 1);    
                }
                else {
                    callback(null, t('driver_bonus_not_found'), 2);
                }
            }
            else {
                callback(null, t('text_user_err'), 0);
            }
        });
    },

    /* add withdraw request */    
    add_withdraw_request : function(req, callback) {
        var params = {
            user_id : req.user_id,
            amount : req.amount,
            payment_type : req.payment_type,
            payment_account : req.payment_account,
        }
        con.query("INSERT INTO tbl_withdraw_request SET ?", params, function(err,result,fields){
            if (!err) {
                callback(null, t('text_withdraw_request_successful'), '1');           
            }   
            else {
                callback(null, t('text_user_err'), '0');   
            }
        });         
        
        return false;         
    },

    /* get driver Vehicle and Country */
    api_version : function (req, callback) {
        var type = '';
        if(req.user_type == 'Customer'){type = 'customer_play_store';} else {type = 'driver_play_store';}
        try{
            con.query("SELECT "+type+" as version FROM tbl_api_version", function(err, result, fields){
                if(!err && result.length > 0){
                    //console.log(result[0]);
                    callback( result[0] );
                }else{
                    callback( null );
                }
            });
        }catch(err){
            callback(err, err.message, 1064);
        }
    },

    /*
    * Send SMS
    */
    get_district_name: function(req,callback) {
            var apiEnd = 'https://maps.digitalrideglobal.com/api/reverse?format=json&lat='+req.lat+'&lon='+req.long+'&zoom=18&addressdetails=1';
            //console.log(apiEnd);
            var axios = require("axios");
            axios({
                headers: {
                    "Accept-Language": "en"
                },
                method: 'get',
                url: apiEnd,
                //data : {}       
            })
            //ax.post(apiEnd, payload)
            .then(function (response) {
                //console.log("response :: ",response.data.address);
                if(response){
                    var district_name = '';
                    if (response.data.address.state_district != undefined){
                        district_name = response.data.address.state_district.replace(/ District/ig,'').replace(/'/g,'');;
                    }else if (response.data.address.county != undefined){                        
                        district_name = response.data.address.county.replace(/ District/ig,'').replace(/'/g,'');;
                    }else if(response.data.address.town != undefined){
                        district_name = response.data.address.town.replace(/ District/ig,'').replace(/'/g,'');;
                    }/*else if(response.data.address.city != undefined){
                        district_name = response.data.address.city.replace(/ District/ig,'').replace(/'/g,'');;
                    }*/
                    else{
                        district_name = response.data.address.state.replace(/ District/ig,'').replace(/'/g,'');;
                    }
                    callback(district_name);
                }
                else
                    callback(false);  
            })
            .catch(function (error) {
                // console.log("error :: ",error)
                callback(false);  
            });
    },

    /* get user Information */
    get_current_available_promocode : function (req, callback) {
        try{
            //console.log( ' date >> ', moment().subtract(6, 'months').format('YYYY-MM-DD'));
            let last_six_month = moment().subtract(6, 'months').format('YYYY-MM-DD');
            let available_promo_query = "SELECT id, vehicle_id as p_id, is_active, promocode, amount, amounttype, max_amount, start_date, end_date, description from tbl_promocode "+
                        "where promocodetype = 1 "+
                        "AND is_active = 1 "+
                        "AND insertdate >= '"+last_six_month+"' "+
                        "ORDER BY id DESC "+
                        "LIMIT "+((req.page - 1) * globals.per_page)+","+ globals.per_page +"";

            //console.log('available_promo_query >> ', available_promo_query);       

            con.query(available_promo_query, function(err, result, fields){
                if(!err && result.length > 0){
                    //console.log(result[0]);
                    callback(result, t('promocode_list_found'), 1);
                }else{
                    callback( null );
                }
            });
        }catch(err){
            callback(null, t('promocode_list_not_found'), 0);
        }
    },

    //get vehicle made list
    get_vehicle_make_list : function(req, callback) {
        query = "SELECT id, name FROM tbl_vehicle_manufacture where status = 'Active' and vehicle_category_id = "+req.vehicle_type+" order by name asc";
        //console.log(query);
        con.query(query, function (err, result, fields) {
            if (!err) {
                if (result.length > 0) {
                    callback(result, t('vehicle_make_found'), 1);    
                }
                else {
                    callback(null, t('vehicle_make_not_found'), 2);
                }
            }
            else {
                callback(null, t('text_user_err'), 0);
            }
        });
    },

    //get vehicle made list
    get_vehicle_make_by_made_list : function(req, callback) {
        //console.log('now req >> ', req);
        query = "SELECT id, name FROM tbl_vehicle_model where status = 'Active' AND manufacture_id = "+req.manufacture_id+" order by name asc";
        //console.log(query);
        con.query(query, function (err, result, fields) {
            if (!err) {
                if (result.length > 0) {
                    callback(result, t('vehicle_model_found'), 1);    
                }
                else {
                    callback(null, t('vehicle_model_not_found'), 2);
                }
            }
            else {
                callback(null, t('text_user_err'), 0);
            }
        });
    },

    //Return Current Zone
    check_current_zone: function (longitude, latitude, callback) {
        //var lookup = new PolygonLookup( featureCollection ); //previous Area
        var lookup = new PolygonLookup( featureCollectionDhakaCityNew );
        var poly = lookup.search( longitude, latitude );
        //console.log('poly >> ', poly);
        if(poly != undefined){
            //sconsole.log( 'resulted Poly >> ', poly.properties.id ); // Agargaon
            callback(poly.properties.id);
        }else{
            //console.log('not found any Data');
            callback(0);
        }
    },

    //Return Current Zone
    check_dhaka_city_corporation: function (longitude, latitude) {
        //console.log('Supplied  location >> ', longitude +' <<<>>> '+ latitude);
        //var lookup = new PolygonLookup( featureCollectionDhakaCity ); //Previous Map
        var lookup = new PolygonLookup( featureCollectionDhakaCityNew );
        var poly = lookup.search( longitude, latitude );
        //console.log('poly >> ', poly);
        if(poly != undefined){
            return 1;
            //callback(1);
        }else{
            return 0;
            //console.log('not found any Data');
            //callback(0);
        }
    },

    //Return Current Zone
    check_bangladesh_map: function (longitude, latitude) {
        var lookup = new PolygonLookup( featureCollectionBangladeshMap );
        var poly = lookup.search( longitude, latitude );
        //console.log('poly >> ', poly);
        if(poly != undefined){
            return 1;
            //callback(1);
        }else{
            return 0;
            //console.log('not found any Data');
            //callback(0);
        }
    },

    intercity_check_for_car: function (longitude, latitude) {
        //console.log('Supplied  location >> ', longitude +' <<<>>> '+ latitude);
        var lookup = new PolygonLookup( intercity_charge_area );
        var poly = lookup.search( longitude, latitude );
        // console.log('poly >> ', poly);
        if(poly != undefined){
            return 1;
            //callback(1);
        }else{
            return 0;
            //console.log('not found any Data');
            //callback(0);
        }
    },

    update_uuid: function (req, callback) {
        let params  = {
            uuid: req.uuid,
        };
        con.query('UPDATE tbl_user_device SET ? WHERE user_id = ?', [params,req.user_id], function (err, result, fields) {
            if(!err){
                callback('success', t(req.uuid), 1);
            }else{
                callback('error', t(req.uuid), 2);
            }
        });
    },
    
}

module.exports = Validate;
