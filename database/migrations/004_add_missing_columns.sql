-- Migration: 004
-- Task: REC-DB-005
-- Purpose: Add the columns and ENUM values the API code uses on tables
-- that exist in digitalridemain.sql but are missing them.
--
-- Columns were found by matching every SQL statement and `SET ?`
-- parameter object in config/, modules/ and helper/ against the dump.
-- tbl_user.city_id is not repeated here: migration 002 adds it.
--
-- Run once, after 002 and 003. MySQL 8.0 has no ADD COLUMN IF NOT
-- EXISTS, so re-running this file fails with "Duplicate column".
-- ENUM changes only append values; existing values keep their order.

SET NAMES utf8mb4;

-- ---------------------------------------------------------------
-- tbl_fare_with_time
-- get_fare_with_time() filters on city_name, STATUS and intercity_fare
-- and reads surge and cancel_time. Without these columns every fare
-- estimate fails. Defaults keep the existing rows usable as Dhaka,
-- non-intercity fares.
-- intercity_fare values used in code: 'yes', 'no', 'parcel'.
-- ---------------------------------------------------------------
ALTER TABLE tbl_fare_with_time
    ADD COLUMN city_name varchar(64) NOT NULL DEFAULT 'Dhaka' AFTER vehicle_id,
    ADD COLUMN intercity_fare enum('yes','no','parcel') NOT NULL DEFAULT 'no' AFTER city_name,
    ADD COLUMN surge double(8,2) NOT NULL DEFAULT '0.00' AFTER splitting_ratio,
    ADD COLUMN cancel_time int NOT NULL DEFAULT '0' AFTER cancellation,
    ADD COLUMN status enum('Active','Inactive') NOT NULL DEFAULT 'Active' AFTER update_by,
    ADD KEY idx_fare_with_time_lookup (city_name, vehicle_id, intercity_fare);

-- ---------------------------------------------------------------
-- tbl_ride
-- Written by Customer add_ride, Driver complete_ride, group/parcel
-- rides and the IBBL payment callback.
-- ---------------------------------------------------------------
ALTER TABLE tbl_ride
    MODIFY COLUMN status enum('Pending','Accepted','Started','Arrived','Completed','Cancelled','Rejected','Not_accepted','Confirmed','Directcall_pending','Fake_Ride') NOT NULL,
    MODIFY COLUMN payment_type enum('Cash','Card','Wallet','MobileBanking') NOT NULL,
    ADD COLUMN parent_ride_id bigint NOT NULL DEFAULT '0' AFTER id,
    ADD COLUMN admin_id bigint NOT NULL DEFAULT '0' AFTER fleet_id,
    ADD COLUMN actual_pickup_address text AFTER pickup_longitude,
    ADD COLUMN actual_pickup_latitude varchar(16) NOT NULL DEFAULT '' AFTER actual_pickup_address,
    ADD COLUMN actual_pickup_longitude varchar(16) NOT NULL DEFAULT '' AFTER actual_pickup_latitude,
    ADD COLUMN actual_dropoff_address text AFTER dropoff_longitude,
    ADD COLUMN actual_dropoff_latitude varchar(16) NOT NULL DEFAULT '' AFTER actual_dropoff_address,
    ADD COLUMN actual_dropoff_longitude varchar(16) NOT NULL DEFAULT '' AFTER actual_dropoff_latitude,
    ADD COLUMN h3_resolution_8 varchar(32) NOT NULL DEFAULT '' AFTER actual_dropoff_longitude,
    ADD COLUMN is_intercity enum('yes','no','parcel') NOT NULL DEFAULT 'no' AFTER h3_resolution_8,
    ADD COLUMN is_direct_booking varchar(8) NOT NULL DEFAULT 'No' AFTER is_intercity,
    ADD COLUMN minimum_fare double(10,2) NOT NULL DEFAULT '0.00' AFTER rate_per_min,
    ADD COLUMN cancel_time int NOT NULL DEFAULT '0' AFTER cancellation,
    ADD COLUMN surge double(8,2) NOT NULL DEFAULT '0.00' AFTER cancel_time,
    ADD COLUMN price_ratio double(8,2) NOT NULL DEFAULT '0.00' AFTER surge,
    ADD COLUMN doctor_fee double(10,2) NOT NULL DEFAULT '0.00' AFTER price_ratio,
    ADD COLUMN schedule_payment_amount double(10,2) NOT NULL DEFAULT '0.00' AFTER total_amount,
    ADD COLUMN driver_percent double(5,2) NOT NULL DEFAULT '0.00' AFTER owner_earning,
    ADD COLUMN owner_percent double(5,2) NOT NULL DEFAULT '0.00' AFTER driver_percent,
    ADD COLUMN max_promocode_amount double(10,2) NOT NULL DEFAULT '0.00' AFTER promocode_amount,
    ADD COLUMN gateway varchar(32) NOT NULL DEFAULT '' AFTER transaction_id,
    ADD COLUMN transaction_status varchar(64) NOT NULL DEFAULT '' AFTER gateway,
    ADD COLUMN IBBL_token text AFTER transaction_status,
    ADD COLUMN parcel_reciver_name varchar(64) NOT NULL DEFAULT '' AFTER path,
    ADD COLUMN parcel_reciver_country_code varchar(8) NOT NULL DEFAULT '' AFTER parcel_reciver_name,
    ADD COLUMN parcel_reciver_phone varchar(16) NOT NULL DEFAULT '' AFTER parcel_reciver_country_code,
    ADD COLUMN parcel_type varchar(64) NOT NULL DEFAULT '' AFTER parcel_reciver_phone,
    ADD COLUMN parcel_pay_by varchar(32) NOT NULL DEFAULT '' AFTER parcel_type,
    ADD COLUMN parcel_weight varchar(32) NOT NULL DEFAULT '' AFTER parcel_pay_by,
    ADD KEY idx_ride_parent (parent_ride_id);

-- ---------------------------------------------------------------
-- tbl_user
-- Driver location updates set currently_online / h3_resolution_8 /
-- last_update_location; nearby-driver search filters on
-- currently_online = 1, is_parcel = 'yes' and parcel = 'On'.
-- ---------------------------------------------------------------
ALTER TABLE tbl_user
    ADD COLUMN currently_online tinyint(1) NOT NULL DEFAULT '0' AFTER is_free,
    ADD COLUMN is_parcel enum('yes','no') NOT NULL DEFAULT 'no' AFTER currently_online,
    ADD COLUMN parcel enum('On','Off') NOT NULL DEFAULT 'Off' AFTER is_parcel,
    ADD COLUMN h3_resolution_8 varchar(32) NOT NULL DEFAULT '' AFTER longitude,
    ADD COLUMN last_update_location datetime DEFAULT NULL AFTER h3_resolution_8,
    ADD KEY idx_user_h3 (h3_resolution_8);

-- ---------------------------------------------------------------
-- Driver profile and documents
-- ---------------------------------------------------------------
ALTER TABLE tbl_driver_details
    ADD COLUMN enable_intercity enum('yes','no') NOT NULL DEFAULT 'no' AFTER route_permit_number,
    ADD COLUMN apply_parcel tinyint(1) NOT NULL DEFAULT '0' AFTER enable_intercity,
    ADD COLUMN parcel_ref_name varchar(64) NOT NULL DEFAULT '' AFTER apply_parcel,
    ADD COLUMN parcel_ref_relation varchar(64) NOT NULL DEFAULT '' AFTER parcel_ref_name,
    ADD COLUMN parcel_ref_contact_number varchar(16) NOT NULL DEFAULT '' AFTER parcel_ref_relation,
    ADD COLUMN parcel_ref_nid_number varchar(32) NOT NULL DEFAULT '' AFTER parcel_ref_contact_number,
    ADD COLUMN parcel_ref_address text AFTER parcel_ref_nid_number;

-- driver_model.js compares these to '' and checks vehicle_front_pic
-- IS NOT NULL for intercity eligibility, so they stay NULL until set.
ALTER TABLE tbl_driver_document
    ADD COLUMN national_id_card_back varchar(64) NOT NULL DEFAULT '' AFTER national_id_card,
    ADD COLUMN reference_nid_pic varchar(64) NOT NULL DEFAULT '' AFTER other_document,
    ADD COLUMN residence_electric_bill_pic varchar(64) NOT NULL DEFAULT '' AFTER reference_nid_pic,
    ADD COLUMN vehicle_front_pic varchar(64) DEFAULT NULL AFTER residence_electric_bill_pic,
    ADD COLUMN vehicle_back_pic varchar(64) DEFAULT NULL AFTER vehicle_front_pic,
    ADD COLUMN inside_pic varchar(64) DEFAULT NULL AFTER vehicle_back_pic,
    ADD COLUMN other_intercity_evidence varchar(64) DEFAULT NULL AFTER inside_pic;

-- Mobile wallet payout accounts (bKash disbursement reads bkash_account)
ALTER TABLE tbl_bankinfo
    ADD COLUMN bkash_account varchar(32) NOT NULL DEFAULT '' AFTER routing_number,
    ADD COLUMN nagad_account varchar(32) NOT NULL DEFAULT '' AFTER bkash_account,
    ADD COLUMN rocket_account varchar(32) NOT NULL DEFAULT '' AFTER nagad_account;

-- driver_model.js update_location stores the driver's track here
ALTER TABLE tbl_ride_location
    ADD COLUMN driver_id bigint NOT NULL DEFAULT '0' AFTER ride_id,
    ADD COLUMN altitude varchar(16) NOT NULL DEFAULT '' AFTER longitude,
    ADD KEY idx_ride_location_driver (driver_id, insertdate);

-- ---------------------------------------------------------------
-- Payments and settlement
-- ---------------------------------------------------------------

-- Bkash_b2c/model.js driverTransaction() and the driver settlement
-- history list.
ALTER TABLE tbl_settlement_history
    ADD COLUMN gateway varchar(32) NOT NULL DEFAULT '' AFTER user_type,
    ADD COLUMN pay_type varchar(32) NOT NULL DEFAULT '' AFTER gateway,
    ADD COLUMN promotion_disburse varchar(32) NOT NULL DEFAULT '' AFTER pay_type,
    ADD COLUMN trxID varchar(64) NOT NULL DEFAULT '' AFTER promotion_disburse,
    ADD COLUMN paymentID varchar(64) NOT NULL DEFAULT '' AFTER trxID,
    ADD COLUMN merchantInvoiceNumber varchar(64) NOT NULL DEFAULT '' AFTER paymentID,
    ADD COLUMN currency varchar(8) NOT NULL DEFAULT '' AFTER merchantInvoiceNumber,
    ADD COLUMN transactionStatus varchar(32) NOT NULL DEFAULT '' AFTER currency,
    ADD COLUMN admin_id bigint NOT NULL DEFAULT '0' AFTER transactionStatus;

-- Campaign bonus points are summed WHERE campaign_id = 1
ALTER TABLE tbl_wallet
    ADD COLUMN campaign_id int NOT NULL DEFAULT '0' AFTER bus_booking_id;

-- ---------------------------------------------------------------
-- Referral bonus tracking (config/common.js, Referrel_bonus/service.js)
-- ---------------------------------------------------------------
ALTER TABLE tbl_referral_use
    ADD COLUMN user_type enum('Customer','Driver') DEFAULT NULL AFTER referral_user,
    ADD COLUMN no_of_ride int NOT NULL DEFAULT '0' AFTER referral_amount,
    ADD COLUMN ride_amount double(10,2) NOT NULL DEFAULT '0.00' AFTER no_of_ride,
    ADD COLUMN current_no_of_ride int NOT NULL DEFAULT '0' AFTER ride_amount,
    ADD COLUMN current_ride_amount double(10,2) NOT NULL DEFAULT '0.00' AFTER current_no_of_ride,
    ADD COLUMN referral_user_percentage double(5,2) NOT NULL DEFAULT '0.00' AFTER current_ride_amount,
    ADD COLUMN referred_user_percentage double(5,2) NOT NULL DEFAULT '0.00' AFTER referral_user_percentage,
    ADD COLUMN referral_config text AFTER referred_user_percentage;

-- ---------------------------------------------------------------
-- Ratings, SOS and contact
-- ---------------------------------------------------------------

-- Bus_coach/bus_coach_model.js rates a bus company per booking
ALTER TABLE tbl_rate_review
    ADD COLUMN bus_company_id bigint NOT NULL DEFAULT '0' AFTER driver_id,
    ADD COLUMN booking_id bigint NOT NULL DEFAULT '0' AFTER bus_company_id;

ALTER TABLE tbl_sos_request
    ADD COLUMN user_latitude varchar(16) NOT NULL DEFAULT '' AFTER ride_id,
    ADD COLUMN user_longitude varchar(16) NOT NULL DEFAULT '' AFTER user_latitude,
    ADD COLUMN request_by varchar(16) NOT NULL DEFAULT '' AFTER user_longitude;

ALTER TABLE tbl_contactus
    ADD COLUMN name varchar(64) NOT NULL DEFAULT '' AFTER user_id;
