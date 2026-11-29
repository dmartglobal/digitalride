var con = require('../../../config/database');
const dateFormat = require("dateformat");


const ReferralBonus = {

    /* referrel bonuses for referrel use from referrel bonus table */
    referrel_bonus: function (callback) {
        const referrelQuery = "SELECT tru.id, tru.user_id, tru.user_type, tru.referral_code, tu.id AS referrer_id, " +
            "tu.`user_type` AS referrar_user, tu.`vehicle_id`, tru.insertdate " +
            "FROM tbl_referral_use AS tru " +
            "LEFT JOIN tbl_user AS tu " +
            "ON tru.`referral_user` = tu.id " +
            "LEFT JOIN tbl_vehicle AS tv " +
            "ON tv.id = tu.`vehicle_id`  WHERE " +
            "tru.`insertdate` >= '2022-01-15 00:00:01' " +
            "AND tru.referral_code NOT IN('Tanvir', " +
            "'sohel', " +
            "'Munira', " +
            "'Saif', " +
            "'mamun', " +
            "'Kausar', " +
            "'LUCKY', " +
            "'jahid', " +
            "'Fahim', " +
            "'Liton', " +
            "'Mehidi', " +
            "'Arman')";

        const referralBonusQuery = "SELECT user_type, referrer_type, vehicle_id, amount, referral_user_percentage, referred_user_percentage, no_of_ride,  " +
            "referral_config " +
            "FROM tbl_referral_bonus WHERE id>=24";
        con.query(referrelQuery, (err, bonuses)=> {
            if(!err){
                if(bonuses.length > 0){
                    con.query(referralBonusQuery, (err, referralBonuses) =>{
                            let referralBonusArr = [];
                            referralBonuses.map(referralBonus => {
                                referralBonusArr.push(referralBonus);
                            });
                            referralBonusArr.map( referrals => {
                                bonuses.map( bonus => {
                                    if((referrals.referrer_type ==='customer' && referrals.user_type === 'customer') &&
                                        (bonus.referrar_user === 'Customer' && bonus.user_type === 'Customer')){
                                            const selectReferralUsers = "SELECT * FROM tbl_referral_use WHERE user_id = " + bonus.user_id+" AND referral_user = " + bonus.referrer_id;
                                            const selectNoOfRide = "SELECT tv.parent_id AS parent_id FROM tbl_ride AS tr LEFT JOIN tbl_vehicle AS tv ON tr.vehicle_id = tv.id where tr.status IN('Completed', 'Confirmed') AND tr.customer_id = " + bonus.user_id;
                                            con.query(selectReferralUsers, (err, referral_use)=> {
                                                con.query(selectNoOfRide, (err, noOfRideAndVehicle) => {
                                                    const parentId = noOfRideAndVehicle.length > 0 ? noOfRideAndVehicle[0].parent_id : 0;
                                                    if(parentId === 1 && referrals.vehicle_id === 1){
                                                        const updateParams = {
                                                            referral_amount: referrals.amount,
                                                            no_of_ride: referrals.no_of_ride,
                                                            ride_amount: referrals.ride_amount,
                                                            referral_user_percentage: referrals.referral_user_percentage,
                                                            referred_user_percentage: referrals.referred_user_percentage,
                                                        }
                                                        const updateReferralUse = "UPDATE tbl_referral_use SET ? where id = "+ bonus.id;
                                                        con.query(updateReferralUse, updateParams, (err, result)=> {
                                                        });
                                                    }

                                                    if(parentId === 2 && referrals.vehicle_id === 2){
                                                        const updateParams = {
                                                            referral_amount: referrals.amount,
                                                            no_of_ride: referrals.no_of_ride,
                                                            ride_amount: referrals.ride_amount,
                                                            referral_user_percentage: referrals.referral_user_percentage,
                                                            referred_user_percentage: referrals.referred_user_percentage
                                                        }
                                                        const updateReferralUse = "UPDATE tbl_referral_use SET ? where id = "+ bonus.id;
                                                        con.query(updateReferralUse, updateParams, (err, result)=> {});
                                                    }

                                                })

                                            })

                                    }
                                    if((referrals.referrer_type ==='driver' && referrals.user_type === 'driver') &&
                                        (bonus.referrar_user === 'Driver' && bonus.user_type === 'Driver')){
                                        const selectReferralUsers = "SELECT * FROM tbl_referral_use WHERE user_id = " + bonus.user_id+" AND referral_user = " + bonus.referrer_id;
                                        const selectUserVehicle = "SELECT tv.parent_id FROM tbl_user AS tu " +
                                            "LEFT JOIN tbl_vehicle AS tv " +
                                            "ON tu.vehicle_id = tv.id " +
                                            "WHERE tu.id=" + bonus.user_id;
                                        con.query(selectReferralUsers, (err, referral_use)=> {
                                            con.query(selectUserVehicle, (err, userVehicle) => {
                                                if(userVehicle[0].parent_id === 1 && referrals.vehicle_id===1){
                                                    const referral_config = JSON.parse(referrals.referral_config);
                                                    const updateParams = {
                                                        referral_amount: referral_config[0].amount,
                                                        no_of_ride: referral_config[0].ride_no,
                                                        ride_amount: referral_config[0].ride_amount,
                                                        referral_user_percentage: referral_config[0].referral_user_percentage,
                                                        referred_user_percentage: referral_config[0].referred_user_percentage,
                                                        current_no_of_ride: referrals.no_of_ride,
                                                        referral_config: referrals.referral_config
                                                    }
                                                    const updateReferralUse = "UPDATE tbl_referral_use SET ? where id = "+ bonus.id;
                                                    con.query(updateReferralUse, updateParams, (err, result)=> {});
                                                }
                                                // else if(noOfRideAndVehicle[0].no_of_ride === 4 &&  (noOfRideAndVehicle[0].vehicle_id === 23 || noOfRideAndVehicle[0].vehicle_id ===24) && referrals.vehicle_id===1){
                                                //     const referral_config = JSON.parse(referrals.referral_config);
                                                //     const updateParams = {
                                                //         referral_amount: referral_config[1].amount,
                                                //         no_of_ride: referral_config[1].ride_no,
                                                //         ride_amount: referral_config[1].ride_amount,
                                                //         referral_user_percentage: referral_config[1].referral_user_percentage,
                                                //         referred_user_percentage: referral_config[1].referred_user_percentage,
                                                //         current_no_of_ride: noOfRideAndVehicle[0].no_of_ride,
                                                //         referral_config: referrals.referral_config
                                                //     }
                                                //     const updateReferralUse = "UPDATE tbl_referral_use SET ? where id = "+ bonus.id;
                                                //     con.query(updateReferralUse, updateParams, (err, result)=> {
                                                //     });
                                                // }else if(noOfRideAndVehicle[0].no_of_ride === 6 &&  (noOfRideAndVehicle[0].vehicle_id === 23 || noOfRideAndVehicle[0].vehicle_id ===24) && referrals.vehicle_id===1){
                                                //     const referral_config = JSON.parse(referrals.referral_config);
                                                //     const updateParams = {
                                                //         referral_amount: referral_config[2].amount,
                                                //         no_of_ride: referral_config[2].ride_no,
                                                //         ride_amount: referral_config[2].ride_amount,
                                                //         referral_user_percentage: referral_config[2].referral_user_percentage,
                                                //         referred_user_percentage: referral_config[2].referred_user_percentage,
                                                //         current_no_of_ride: noOfRideAndVehicle[0].no_of_ride,
                                                //         referral_config: referrals.referral_config
                                                //     }
                                                //     const updateReferralUse = "UPDATE tbl_referral_use SET ? where id = "+ bonus.id;
                                                //     con.query(updateReferralUse, updateParams, (err, result)=> {
                                                //     });
                                                // }

                                                if(userVehicle[0].parent_id===2 && referrals.vehicle_id===2) {
                                                    const referral_config = JSON.parse(referrals.referral_config);
                                                    const updateParams = {
                                                        referral_amount: referral_config[1].amount,
                                                        no_of_ride: referral_config[1].ride_no,
                                                        ride_amount: referral_config[1].ride_amount,
                                                        referral_user_percentage: referral_config[1].referral_user_percentage,
                                                        referred_user_percentage: referral_config[1].referred_user_percentage,
                                                        current_no_of_ride: referrals.no_of_ride,
                                                        referral_config: referrals.referral_config
                                                    }
                                                    const updateReferralUse = "UPDATE tbl_referral_use SET ? where id = " + bonus.id;
                                                    con.query(updateReferralUse, updateParams, (err, result) => {
                                                    });
                                                }
                                                // else if( noOfRideAndVehicle[0].no_of_ride === 4 &&  (noOfRideAndVehicle[0].vehicle_id === 6 || noOfRideAndVehicle[0].vehicle_id === 7 || noOfRideAndVehicle[0].vehicle_id === 8 ) && referrals.vehicle_id===2){
                                                //     const referral_config = JSON.parse(referrals.referral_config);
                                                //     const updateParams = {
                                                //         referral_amount: referral_config[1].amount,
                                                //         no_of_ride: referral_config[1].ride_no,
                                                //         ride_amount: referral_config[1].ride_amount,
                                                //         referral_user_percentage: referral_config[1].referral_user_percentage,
                                                //         referred_user_percentage: referral_config[1].referred_user_percentage,
                                                //         current_no_of_ride: noOfRideAndVehicle[0].no_of_ride,
                                                //         referral_config: referrals.referral_config
                                                //     }
                                                //     const updateReferralUse = "UPDATE tbl_referral_use SET ? where id = "+ bonus.id;
                                                //     con.query(updateReferralUse, updateParams, (err, result)=> {
                                                //     });
                                                // }else if(noOfRideAndVehicle[0].no_of_ride === 6 &&  (noOfRideAndVehicle[0].vehicle_id === 6 || noOfRideAndVehicle[0].vehicle_id === 7 || noOfRideAndVehicle[0].vehicle_id === 8 ) && referrals.vehicle_id===2){
                                                //     const referral_config = JSON.parse(referrals.referral_config);
                                                //     const updateParams = {
                                                //         referral_amount: referral_config[2].amount,
                                                //         no_of_ride: referral_config[2].ride_no,
                                                //         ride_amount: referral_config[2].ride_amount,
                                                //         referral_user_percentage: referral_config[2].referral_user_percentage,
                                                //         referred_user_percentage: referral_config[2].referred_user_percentage,
                                                //         current_no_of_ride: noOfRideAndVehicle[0].no_of_ride,
                                                //         referral_config: referrals.referral_config
                                                //     }
                                                //     const updateReferralUse = "UPDATE tbl_referral_use SET ? where id = "+ bonus.id;
                                                //     con.query(updateReferralUse, updateParams, (err, result)=> {
                                                //     });
                                                // }

                                            })

                                        })
                                    }
                                    if((referrals.referrer_type ==='customer' && referrals.user_type === 'driver') &&
                                        (bonus.referrar_user === 'Customer' && bonus.user_type === 'Driver'))   {
                                        const selectReferralUsers = "SELECT * FROM tbl_referral_use WHERE user_id = " + bonus.user_id+" AND referral_user = " + bonus.referrer_id;
                                        const selectUserVehicle = "SELECT tv.parent_id FROM tbl_user AS tu " +
                                            "LEFT JOIN tbl_vehicle AS tv " +
                                            "ON tu.vehicle_id = tv.id " +
                                            "WHERE tu.id=" + bonus.user_id;
                                        con.query(selectReferralUsers, (err, referral_use)=> {
                                            con.query(selectUserVehicle, (err, userVehicle) => {
                                                if(userVehicle[0].parent_id === 1 && referrals.vehicle_id === 1){
                                                    const updateParams = {
                                                        referral_amount: referrals.amount,
                                                        no_of_ride: referrals.no_of_ride,
                                                        ride_amount: referrals.ride_amount,
                                                        referral_user_percentage: referrals.referral_user_percentage,
                                                        referred_user_percentage: referrals.referred_user_percentage,
                                                    }
                                                    const updateReferralUse = "UPDATE tbl_referral_use SET ? where id = "+ bonus.id;
                                                    con.query(updateReferralUse, updateParams, (err, result)=> {
                                                    });
                                                }

                                                if(userVehicle[0].parent_id === 2 && referrals.vehicle_id === 2){
                                                    const updateParams = {
                                                        referral_amount: referrals.amount,
                                                        no_of_ride: referrals.no_of_ride,
                                                        ride_amount: referrals.ride_amount,
                                                        referral_user_percentage: referrals.referral_user_percentage,
                                                        referred_user_percentage: referrals.referred_user_percentage,
                                                    }
                                                    const updateReferralUse = "UPDATE tbl_referral_use SET ? where id = "+ bonus.id;
                                                    con.query(updateReferralUse, updateParams, (err, result)=> {});
                                                }

                                            })

                                        })
                                    }
                                    if((referrals.referrer_type ==='driver' && referrals.user_type === 'customer') &&
                                        (bonus.referrar_user === 'Driver' && bonus.user_type === 'Customer')){
                                        const selectReferralUsers = "SELECT * FROM tbl_referral_use WHERE user_id = " + bonus.user_id+" AND referral_user = " + bonus.referrer_id;
                                        const selectNoOfRide = "SELECT tv.parent_id AS parent_id FROM tbl_ride AS tr LEFT JOIN tbl_vehicle AS tv ON tr.vehicle_id = tv.id where tr.status IN('Completed', 'Confirmed') AND tr.customer_id = " + bonus.user_id;
                                        con.query(selectReferralUsers, (err, referral_use)=> {
                                            con.query(selectNoOfRide, (err, noOfRideAndVehicle) => {
                                                const parentId = noOfRideAndVehicle.length > 0 ? noOfRideAndVehicle[0].parent_id : 0
                                                if(parentId === 1 && referrals.vehicle_id === 1){
                                                    const updateParams = {
                                                        referral_amount: referrals.amount,
                                                        no_of_ride: referrals.no_of_ride,
                                                        ride_amount: referrals.ride_amount,
                                                        referral_user_percentage: referrals.referral_user_percentage,
                                                        referred_user_percentage: referrals.referred_user_percentage,
                                                    }
                                                    const updateReferralUse = "UPDATE tbl_referral_use SET ? where id = "+ bonus.id;
                                                    con.query(updateReferralUse, updateParams, (err, result)=> {
                                                    });
                                                }

                                                if(parentId === 2 && referrals.vehicle_id === 2){
                                                    const updateParams = {
                                                        referral_amount: referrals.amount,
                                                        no_of_ride: referrals.no_of_ride,
                                                        ride_amount: referrals.ride_amount,
                                                        referral_user_percentage: referrals.referral_user_percentage,
                                                        referred_user_percentage: referrals.referred_user_percentage,
                                                    }
                                                    const updateReferralUse = "UPDATE tbl_referral_use SET ? where id = "+ bonus.id;
                                                    con.query(updateReferralUse, updateParams, (err, result)=> {});
                                                }

                                            })

                                        })
                                    }
                                });
                        });
                        callback(bonuses.length, 'Update referral user bonuses', 1);


                    })
                }else{
                    callback(null, 'Users info not found', 0);
                }

            }else{
                callback(null, 'Somthing went wrong', 0);
            }
        });
    },

    wallet_amount_add: function (callback) {
        const selectRefferalUseQuery = "SELECT tru.user_id, tru.user_type, tru.referral_user, tu.user_type AS referrar_type, " +
            "tru.referral_amount, tru.referral_user_percentage, tru.referred_user_percentage, tru.referral_config " +
            " FROM tbl_referral_use AS tru " +
            "LEFT JOIN tbl_user AS tu " +
            "ON tru.referral_user = tu.id " +
            "WHERE tru.insertdate >= '2022-01-15 00:00:01' " +
            "AND tru.referral_code NOT IN('Tanvir', " +
            "'sohel', " +
            "'Munira', " +
            "'Saif', " +
            "'mamun', " +
            "'Kausar', " +
            "'LUCKY', " +
            "'jahid', " +
            "'Fahim', " +
            "'Liton', " +
            "'Mehidi', " +
            "'Arman')";
        con.query(selectRefferalUseQuery, (err, referral_use_data) => {
            referral_use_data.map(referral_use => {
                if(referral_use.user_type === 'Customer' && referral_use.referrar_type === 'Customer'){
                    const selectNoOfRideOfCustomer = "SELECT COUNT(id) AS no_of_ride FROM tbl_ride WHERE status IN('Completed', 'Confirmed') AND customer_id = " + referral_use.user_id;
                    con.query(selectNoOfRideOfCustomer, (err, noOfRideOfCustomer)=> {
                        if(noOfRideOfCustomer[0].no_of_ride >= 1){
                            const walletAmountOfUser = (referral_use.referral_amount * (referral_use.referred_user_percentage / 100));
                            const walletAmountOfReferrer = (referral_use.referral_amount * (referral_use.referral_user_percentage / 100));

                            const insertWalletUserParam = {
                                customer_id: referral_use.user_id,
                                campaign_id: 1,
                                amount: walletAmountOfUser,
                                description: 'Referral code campaign amount',
                                status: 'Referral',
                                type: 'Credited',
                                currentdate: dateFormat('yyyy-mm-dd'),
                                insertdate: dateFormat('yyyy-mm-dd HH:MM:ss')
                            }
                            const insertWalletUser = "INSERT INTO tbl_wallet SET ?";
                            con.query(insertWalletUser, insertWalletUserParam, (err, result)=>{});

                            const insertWalletReferrarParam = {
                                customer_id: referral_use.referral_user,
                                campaign_id: 1,
                                amount: walletAmountOfReferrer,
                                description: 'Referral code campaign amount',
                                status: 'Referral',
                                type: 'Credited',
                                currentdate: dateFormat('yyyy-mm-dd'),
                                insertdate: dateFormat('yyyy-mm-dd HH:MM:ss')
                            }
                            const insertWalletReferrar= "INSERT INTO tbl_wallet SET ?";
                            con.query(insertWalletReferrar, insertWalletReferrarParam, (err, result)=>{});
                        }
                    })

                }
                if(referral_use.user_type === 'Driver' && referral_use.referrar_type === 'Customer'){
                    const selectNoOfRideOfDriver = "SELECT COUNT(id) AS no_of_ride FROM tbl_ride WHERE status IN('Completed', 'Confirmed') AND driver_id = " + referral_use.user_id;
                    con.query(selectNoOfRideOfDriver, (err, noOfRideOfDriver)=> {
                        if(noOfRideOfDriver[0].no_of_ride >= 1){
                            const walletAmountOfUser = (referral_use.referral_amount * (referral_use.referred_user_percentage / 100));
                            const walletAmountOfReferrer = (referral_use.referral_amount * (referral_use.referral_user_percentage / 100));

                            const insertWalletUserParam = {
                                driver_id: referral_use.user_id,
                                campaign_id: 1,
                                amount: walletAmountOfUser,
                                description: 'Referral code campaign amount',
                                status: 'Referral',
                                type: 'Credited',
                                currentdate: dateFormat('yyyy-mm-dd'),
                                insertdate: dateFormat('yyyy-mm-dd HH:MM:ss')
                            }
                            const insertWalletUser = "INSERT INTO tbl_wallet SET ?";
                            con.query(insertWalletUser, insertWalletUserParam, (err, result)=>{});

                            const insertWalletReferrarParam = {
                                customer_id: referral_use.referral_user,
                                campaign_id: 1,
                                amount: walletAmountOfReferrer,
                                description: 'Referral code campaign amount',
                                status: 'Referral',
                                type: 'Credited',
                                currentdate: dateFormat('yyyy-mm-dd'),
                                insertdate: dateFormat('yyyy-mm-dd HH:MM:ss')
                            }
                            const insertWalletReferrar= "INSERT INTO tbl_wallet SET ?";
                            con.query(insertWalletReferrar, insertWalletReferrarParam, (err, result)=>{});
                        }
                    })

                }
                if(referral_use.user_type === 'Customer' && referral_use.referrar_type === 'Driver'){
                    const selectNoOfRideOfCustomer = "SELECT COUNT(id) AS no_of_ride FROM tbl_ride WHERE status IN('Completed', 'Confirmed') AND is_direct_booking = 'Yes' AND customer_id = " + referral_use.user_id + " AND driver_id= " + referral_use.referral_user;
                    con.query(selectNoOfRideOfCustomer, (err, noOfRideOfCustomer)=> {
                        const noOfRideDirectBooking = noOfRideOfCustomer.length > 0 ? noOfRideOfCustomer[0].no_of_ride : 0;
                        if(noOfRideDirectBooking >= 1){
                            const walletAmountOfReferrer = (referral_use.referral_amount * (referral_use.referral_user_percentage / 100));

                            const insertWalletReferrarParam = {
                                driver_id: referral_use.referral_user,
                                campaign_id: 1,
                                amount: walletAmountOfReferrer,
                                description: 'Referral code campaign amount',
                                status: 'Referral',
                                type: 'Credited',
                                currentdate: dateFormat('yyyy-mm-dd'),
                                insertdate: dateFormat('yyyy-mm-dd HH:MM:ss')
                            }
                            const insertWalletReferrar= "INSERT INTO tbl_wallet SET ?";
                            con.query(insertWalletReferrar, insertWalletReferrarParam, (err, result)=>{});
                        }
                    })

                }
                if(referral_use.user_type === 'Driver' && referral_use.referrar_type === 'Driver'){
                    const selectNoOfRideOfDriver = "SELECT COUNT(id) AS no_of_ride FROM tbl_ride WHERE status IN('Completed', 'Confirmed') AND driver_id = " + referral_use.user_id;
                    con.query(selectNoOfRideOfDriver, (err, noOfRideOfDriver)=> {
                        const referral_config = JSON.parse(referral_use.referral_config);
                        const noOfRideDriver = noOfRideOfDriver.length > 0 ? noOfRideOfDriver[0].no_of_ride : 0;
                        if(noOfRideDriver >= 1){
                            const walletAmountOfUser = (referral_config[0].amount * (referral_config[0].referred_user_percentage / 100));
                            const walletAmountOfReferrer = (referral_config[0].amount * (referral_config[0].referral_user_percentage / 100));

                            const insertWalletUserParam = {
                                driver_id: referral_use.user_id,
                                campaign_id: 1,
                                amount: walletAmountOfUser,
                                description: 'Referral code campaign amount',
                                status: 'Referral',
                                type: 'Credited',
                                currentdate: dateFormat('yyyy-mm-dd'),
                                insertdate: dateFormat('yyyy-mm-dd HH:MM:ss')
                            }
                            const insertWalletUser = "INSERT INTO tbl_wallet SET ?";
                            con.query(insertWalletUser, insertWalletUserParam, (err, result)=>{});

                            const insertWalletReferrarParam = {
                                driver_id: referral_use.referral_user,
                                campaign_id: 1,
                                amount: walletAmountOfReferrer,
                                description: 'Referral code campaign amount',
                                status: 'Referral',
                                type: 'Credited',
                                currentdate: dateFormat('yyyy-mm-dd'),
                                insertdate: dateFormat('yyyy-mm-dd HH:MM:ss')
                            }
                            const insertWalletReferrar= "INSERT INTO tbl_wallet SET ?";
                            con.query(insertWalletReferrar, insertWalletReferrarParam, (err, result)=>{});
                        }
                        else if(noOfRideDriver >= 4){
                            const walletAmountOfUser = (referral_config[1].amount * (referral_config[1].referred_user_percentage / 100));

                            const insertWalletUserParam = {
                                driver_id: referral_use.user_id,
                                campaign_id: 1,
                                amount: walletAmountOfUser,
                                description: 'Referral code campaign amount',
                                status: 'Referral',
                                type: 'Credited',
                                currentdate: dateFormat('yyyy-mm-dd'),
                                insertdate: dateFormat('yyyy-mm-dd HH:MM:ss')
                            }
                            const insertWalletUser = "INSERT INTO tbl_wallet SET ?";
                            con.query(insertWalletUser, insertWalletUserParam, (err, result)=>{});
                        }
                        else if(noOfRideDriver >= 6){
                            const walletAmountOfUser = (referral_config[2].amount * (referral_config[2].referred_user_percentage / 100));

                            const insertWalletUserParam = {
                                driver_id: referral_use.user_id,
                                campaign_id: 1,
                                amount: walletAmountOfUser,
                                description: 'Referral code campaign amount',
                                status: 'Referral',
                                type: 'Credited',
                                currentdate: dateFormat('yyyy-mm-dd'),
                                insertdate: dateFormat('yyyy-mm-dd HH:MM:ss')
                            }
                            const insertWalletUser = "INSERT INTO tbl_wallet SET ?";
                            con.query(insertWalletUser, insertWalletUserParam, (err, result)=>{});
                        }
                    })

                }
            });
            callback(referral_use_data.length, 'Wallet amount insert done', 1);
        });
    },

    update_campaign_wallet: function (callback) {
        const selectUserWallet = "SELECT customer_id, driver_id, amount from tbl_wallet where insertdate >= '2022-01-15 00:00:01'";
        con.query(selectUserWallet,(err, userWallets)=> {
            userWallets.map(userWallet => {
                const customerId = userWallet.customer_id;
                const driverId = userWallet.driver_id;
                const wallet = userWallet.amount;
                let selectWalletOfUser;
                if(customerId != undefined){
                    selectWalletOfUser = "SELECT sum(amount) AS amount FROM tbl_wallet WHERE insertdate >= '2022-01-15 00:00:01' AND customer_id = "+customerId
                }else if(driverId != undefined){
                    selectWalletOfUser = "SELECT sum(amount) AS amount FROM tbl_wallet WHERE insertdate >= '2022-01-15 00:00:01' AND driver_id = "+driverId
                }
                con.query(selectWalletOfUser, (err, walletOfCustomer)=>{
                    const userWallet = walletOfCustomer[0].amount;
                    if(customerId != undefined){
                        const updateWalletOfCustomer = "UPDATE tbl_user SET ? where id = "+ customerId;
                        const updateWalletOfCustomerParams = {
                            wallet: userWallet
                        }
                        con.query(updateWalletOfCustomer, updateWalletOfCustomerParams, (err, result) =>{});
                    }else if(driverId != undefined){
                        const updateWalletOfDriver = "UPDATE tbl_user SET ? where id = "+ driverId;
                        const updateWalletOfDriverParams = {
                            wallet: userWallet
                        }
                        con.query(updateWalletOfDriver, updateWalletOfDriverParams, (err, result) =>{});
                    }
                })
            })

            callback(userWallets.length, 'Wallet amount updated to user done', 1);
        })
    }

}
module.exports = ReferralBonus;