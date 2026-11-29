const { t } = require('localizify');
const Client = require("../../../config/redis-client");
const dateFormat = require("dateformat");
const con = require("../../../config/database");
const asyncLoop = require("node-async-loop");
var globals = require('../../../config/constants');
const common = require('../../../config/common');

let VehicleFareEstimations = {
    /* for App Backup*/
    get_vehicle_list_for_app_backup: function (req, callback) {
        let response = [];
        VehicleFareEstimations.get_vehicle_list('city', (city_wise_vehicle)=> {
             response.push({city: city_wise_vehicle});
            VehicleFareEstimations.get_vehicle_list('intercity', (intercity_wise_vehicle) => {
                 response.push({intercity: intercity_wise_vehicle});
                VehicleFareEstimations.get_vehicle_list('sub_intercity', (sub_intercity_wise_vehicle)=> {
                     response.push({sub_intercity: sub_intercity_wise_vehicle});
                    VehicleFareEstimations.get_vehicle_list('parcel', (parcel_wise_vehicle)=>{
                        const dummyVehicle = {
                            name : "Bike",
                            pid : 0,
                            id : 1,
                            sub_vehicle_category:[
                                {
                                    id: 23,
                                    pid: 1,
                                    name: 'Male',//vehicle_name,
                                    vehicle_gender: 'Bike',
                                    sub_title: '',
                                    capacity: 1,
                                    base_fare: 30,
                                    minimum_fare: 20,
                                    rate_per_km: 12.00,
                                    rate_per_min: 1.00,
                                    cancellation: 2.00,
                                    selected_image: globals.SELECTED_IMAGE + 'a7d3fa16-f9c2-4585-8ba2-561a51a53a07.jpeg',
                                    unselected_image: globals.UNSELECTED_IMAGE + 'a700d0b7-2170-40ca-b4b2-05e341e9ac7c.jpeg',
                                }

                            ]

                        }
                        response.push({parcel: parcel_wise_vehicle}, {dummy_vehicle: [dummyVehicle]});
                        callback(response, "Backup Vehicle List", 1);
                    })
                 })
             })
         });

        // const intercity = await VehicleFareEstimations.get_vehicle_list('intercity');
        // const sub_intercity = await VehicleFareEstimations.get_vehicle_list('sub_intercity');


        // Promise.all([city]).then(res=>{
        //     console.log(res);
        // })

    },

    get_vehicle_list: (city_type, callback) => {
        var intercity_rule = '';
        var intercity = 0;
        let parentOrder = '';
        //console.log('pick & Drop', pickup_city_get + ' >> '+ drop_off_city_get);
        if (city_type == 'intercity') {
            intercity_rule = " AND tcwv.intercity='yes' AND tfwt.intercity_fare='yes' AND tcwv.`status` = 'Active'";
            parentOrder = " tv.parent_id, ";
            intercity = 1;
        }else if (city_type == 'sub_intercity') {
            intercity_rule = " AND tfwt.intercity_fare='yes' AND tcwv.`status` = 'Active'";
            parentOrder = " tv.parent_id, ";
            //intercity = 1;
        } else if(city_type === 'parcel'){
            intercity_rule = " AND tfwt.intercity_fare='parcel'";
        }
        else {
            intercity_rule = " AND tfwt.intercity_fare='no' AND tcwv.`status` = 'Active'";
            parentOrder = " tv.parent_id, ";
        }
        /*Intercity logic Finish*/
        let city_name = 'Dhaka';
        var query = "SELECT" +
            " tv.`id`, tv.name, tv.`vehicle_type`, tv.`vehicle_gender`, tv.`sub_title`,tv.`capacity`, tv.`level`, tv.`selected_image`, tv.`unselected_image`, tv.`parent_id` AS pid," +
            " tfwt.`base_fare`, tfwt.`minimum_fare`,tfwt.`rate_per_km`,tfwt.`rate_per_min`, tfwt.`cancellation`, tfwt.surge" +
            " FROM `tbl_fare_with_time` AS tfwt" +
            " LEFT JOIN `tbl_vehicle` AS tv ON tfwt.`vehicle_id` = tv.`id`" +
            " LEFT JOIN tbl_city_wise_vehicle AS tcwv ON tfwt.`vehicle_id` = tcwv.`vehicle_id`" +
            " WHERE" +
            " (tcwv.`city_name` = '" + city_name + "' OR tcwv.`city_name_bn` = '" + city_name + "') AND" +
            " '" + dateFormat('HH:MM:ss') + "' BETWEEN tfwt.start_time AND tfwt.end_time " +
            intercity_rule +
            //" ORDER BY tv.parent_id, tv.order_in";
            " ORDER BY "+ parentOrder +" tv.order_in";

        con.query(query, function (err, sub_category, fields) {
            if (!err) {
                if (sub_category.length <= 0) {
                    // callback(null, t('driver_not_found'), 3);
                    callback("Driver Not Found");
                }
                else {
                    var vehicleTypeIndex = [];
                    var row = 0;
                    var MainCategory = [];
                    var VehicleMainCategoryActive = [];
                    //Process Return Data from database
                    asyncLoop(sub_category, function (subcategory, next) {
                        //Getting Active Parent ID
                        if (VehicleMainCategoryActive.indexOf(subcategory.pid) == -1) {
                            VehicleMainCategoryActive.push(subcategory.pid);
                        }

                        rate_per_kilometer = subcategory.rate_per_km;
                        //console.log('rate_per_kilometer >> ', subcategory.id + ' >>> ' + rate_per_kilometer);
                        vehicleTypeIndex[row] = {
                            id: subcategory.id,
                            pid: subcategory.pid,
                            name: city_name === 'parcel' ? 'Parcel' : subcategory.name,//vehicle_name,
                            vehicle_gender: subcategory.vehicle_gender,
                            sub_title: city_name === 'parcel' ? 'Delivery' : subcategory.sub_title,
                            capacity: subcategory.capacity,
                            base_fare: subcategory.base_fare,
                            minimum_fare: subcategory.minimum_fare,
                            rate_per_km: subcategory.rate_per_km,
                            rate_per_min: subcategory.rate_per_min,
                            cancellation: subcategory.cancellation,
                            selected_image: globals.SELECTED_IMAGE + subcategory.selected_image,
                            unselected_image: globals.UNSELECTED_IMAGE + subcategory.unselected_image,
                        };
                        row++
                        next();
                    });
                    // Process Data Finish
                    // console.log(vehicleTypeIndex);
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
                            }else{
                                o[a.pid] = o[a.pid] || {};
                                o[a.pid].sub_vehicle_category = o[a.pid].sub_vehicle_category || [];
                                o[a.pid].sub_vehicle_category.push(a);
                            }

                        });
                        return r;
                    }(nodes, 0);
                    //tree Structure Finish
                    // console.log(tree);
                    if (tree.length > 0) {
                        if (tree != undefined) {
                            callback(tree);
                        } else {
                            callback( t('text_referral_code_is_available'));
                        }
                    }
                }
            } else {
                callback(t('text_user_err'));
            }
        });


    },



    /* Current hot zone price hike
       Current Surge
    */
    surge_and_hot_zone: async function (req, callback) {
        //console.log('surge_and_hot_zone >> ', req.h3_resolution);
        const hot_zone_value = await Client.get(req.h3_resolution);
        const surge = await  Client.get("surge");
        if(hot_zone_value != null || hot_zone_value !=''){
            let parseResult = JSON.parse(hot_zone_value);
            let results = {
                'hot_zone': parseResult,
                'surge' : surge
            }
            //console.log(results);
            callback(results, 'found', 1);
        }else
        {
            let results = {
                'hot_zone': 0,
                'surge' : surge
            }
            callback(results, 'found', 1);
        }    
    },

    /* To send notification to the customer for updated fare*/
    vehicle_updated_list: function (req, callback) {
        if(req.security_key === "DRL@2021Abdullah"){
            common.prepare_notification({
                sender_id: 1,
                sender: "Admin",
                receiver_type: 'AllCustomer',
                action_id: 1,
                msg: "1",
                tag: 'UpdateVehicleList',
                title: 'Update',
                status: 'Update',
                updated: 1,
                topic_name: 123456789
            });
            const selectVersion = "SELECT version FROM `tbl_promotions` WHERE is_active='yes'"
            con.query(selectVersion, (err, version)=> {
                if(version.length > 0){
                    let count = parseInt(version[0].version);
                    count++;
                    const updateParam = {
                        version: count
                    }
                    const updateVersionQuery = "UPDATE tbl_promotions SET ?";
                    con.query(updateVersionQuery, updateParam, (err, result)=>{});
                }
            })
            callback(null,"update vehicle list changed for sending notification received successfully", 1);
        }


    },
}
module.exports = VehicleFareEstimations;