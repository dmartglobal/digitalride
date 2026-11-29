const con = require('../../../config/database')
var asyncLoop = require('node-async-loop');
var dateFormat = require('dateformat');
const { from_email } = require('../../../config/constants');

exports.getDriverAvailibility = (datePassXX, callback) => {
    let startDate = new Date(2021, 8, 16);
    let endDate = new Date(2021, 8, 17);
    
    console.log('in here.........');
    for (let day = startDate;day <= endDate; day.setDate(day.getDate() + 1)) {
    //for (let d = new Date(2021, 09, 15); d <= new Date(2021, 10, 15); d.setDate(d.getDate() + 1)) {
        console.log(day.toISOString().slice(0, 10));
        let datePass = day.toISOString().slice(0, 10);
        let startTime = datePass+' 00:00:00';
        let endTime = datePass+' 23:59:59';
        let campaignStartTime = datePass+' 08:00:00';
        let campaignEndTime = datePass+' 22:59:59';
        let count = 0;
        const selectQuery = "SELECT count(id) as number_of_occurence, FORMAT(FLOOR(((COUNT(id)*40)/60)),0) as minutes, driver_id FROM tbl_ride_location "+
                            "WHERE "+
                            "insertdate BETWEEN '"+campaignStartTime+"' AND '"+campaignEndTime+"' "+
                            "GROUP BY driver_id";
        //console.log('selectQuery >> ', selectQuery)

        con.query(selectQuery, (err, driverData)=>{
            //console.log('driverData.length >> ', driverData.length);
            asyncLoop(driverData, function (DriverList, next)
            {
                let driverId = DriverList.driver_id;
                var params = {
                    campaign_id : 1,
                    driver_id : driverId,
                    number_of_occurence: DriverList.number_of_occurence,
                    tentetive_minutes: DriverList.minutes,
                    calc_date : datePass
                }
             con.query('INSERT INTO tbl_campaign_daily_driver_data SET ?', params);

                
                let loginQuery = "SELECT TIMEDIFF(logout_time, login_time) as time_diffrence, driver_id, login_time,logout_time FROM tbl_driver_service_login "+
                                " WHERE driver_id = "+DriverList.driver_id+""+
                                " AND login_time BETWEEN '"+startTime+"' AND '"+endTime+"' "+
                                " AND logout_time BETWEEN '"+startTime+"' AND '"+endTime+"'";

                let AnotherLoginquery = "SELECT TIMEDIFF(logout_time, login_time) as time_diffrence, "+
                " driver_id, login_time,logout_time,"+
                " (SELECT COUNT(id)"+
                "  FROM tbl_ride AS tr WHERE tr.driver_id = "+driverId+" AND tr.status IN('Completed','Confirmed')"+
                "  AND tr.insertdate  BETWEEN '"+startTime+"' AND '"+endTime+"'"+
                "  ) AS confirmed_ride,"+
                " (SELECT COUNT(id)"+
                "  FROM tbl_ride AS tr WHERE tr.driver_id = "+driverId+" AND tr.status IN('Cancelled') AND cancel_by = 'Driver'"+
                "  AND tr.insertdate  BETWEEN '"+startTime+"' AND '"+endTime+"'"+
                "  ) AS cancelled_ride,"+
                "  (SELECT COUNT(id)"+
                "  FROM tbl_ride_queue AS trq WHERE trq.driver_id = "+driverId+""+
                "  AND trq.insertdate  BETWEEN '"+startTime+"' AND '"+endTime+"'"+
                "  ) AS number_of_request,"+
                " (SELECT COUNT(id)"+
                "  FROM tbl_ride_queue AS trq WHERE trq.driver_id = "+driverId+" and trq.status in('Auto_rejected')"+
                "  AND trq.insertdate  BETWEEN '"+startTime+"' AND '"+endTime+"'"+
                "  ) AS autoreject_ride,"+
                "  (SELECT COUNT(id)"+
                "  FROM tbl_ride AS tr WHERE tr.driver_id = "+driverId+" AND tr.status IN('Rejected')"+
                "  AND tr.insertdate  BETWEEN '"+startTime+"' AND '"+endTime+"'"+
                "  ) AS reject_ride FROM tbl_driver_service_login AS tdsl"+                     
                "  WHERE "+
                "  driver_id = "+driverId+""+
                "  AND login_time BETWEEN '"+startTime+"' AND '"+endTime+"'"+
                "  AND logout_time BETWEEN '"+startTime+"' AND '"+endTime+"'";

                //console.log('loginQuery >>', AnotherLoginquery) ;
                con.query(AnotherLoginquery, (err, driverLoginData)=>{
                if(!err){
                   
                        if(driverLoginData.length >0){
                            //count++;
                            let login_logout_data = '';
                            //console.log('confirmed_ride.length >> <<<<<<<<< ', driverLoginData.length);
                            if(driverLoginData.length === 1){
                               login_logout_data = 'IN:'+ dateFormat(driverLoginData[0].login_time, 'HH:MM:ss') + ' - Out: '+ dateFormat(driverLoginData[0].logout_time, 'HH:MM:ss') + ' - Stay: '+ driverLoginData[0].time_diffrence;
                            }else{
                                for(var k=0; k < driverLoginData.length; k++){
                                    login_logout_data += 'IN:'+ dateFormat(driverLoginData[k].login_time, 'HH:MM:ss') + ' - Out: '+ dateFormat(driverLoginData[k].logout_time, 'HH:MM:ss') + ' - Stay: '+ driverLoginData[k].time_diffrence+'\n';
                                }
                            }
                            // console.log('login_logout_data >> <<<<<<<<< ', login_logout_data);
                            var params = {
                                campaign_id : 1,
                                driver_id : driverId,
                                confirmed_ride : driverLoginData[0].confirmed_ride,
                                cancelled_ride : driverLoginData[0].cancelled_ride,
                                number_of_request : driverLoginData[0].number_of_request,
                                autoreject_ride : driverLoginData[0].autoreject_ride,
                                reject_ride : driverLoginData[0].reject_ride,
                                login_logout_data : login_logout_data,//'IN:'+ dateFormat(driverLoginData[0].login_time, 'HH:MM:ss') + ' - Out: '+ dateFormat(driverLoginData[0].logout_time, 'HH:MM:ss') + ' - Stay: '+ driverLoginData[0].time_diffrence,
                                calc_date: datePass,
                            }
                            //console.log('params >>', params);
                            con.query("UPDATE tbl_campaign_daily_driver_data SET ? WHERE driver_id = "+driverId+" AND calc_date='"+datePass+"'", params, function(err,result,fields){});
                            //con.query('update tbl_campaign_daily_driver_data SET ?', params);
                        }else{
                            //console.log('nai...... >> ', driverId);
                            let previousLoginQuery = "SELECT login_time,"+ 
                                                    " (SELECT COUNT(id)"+
                                                    "  FROM tbl_ride AS tr WHERE tr.driver_id = "+driverId+" AND tr.status IN('Completed','Confirmed')"+
                                                    "  AND tr.insertdate  BETWEEN '"+startTime+"' AND '"+endTime+"'"+
                                                    "  ) AS confirmed_ride,"+
                                                    " (SELECT COUNT(id)"+
                                                    "  FROM tbl_ride AS tr WHERE tr.driver_id = "+driverId+" AND tr.status IN('Cancelled') AND cancel_by = 'Driver'"+
                                                    "  AND tr.insertdate  BETWEEN '"+startTime+"' AND '"+endTime+"'"+
                                                    "  ) AS cancelled_ride,"+
                                                    "  (SELECT COUNT(id)"+
                                                    "  FROM tbl_ride_queue AS trq WHERE trq.driver_id = "+driverId+""+
                                                    "  AND trq.insertdate  BETWEEN '"+startTime+"' AND '"+endTime+"'"+
                                                    "  ) AS number_of_request,"+
                                                    " (SELECT COUNT(id)"+
                                                    "  FROM tbl_ride_queue AS trq WHERE trq.driver_id = "+driverId+" and trq.status in('Auto_rejected')"+
                                                    "  AND trq.insertdate  BETWEEN '"+startTime+"' AND '"+endTime+"'"+
                                                    "  ) AS autoreject_ride,"+
                                                    "  (SELECT COUNT(id)"+
                                                    "  FROM tbl_ride AS tr WHERE tr.driver_id = "+driverId+" AND tr.status IN('Rejected')"+
                                                    "  AND tr.insertdate  BETWEEN '"+startTime+"' AND '"+endTime+"'"+
                                                    "  ) AS reject_ride FROM tbl_driver_service_login"+   
                                                    " WHERE driver_id = "+DriverList.driver_id+""+
                                                    " AND login_time <= '"+startTime+"'"+
                                                    " order by id desc limit 1";
                                
                                    //console.log('nai...... >> ', previousLoginQuery);
                                    con.query(previousLoginQuery, (err, driverPrevLoginData)=>{
                                        if(driverPrevLoginData.length >0){
                                            //console.log('confirmed_ride.length >> <<<<<<<<< ', driverPrevLoginData.length);
                                            var params = {
                                                campaign_id : 1,
                                                driver_id : driverId,
                                                confirmed_ride : driverPrevLoginData[0].confirmed_ride,
                                                cancelled_ride : driverPrevLoginData[0].cancelled_ride,
                                                number_of_request : driverPrevLoginData[0].number_of_request,
                                                autoreject_ride : driverPrevLoginData[0].autoreject_ride,
                                                reject_ride : driverPrevLoginData[0].reject_ride,
                                                login_logout_data : 'IN:'+ dateFormat(driverPrevLoginData[0].login_time, 'yyyy-mm-dd HH:MM:ss')  + ' - Out: ~ - Stay: Logged In',
                                                calc_date: datePass,
                                            }
                                            con.query("UPDATE tbl_campaign_daily_driver_data SET ? WHERE driver_id = "+driverId+" AND calc_date='"+datePass+"'", params, function(err,result,fields){

                                            });
                                            //console.log('params in previousLoginQuery >> ', params);
                                        }
                                    });
                                
                        }
                    }
                    
                });

                next();
            });
            //console.log('count >>', count);
            
        });
    }

    callback('Kag hoice');
}

exports.getDriverTotalLoginDataWithSumOfRide = (callback) => {
    let sumOfLoginQuery =  "SELECT driver_id, campaign_id, GROUP_CONCAT(calc_date,'\\n==========\\n',login_logout_data SEPARATOR '\\n-------------------------\\n') AS total_login_logout_data,SUM(confirmed_ride) AS total_confirmed_ride,SUM(cancelled_ride) AS total_cancelled_ride, SUM(autoreject_ride) AS total_auto_rejected_ride, SUM(reject_ride) AS total_rejected_ride, SUM(tentetive_minutes) AS total_tentetive_minutes FROM tbl_campaign_daily_driver_data GROUP BY driver_id ORDER BY calc_date ASC";
    con.query(sumOfLoginQuery, (err, driverTotalLoginData)=>{
        const loginArray = [];
        loginArray.push(driverTotalLoginData);
        asyncLoop(loginArray, (totalDriverLoginLogout, next)=>{
            for(let login in totalDriverLoginLogout){
                const param = {
                    driver_id: totalDriverLoginLogout[login].driver_id,
                    campaign_id: totalDriverLoginLogout[login].campaign_id,
                    total_confirmed_ride: totalDriverLoginLogout[login].total_confirmed_ride,
                    total_cancelled_ride: totalDriverLoginLogout[login].total_cancelled_ride,
                    total_auto_rejected_ride: totalDriverLoginLogout[login].total_auto_rejected_ride,
                    total_rejected_ride: totalDriverLoginLogout[login].total_auto_rejected_ride,
                    total_login_logout_data: totalDriverLoginLogout[login].total_login_logout_data,
                    total_tentetive_hour:  minuteToHour(totalDriverLoginLogout[login].total_tentetive_minutes),
                }
                const selectDriverNameQuery = "SELECT name, vehicle_id FROM tbl_user WHERE id="+param.driver_id+" AND user_type='Driver'";
                con.query(selectDriverNameQuery, (err, driver)=>{
                    param.driver_name = driver[0].name;
                    const vehicleId = driver[0].vehicle_id;
                    const selectVehicleTypeQuery = "SELECT vehicle_type FROM tbl_vehicle WHERE id="+vehicleId;
                    con.query(selectVehicleTypeQuery, (err, vehicleType)=>{
                        param.vehicle_type = vehicleType[0].vehicle_type;
                        const insertCampaignTotalDriverData = 'INSERT INTO tbl_campaign_total_driver_data SET ?';
                        con.query(insertCampaignTotalDriverData, param, (err)=>{});
                    })
                });

            }
            next();
        });
        console.log('total campaign data insertion done.');
    });
    callback("working fine");
}

function minuteToHour(m) {
    let h = Math.floor(m/60);
    let mn = Math.floor(m - (h*60));
    if(mn<10) mn = '0'+ mn;
    return h+'.'+mn;
}

