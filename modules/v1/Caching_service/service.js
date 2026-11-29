const Client = require('../../../config/redis-client');
const dateFormat = require("dateformat");
var con = require('../../../config/database');
const globals = require('../../../config/constants');

const Redis = {

    /* save token to redis server */
    save_token: async function (callback) {
        // await Client.connect();
        // await Client.set('drl', 'drl values');
        // const value = await Client.get('drl');
        // console.log('value----->', value);
        // const query = "SELECT" +
        //     " tv.`id`, tv.name, tv.`vehicle_type`, tv.`vehicle_gender`, tv.`sub_title`,tv.`capacity`, tv.`level`, tv.`selected_image`, tv.`unselected_image`, tv.`parent_id` AS pid," +
        //     " tfwt.`base_fare`, tfwt.`minimum_fare`,tfwt.`rate_per_km`,tfwt.`rate_per_min`, tfwt.`cancellation`" +
        //     " FROM `tbl_fare_with_time` AS tfwt" +
        //     " LEFT JOIN `tbl_vehicle` AS tv ON tfwt.`vehicle_id` = tv.`id`" +
        //     " LEFT JOIN tbl_city_wise_vehicle AS tcwv ON tfwt.`vehicle_id` = tcwv.`vehicle_id`" +
        //     " WHERE" +
        //     //" tcwv.`status` = 'Active' AND" +
        //     " (tcwv.`city_name` = 'Dhaka') AND" +
        //     " '" + dateFormat('HH:MM:ss') + "' BETWEEN tfwt.start_time AND tfwt.end_time " +
        //     " ORDER BY tv.parent_id, tv.order_in";

        const query = "SELECT ud.user_id AS user_id,us.name AS name, ud.token AS token, ud.uuid AS uuid FROM tbl_user_device AS ud JOIN tbl_user AS us ON us.id = ud.user_id"
        con.query(query, async (err, users)=> {
            if(!err){
                if(users.length > 0){
                    // console.log('sub_vehicle_category--------------------->', sub_vehicle_category);
                    // sub_vehicle_category.map(users => {
                    //
                    // })
                    // const stringSubVehicleCategory = JSON.stringify(sub_vehicle_category)
                    users.map( async users => {
                        const stringifyUser = JSON.stringify(users);
                        await Client.set(users.token, stringifyUser);
                    })
                    // await Client.set("Ayon", "Connection hoise mara khan");
                    // console.log('sub_vehicle_category---------->', typeof stringSubVehicleCategory);
                    // await Client.set('vehicleFareestimation', "stringSubVehicleCategory");

                    callback(users.length, 'Save token to the redis', 1);
                }else{
                    callback(null, 'Users info not found', 0);
                }

            }else{
                callback(null, 'Somthing went wrong', 0);
            }
        });
    },

    /* save promotion to redis */
    home_page_promotion: async function (callback) {
        const query = "SELECT id, CONCAT('" + globals.HOME_PAGE_PROMOTIONS_PATH_IMAGE + "',image_path) as path, version FROM tbl_promotions WHERE is_active = 'yes' ORDER BY id DESC";
        con.query(query, async (err, promotions)=> {
            if(!err){
                if(promotions.length > 0){
                    const stringifyPromotion = JSON.stringify(promotions);
                    await Client.set("promotions", stringifyPromotion);

                    callback(promotions.length, 'Save promotions to redis', 1);
                }else{
                    callback(null, 'Users info not found', 0);
                }

            }else{
                callback(null, 'Somthing went wrong', 0);
            }
        });
    },


    /* save h3_resolution8_sub_zone to redis server */
    save_for_h3_resolution: async function (callback) {
        //const query = "SELECT ud.user_id AS user_id,us.name AS name, ud.token AS token, ud.uuid AS uuid FROM tbl_user_device AS ud JOIN tbl_user AS us ON us.id = ud.user_id"
        const query = "SELECT h3_resolution_8 FROM tbl_zones_sub";
            con.query(query, (err, h3_Datas)=> {
                if(!err){
                    if(h3_Datas.length > 0){
                        let zoneNames;
                        let zoneNamesArr = [];
                        h3_Datas.map( h3_Datas => {
                            let zoneNameArr = h3_Datas['h3_resolution_8'].split(',');
                            for (let i = 0; i < zoneNameArr.length; i++) {
                                zoneNames = zoneNameArr[i];
                            }
                            zoneNamesArr.push(zoneNames);
                        });
                        zoneNamesArr.map( key => {
                            Client.set(key, '0');
                        });
                        callback(h3_Datas.length, 'Save h3 to the redis', 1);
                    }else{
                        callback(null, 'h3 info not found', 0);
                    }

                }else{
                    callback(null, 'Somthing went wrong', 0);
                }
            });

    },

    save_for_h3_resolution_for_value:  function (callback) {
        const priceRatioOfSubZone = "SELECT tpzb.price_ratio as price_ratio, tzs.h3_resolution_8 AS h3 FROM tbl_price_zone_basis AS tpzb " +
            "LEFT JOIN tbl_zones_sub AS tzs " +
            "ON tpzb.sub_zone_id = tzs.id";
        con.query(priceRatioOfSubZone, (err, priceRatioSubZone)=> {
            if(!err){
                let priceArr = [];
                let objForPrice;
                let zoneNames;
                if(priceRatioSubZone.length > 0){
                    priceRatioSubZone.map( price => {
                        let zoneNameArr = price.h3.split(',');
                        for (let i = 0; i < zoneNameArr.length; i++) {
                            zoneNames = zoneNameArr[i];
                            objForPrice = {
                                priceRatio: price.price_ratio,
                                priceZone: zoneNames
                            }
                            priceArr.push(objForPrice);
                        }
                    });
                    priceArr.map( async priceObject => {
                        await Client.set(priceObject.priceZone, priceObject.priceRatio)
                    })

                    callback(priceRatioSubZone.length, 'Price Ratio found', 1);
                } else{
                    callback(null, 'h3 info not found', 0);
                }
            }else{
                console.log('err------>', err);
                callback(null, 'Somthing went wrong', 0);
            }
        })
    },

    /* notifications to redis */
    notification_and_advert: async function (callback) {
        // android_customer,android_driver,ios_customer,ios_driver
        const queryNotificationAndroidCustomer = "SELECT title, content, image_url, insert_date FROM tbl_app_notifications WHERE FIND_IN_SET('android_customer', user_type) AND status = 'active' AND type = 'notification' ORDER BY id DESC";
        con.query(queryNotificationAndroidCustomer, async (err, notificationAndroidCustomer)=> {
            if(!err){
                if(notificationAndroidCustomer.length > 0){
                    const stringifynotificationAndroidCustomer = JSON.stringify(notificationAndroidCustomer);
                    await Client.set("android_customer_notification", stringifynotificationAndroidCustomer);
                    const queryNotificationAndroidDriver = "SELECT title, content, image_url, insert_date FROM tbl_app_notifications WHERE FIND_IN_SET('android_driver', user_type) AND status = 'active' AND type = 'notification' ORDER BY id DESC";
                    con.query(queryNotificationAndroidDriver, async (err, notificationAndroidDriver)=> {
                        if(!err){
                            if(notificationAndroidDriver.length > 0){
                                const stringifynotificationAndroidDriver = JSON.stringify(notificationAndroidDriver);
                                await Client.set("android_driver_notification", stringifynotificationAndroidDriver);
                                const queryNotificationIosCustomer = "SELECT title, content, image_url, insert_date FROM tbl_app_notifications WHERE FIND_IN_SET('ios_customer', user_type) AND status = 'active' AND type = 'notification' ORDER BY id DESC";
                                con.query(queryNotificationIosCustomer, async (err, notificationIosCustomer)=> {
                                    if(!err){
                                        if(notificationIosCustomer.length > 0){
                                            const stringifynotificationIosCustomer = JSON.stringify(notificationIosCustomer);
                                            await Client.set("ios_customer_notification", stringifynotificationIosCustomer);
                                            const queryNotificationIosDriver = "SELECT title, content, image_url, insert_date FROM tbl_app_notifications WHERE FIND_IN_SET('ios_driver', user_type) AND status = 'active' AND type = 'notification' ORDER BY id DESC";
                                            con.query(queryNotificationIosDriver, async (err, notificationIosDriver)=> {
                                                if(!err){
                                                    if(notificationIosDriver.length > 0){
                                                        const stringifynotificationIosDriver = JSON.stringify(notificationIosDriver);
                                                        await Client.set("ios_driver_notification", stringifynotificationIosDriver);
                                                        const queryAdvertAndroidCustomer = "SELECT title, content, image_url, insert_date FROM tbl_app_notifications WHERE FIND_IN_SET('android_customer', user_type) AND status = 'active' AND type = 'advert' ORDER BY id DESC";
                                                        con.query(queryAdvertAndroidCustomer, async (err, advertAndroidCustomer)=> {
                                                            if(!err){
                                                                if(advertAndroidCustomer.length > 0){
                                                                    const stringifyAdvertAndroidCustomer = JSON.stringify(advertAndroidCustomer);
                                                                    await Client.set("android_customer_advert", stringifyAdvertAndroidCustomer);
                                                                    const queryAdvertAndroidDriver = "SELECT title, content, image_url, insert_date FROM tbl_app_notifications WHERE FIND_IN_SET('android_driver', user_type) AND status = 'active' AND type = 'advert' ORDER BY id DESC";
                                                                    con.query(queryAdvertAndroidDriver, async (err, advertAndroidDriver)=> {
                                                                        if(!err){
                                                                            if(advertAndroidDriver.length > 0){
                                                                                const stringifyAdvertAndroidDriver = JSON.stringify(advertAndroidDriver);
                                                                                await Client.set("android_driver_advert", stringifyAdvertAndroidDriver);
                                                                                const queryAdvertIosCustomer = "SELECT title, content, image_url, insert_date FROM tbl_app_notifications WHERE FIND_IN_SET('ios_customer', user_type) AND status = 'active' AND type = 'advert' ORDER BY id DESC";
                                                                                con.query(queryAdvertIosCustomer, async (err, advertIosCustomer)=> {
                                                                                    if(!err){
                                                                                        if(advertIosCustomer.length > 0){
                                                                                            const stringifyAdvertIosCustomer = JSON.stringify(advertIosCustomer);
                                                                                            await Client.set("ios_customer_advert", stringifyAdvertIosCustomer);
                                                                                            const queryAdvertIosDriver = "SELECT title, content, image_url, insert_date FROM tbl_app_notifications WHERE FIND_IN_SET('ios_driver', user_type) AND status = 'active' AND type = 'advert' ORDER BY id DESC";
                                                                                            con.query(queryAdvertIosDriver, async (err, advertIosDriver)=> {
                                                                                                if(!err){
                                                                                                    if(advertIosDriver.length > 0){
                                                                                                        const stringifyAdvertIosDriver = JSON.stringify(advertIosDriver);
                                                                                                        await Client.set("ios_driver_advert", stringifyAdvertIosDriver);
                                                                                                        callback(advertIosDriver.length, 'data saved to redis', 1);
                                                                                                    }else{
                                                                                                        callback(null, 'Advert for driver info not found', 0);
                                                                                                    }

                                                                                                }else{
                                                                                                    callback(null, 'Something went wrong', 0);
                                                                                                }
                                                                                            });
                                                                                        }else{
                                                                                            callback(null, 'Advert customer not found', 0);
                                                                                        }

                                                                                    }else{
                                                                                        callback(null, 'Something went wrong', 0);
                                                                                    }
                                                                                });
                                                                            }else{
                                                                                callback(null, 'advert for driver info not found', 0);
                                                                            }

                                                                        }else{
                                                                            callback(null, 'Something went wrong', 0);
                                                                        }
                                                                    });
                                                                }else{
                                                                    callback(null, 'advert customer not found', 0);
                                                                }

                                                            }else{
                                                                callback(null, 'Something went wrong', 0);
                                                            }
                                                        });
                                                    }else{
                                                        callback(null, 'notification for driver info not found', 0);
                                                    }

                                                }else{
                                                    callback(null, 'Something went wrong', 0);
                                                }
                                            });
                                        }else{
                                            callback(null, 'notification customer not found', 0);
                                        }

                                    }else{
                                        callback(null, 'Something went wrong', 0);
                                    }
                                });
                            }else{
                                callback(null, 'notification for driver info not found', 0);
                            }

                        }else{
                            callback(null, 'Somthing went wrong', 0);
                        }
                    });
                }else{
                    callback(null, 'notification customer not found', 0);
                }

            }else{
                callback(null, 'Something went wrong', 0);
            }
        });









    },

    /* Save surge to redis and database for backup */
    surge: async function (req, callback) {
        if(req.surge){
            const updateSurgeParam = {
                surge: req.surge
            }
            const updateSurgeQuery = "UPDATE tbl_fare_with_time SET ?";
            con.query(updateSurgeQuery, updateSurgeParam, async (err, result)=> {
                if(!err){
                    await Client.set('surge', req.surge);
                    callback(updateSurgeParam.surge, "Surge Save to redis successfully", 1);
                }else{
                    callback(null, 'Something went wrong', 0);
                }
            });
        }
    },

    /* save promotion to redis */
    save_driver_comission: async function (req, callback) {
        //console.log('parent_id >> ', req.parent_id);
        const query = "SELECT start_time, end_time, driver_percent, owner_percent, version from tbl_driver_commission WHERE parent_id="+req.parent_id+" AND status = 'enable'";
        con.query(query, async (err, driverComissionResults)=> {
            if(!err){
                if(driverComissionResults.length > 0){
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
                    //console.log('key & values', keyName + ' >>> '+driverComissionResults);
                    await Client.set(keyName, JSON.stringify(driverComissionResults));
                    callback(driverComissionResults, 'Save driver comission to redis', 1);
                }else{
                    callback(null, 'Driver comission not found', 0);
                }

            }else{
                callback(null, 'Somthing went wrong', 0);
            }
        });
    },

}
module.exports = Redis;