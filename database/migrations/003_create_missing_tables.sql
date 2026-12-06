-- Migration: 003
-- Task: REC-DB-004
-- Purpose: Create the 35 tables the API code uses that are absent
-- from the digitalridemain.sql recovery dump.
--
-- Every column below is taken from what the code reads or writes
-- (SQL text, `SET ?` parameter objects and result-row access in
-- config/, modules/ and helper/). Columns marked "inferred" are not
-- referenced by name in this repository (the table is only read with
-- SELECT * or is written by the admin panel); they are kept so the
-- table is usable and should be verified against production.
--
-- All non-key columns are NULL-able or have defaults because the code
-- frequently omits fields on INSERT.
--
-- Safe to re-run: every statement uses CREATE TABLE IF NOT EXISTS.
-- Run against a database restored from digitalridemain.sql.

SET NAMES utf8mb4;

-- ---------------------------------------------------------------
-- App configuration
-- ---------------------------------------------------------------

-- config/common.js api_version(): SELECT customer_play_store|driver_play_store
CREATE TABLE IF NOT EXISTS `tbl_api_version` (
  `id` int NOT NULL AUTO_INCREMENT,
  `customer_play_store` varchar(20) DEFAULT '1.0.0',
  `driver_play_store` varchar(20) DEFAULT '1.0.0',
  `ios_customer` varchar(20) DEFAULT '1.0.0',   -- inferred
  `ios_driver` varchar(20) DEFAULT '1.0.0',     -- inferred
  `updated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Caching_service/service.js: FIND_IN_SET('<device>', user_type), type, status
CREATE TABLE IF NOT EXISTS `tbl_app_notifications` (
  `id` int NOT NULL AUTO_INCREMENT,
  `title` varchar(255) DEFAULT NULL,
  `content` text,
  `image_url` varchar(255) DEFAULT NULL,
  `user_type` varchar(100) DEFAULT 'android_customer,android_driver,ios_customer,ios_driver',
  `type` enum('notification','advert') DEFAULT 'notification',
  `status` enum('active','inactive') DEFAULT 'active',
  `insert_date` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Caching_service/service.js, Customer/customer_model.js: home page banners
CREATE TABLE IF NOT EXISTS `tbl_promotions` (
  `id` int NOT NULL AUTO_INCREMENT,
  `image_path` varchar(255) DEFAULT NULL,
  `version` int DEFAULT '1',
  `is_active` enum('yes','no') DEFAULT 'yes',
  `insertdate` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- config/common.js get_static_otp(): test/demo phone numbers
CREATE TABLE IF NOT EXISTS `tbl_static_otp` (
  `id` int NOT NULL AUTO_INCREMENT,
  `country_code` varchar(8) DEFAULT '+880',
  `phone` varchar(16) NOT NULL,
  `user_type` varchar(16) DEFAULT NULL,
  `otp` varchar(8) DEFAULT NULL,                -- inferred
  `insertdate` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_static_otp_phone` (`country_code`,`phone`,`user_type`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Customer/customer_model.js fake-ride audit trail
CREATE TABLE IF NOT EXISTS `tbl_system_logs` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `module` varchar(64) DEFAULT NULL,
  `action` varchar(64) DEFAULT NULL,
  `operation_id` bigint DEFAULT NULL,
  `data` longtext,
  `insert_by` bigint DEFAULT NULL,
  `insert_by_email` varchar(128) DEFAULT NULL,
  `insert_date` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------
-- Cities, zones and fares
-- ---------------------------------------------------------------

-- config/common.js: SELECT id, name | name_bn FROM tbl_city WHERE status='Active'
CREATE TABLE IF NOT EXISTS `tbl_city` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `name_bn` varchar(150) DEFAULT NULL,
  `status` enum('Active','Inactive') DEFAULT 'Active',
  `insertdate` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Customer/customer_model.js get_fare_with_city(): fallback when
-- tbl_fare_with_time has no row. Row is used like a fare row
-- (base_fare, rate_per_km, rate_per_min, minimum_fare, surge, ...).
CREATE TABLE IF NOT EXISTS `tbl_city_wise_fare` (
  `id` int NOT NULL AUTO_INCREMENT,
  `city_name` varchar(64) NOT NULL DEFAULT 'Dhaka',
  `vehicle_id` bigint NOT NULL,
  `base_fare` double(8,2) DEFAULT '0.00',
  `rate_per_km` double(8,2) DEFAULT '0.00',
  `rate_per_min` double(8,2) DEFAULT '0.00',
  `minimum_fare` double(8,2) DEFAULT '0.00',
  `cancellation` double(8,2) DEFAULT '0.00',
  `cancel_time` int DEFAULT '0',
  `surge` double(8,2) DEFAULT '0.00',
  `status` enum('Active','Inactive') DEFAULT 'Active',
  `insertdate` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_city_wise_fare_lookup` (`city_name`,`vehicle_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Customer/vehicle_fare_estimations.js, customer_model.js:
-- tcwv.city_name / tcwv.city_name_bn / tcwv.intercity='yes'
CREATE TABLE IF NOT EXISTS `tbl_city_wise_vehicle` (
  `id` int NOT NULL AUTO_INCREMENT,
  `city_name` varchar(64) DEFAULT NULL,
  `city_name_bn` varchar(128) DEFAULT NULL,
  `vehicle_id` bigint NOT NULL,
  `intercity` enum('yes','no') DEFAULT 'no',
  `status` enum('Active','Inactive') DEFAULT 'Active',  -- inferred
  `insertdate` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_city_wise_vehicle_vehicle` (`vehicle_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Caching_service/service.js, customer_model.js: FIND_IN_SET(h3, h3_resolution_8)
CREATE TABLE IF NOT EXISTS `tbl_zones_sub` (
  `id` int NOT NULL AUTO_INCREMENT,
  `zone_id` int DEFAULT NULL,                   -- inferred
  `name` varchar(150) DEFAULT NULL,
  `boundary` longtext,
  `h3_resolution_8` longtext,
  `status` enum('Active','Inactive') DEFAULT 'Active',  -- inferred
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- price_ratio is a percentage (driver_model.js filters price_ratio >= 10.00)
CREATE TABLE IF NOT EXISTS `tbl_price_zone_basis` (
  `id` int NOT NULL AUTO_INCREMENT,
  `zone_id` int DEFAULT NULL,
  `sub_zone_id` int NOT NULL,
  `price_ratio` double(8,2) DEFAULT '0.00',
  PRIMARY KEY (`id`),
  KEY `idx_price_zone_basis_sub_zone` (`sub_zone_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- parent_id = parent vehicle category; selected by time window and status
CREATE TABLE IF NOT EXISTS `tbl_driver_commission` (
  `id` int NOT NULL AUTO_INCREMENT,
  `parent_id` bigint DEFAULT '0',
  `start_time` time DEFAULT '00:00:00',
  `end_time` time DEFAULT '23:59:59',
  `driver_percent` double(5,2) DEFAULT '80.00',
  `owner_percent` double(5,2) DEFAULT '20.00',
  `version` int DEFAULT '1',
  `status` enum('enable','disable') DEFAULT 'enable',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- config/common.js: vehicle manufacturer / model dropdowns
CREATE TABLE IF NOT EXISTS `tbl_vehicle_manufacture` (
  `id` int NOT NULL AUTO_INCREMENT,
  `vehicle_category_id` bigint DEFAULT NULL,
  `name` varchar(100) NOT NULL,
  `status` enum('Active','Inactive') DEFAULT 'Active',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `tbl_vehicle_model` (
  `id` int NOT NULL AUTO_INCREMENT,
  `manufacture_id` int NOT NULL,
  `name` varchar(100) NOT NULL,
  `status` enum('Active','Inactive') DEFAULT 'Active',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------
-- Customer / driver interaction
-- ---------------------------------------------------------------

-- customer_model.js / driver_model.js send_message
CREATE TABLE IF NOT EXISTS `tbl_chat` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `ride_id` bigint NOT NULL,
  `sender_id` bigint DEFAULT NULL,
  `sender_type` varchar(32) DEFAULT NULL,
  `receiver_id` bigint DEFAULT NULL,
  `receiver_type` varchar(32) DEFAULT NULL,
  `message` text,
  `imgUrl` varchar(255) DEFAULT NULL,
  `insertdate` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_chat_ride` (`ride_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- customer_model.js add_complain
CREATE TABLE IF NOT EXISTS `tbl_complain` (
  `id` int NOT NULL AUTO_INCREMENT,
  `customer_id` bigint DEFAULT NULL,
  `driver_id` bigint DEFAULT NULL,
  `ride_id` bigint DEFAULT NULL,
  `category_id` int DEFAULT NULL,
  `description` text,
  `document` varchar(255) DEFAULT NULL,
  `status` varchar(32) DEFAULT 'Pending',       -- inferred
  `insertdate` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- customer_model.js: WHERE isActive='Active' AND is_driver|is_customer='yes'
CREATE TABLE IF NOT EXISTS `tbl_complain_category` (
  `id` int NOT NULL AUTO_INCREMENT,
  `category_name` varchar(150) DEFAULT NULL,
  `category_name_bn` varchar(200) DEFAULT NULL,
  `is_customer` enum('yes','no') DEFAULT 'yes',
  `is_driver` enum('yes','no') DEFAULT 'yes',
  `isActive` enum('Active','Inactive') DEFAULT 'Active',
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- customer_model.js add_feedback
CREATE TABLE IF NOT EXISTS `tbl_feedback` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` bigint DEFAULT NULL,
  `name` varchar(64) DEFAULT NULL,
  `country_code` varchar(8) DEFAULT NULL,
  `phone` varchar(16) DEFAULT NULL,
  `email` varchar(128) DEFAULT NULL,
  `message` text,
  `insertdate` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------
-- Driver operations, settlement and payouts
-- ---------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `tbl_driver_prefered_location` (
  `id` int NOT NULL AUTO_INCREMENT,
  `driver_id` bigint NOT NULL,
  `address` text,
  `latitude` varchar(16) DEFAULT NULL,
  `longitude` varchar(16) DEFAULT NULL,
  `application_date` date DEFAULT NULL,
  `insert_time` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_driver_prefered_location` (`driver_id`,`application_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- driver_model.js service on/off; Campaign/model.js login reports
CREATE TABLE IF NOT EXISTS `tbl_driver_service_login` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `driver_id` bigint NOT NULL,
  `login_time` datetime DEFAULT NULL,
  `logout_time` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_driver_service_login_driver` (`driver_id`,`login_time`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- One row per driver; the code inserts only when no row exists.
CREATE TABLE IF NOT EXISTS `tbl_driver_settlement_amount` (
  `id` int NOT NULL AUTO_INCREMENT,
  `driver_id` bigint NOT NULL,
  `current_adjust_amount` double(10,2) DEFAULT '0.00',
  `last_adjust_amount` double(10,2) DEFAULT '0.00',
  `last_settlement_amount` double(10,2) DEFAULT '0.00',
  `last_ride_adjust_date_time` datetime DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_driver_settlement_driver` (`driver_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Bkash_b2c/model.js allDriverTransaction(): SELECT * WHERE driver_id.
-- Only driver_id is referenced; the remaining columns are inferred.
CREATE TABLE IF NOT EXISTS `tbl_driver_transaction` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `driver_id` bigint NOT NULL,
  `ride_id` bigint DEFAULT NULL,
  `amount` double(10,2) DEFAULT '0.00',
  `transaction_type` varchar(50) DEFAULT NULL,
  `payment_method` varchar(50) DEFAULT NULL,
  `reference_no` varchar(100) DEFAULT NULL,
  `insertdate` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_driver_transaction_driver` (`driver_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- config/common.js add_withdraw_request
CREATE TABLE IF NOT EXISTS `tbl_withdraw_request` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` bigint NOT NULL,
  `amount` double(10,2) NOT NULL DEFAULT '0.00',
  `payment_type` varchar(32) DEFAULT NULL,
  `payment_account` varchar(64) DEFAULT NULL,
  `status` enum('Pending','Approved','Rejected') DEFAULT 'Pending',  -- inferred
  `insertdate` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------
-- Campaigns, targets and referral bonuses
-- ---------------------------------------------------------------

CREATE TABLE IF NOT EXISTS `tbl_campaign_daily_driver_data` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `campaign_id` int DEFAULT NULL,
  `driver_id` bigint NOT NULL,
  `calc_date` date NOT NULL,
  `login_logout_data` text,
  `confirmed_ride` int DEFAULT '0',
  `cancelled_ride` int DEFAULT '0',
  `number_of_request` int DEFAULT '0',
  `autoreject_ride` int DEFAULT '0',
  `reject_ride` int DEFAULT '0',
  `number_of_occurence` int DEFAULT '0',
  `tentetive_minutes` int DEFAULT '0',
  PRIMARY KEY (`id`),
  KEY `idx_campaign_daily_driver_date` (`driver_id`,`calc_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `tbl_campaign_total_driver_data` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `campaign_id` int DEFAULT NULL,
  `driver_id` bigint NOT NULL,
  `driver_name` varchar(64) DEFAULT NULL,
  `vehicle_type` varchar(64) DEFAULT NULL,
  `total_login_logout_data` longtext,
  `total_confirmed_ride` int DEFAULT '0',
  `total_cancelled_ride` int DEFAULT '0',
  `total_auto_rejected_ride` int DEFAULT '0',
  `total_rejected_ride` int DEFAULT '0',
  `total_tentetive_hour` varchar(32) DEFAULT NULL,
  `insertdate` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- customer_model.js reads start_date, end_date by driver_id. The target
-- figures are inferred from the achievement table and the
-- rideTargetBonusByUserId procedure outputs.
CREATE TABLE IF NOT EXISTS `tbl_ride_target` (
  `id` int NOT NULL AUTO_INCREMENT,
  `driver_id` bigint NOT NULL,
  `no_of_ride` int DEFAULT '0',                 -- inferred
  `ride_amount` double(10,2) DEFAULT '0.00',    -- inferred
  `promotion_value` double(10,2) DEFAULT '0.00',-- inferred
  `start_date` datetime DEFAULT NULL,
  `end_date` datetime DEFAULT NULL,
  `status` varchar(16) DEFAULT 'Active',        -- inferred
  `insertdate` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_ride_target_driver` (`driver_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `tbl_ride_target_achivement` (
  `id` int NOT NULL AUTO_INCREMENT,
  `target_id` int DEFAULT NULL,
  `driver_id` bigint NOT NULL,
  `no_of_ride` int DEFAULT '0',
  `ride_amount` double(10,2) DEFAULT '0.00',
  `promotion_value` double(10,2) DEFAULT '0.00',
  `achive_no_of_ride` int DEFAULT '0',
  `achive_ride_amount` double(10,2) DEFAULT '0.00',
  `status` varchar(16) DEFAULT 'Active',
  `insertdate` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_ride_target_achivement` (`driver_id`,`target_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- config/common.js and Referrel_bonus/service.js. user_type/referrer_type
-- are compared as 'Customer'/'Driver' (case-insensitive collation).
-- referral_config holds a JSON array of bonus rules.
CREATE TABLE IF NOT EXISTS `tbl_referral_bonus` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_type` varchar(16) DEFAULT NULL,
  `referrer_type` varchar(16) DEFAULT NULL,
  `vehicle_id` bigint DEFAULT NULL,
  `amount` double(8,2) DEFAULT '0.00',
  `max_no_of_referral` int DEFAULT '0',
  `no_of_ride` int DEFAULT '0',
  `ride_amount` double(10,2) DEFAULT '0.00',
  `referral_user_percentage` double(5,2) DEFAULT '0.00',
  `referred_user_percentage` double(5,2) DEFAULT '0.00',
  `referral_config` text,
  `status` enum('Active','Inactive') DEFAULT 'Active',
  `insertdate` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ---------------------------------------------------------------
-- Corporate parcel
-- ---------------------------------------------------------------

-- Parcel/service.js. is_approved defaults to 'no': orders are only
-- accepted once an admin approves the business.
CREATE TABLE IF NOT EXISTS `tbl_parcel_business_info` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` bigint NOT NULL,
  `business_name` varchar(200) DEFAULT NULL,
  `business_address` text,
  `b_latitude` varchar(16) DEFAULT NULL,
  `b_longitude` varchar(16) DEFAULT NULL,
  `b_phone_country_code` varchar(8) DEFAULT NULL,
  `b_phone` varchar(16) DEFAULT NULL,
  `b_type` varchar(50) DEFAULT NULL,
  `email` varchar(128) DEFAULT NULL,
  `fix_price` double(10,2) DEFAULT '0.00',
  `status` enum('Active','Inactive') DEFAULT 'Active',
  `is_approved` enum('yes','no') DEFAULT 'no',
  `insert_date` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_parcel_business_info_user` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- add_parcel_business_outlet() AND add_parcel_business_order() both
-- insert into this table, so it carries outlet and order columns.
CREATE TABLE IF NOT EXISTS `tbl_parcel_business_outlet` (
  `id` int NOT NULL AUTO_INCREMENT,
  `business_id` int DEFAULT NULL,
  `outlet_id` int DEFAULT NULL,
  `outlet_name` varchar(200) DEFAULT NULL,
  `outlet_address` text,
  `o_latitude` varchar(16) DEFAULT NULL,
  `o_longitude` varchar(16) DEFAULT NULL,
  `customer_name` varchar(64) DEFAULT NULL,
  `customer_country_code` varchar(8) DEFAULT NULL,
  `customer_phone` varchar(16) DEFAULT NULL,
  `pickup_address` text,
  `pickup_latitude` varchar(16) DEFAULT NULL,
  `pickup_longitude` varchar(16) DEFAULT NULL,
  `delivery_address` text,
  `delivery_latitude` varchar(16) DEFAULT NULL,
  `delivery_longitude` varchar(16) DEFAULT NULL,
  `amount` double(10,2) DEFAULT '0.00',
  `total_amount` double(10,2) DEFAULT '0.00',
  `base_fare` double(10,2) DEFAULT '0.00',
  `rate_per_min` double(10,2) DEFAULT '0.00',
  `price_ratio` double(8,2) DEFAULT '0.00',
  `discount_amount` double(10,2) DEFAULT '0.00',
  `fixed_amount` double(10,2) DEFAULT '0.00',
  `insert_date` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_parcel_business_outlet_business` (`business_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `tbl_parcel_business_discount` (
  `id` int NOT NULL AUTO_INCREMENT,
  `business_info_id` int NOT NULL,
  `discount_amount` double(10,2) DEFAULT '0.00',
  `max_discount_amount` double(10,2) DEFAULT '0.00',
  `discount_type` varchar(16) DEFAULT NULL,
  `start_date` datetime DEFAULT NULL,
  `end_date` datetime DEFAULT NULL,
  `is_active` varchar(8) DEFAULT 'yes',
  PRIMARY KEY (`id`),
  KEY `idx_parcel_business_discount_business` (`business_info_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `tbl_parcel_business_bulk_upload` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` bigint DEFAULT NULL,
  `business_id` int DEFAULT NULL,
  `file_path` varchar(255) DEFAULT NULL,
  `fix_price` double(10,2) DEFAULT '0.00',
  `insert_date` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- One row per corporate parcel. parcel_id is the public 14-char nanoid.
CREATE TABLE IF NOT EXISTS `tbl_parcel_delivery` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `parcel_id` varchar(32) DEFAULT NULL,
  `customer_order_no` varchar(100) DEFAULT NULL,
  `customer_id` bigint DEFAULT NULL,
  `business_id` int DEFAULT NULL,
  `assign_driver_id` bigint DEFAULT NULL,
  `pickup_address` text,
  `pickup_latitude` varchar(16) DEFAULT NULL,
  `pickup_longitude` varchar(16) DEFAULT NULL,
  `pickup_h3_resolution_8` varchar(32) DEFAULT NULL,
  `dropoff_address` text,
  `dropoff_latitude` varchar(16) DEFAULT NULL,
  `dropoff_longitude` varchar(16) DEFAULT NULL,
  `dropoff_h3_resolution_8` varchar(32) DEFAULT NULL,
  `customer_name` varchar(64) DEFAULT NULL,
  `customer_country_code` varchar(8) DEFAULT '+880',
  `customer_phone` varchar(16) DEFAULT NULL,
  `parcel_type` varchar(64) DEFAULT NULL,
  `parcel_pay_by` varchar(32) DEFAULT NULL,
  `parcel_weight` varchar(32) DEFAULT NULL,
  `item_price` double(10,2) DEFAULT '0.00',
  `cash_collection` double(10,2) DEFAULT '0.00',
  `delivery_charge` double(10,2) DEFAULT '0.00',
  `discount_amount` double(10,2) DEFAULT '0.00',
  `fixed_amount` double(10,2) DEFAULT '0.00',
  `is_item_price_paid` varchar(8) DEFAULT 'no',
  `final_detination` varchar(8) DEFAULT 'yes',
  `otp_code` varchar(10) DEFAULT NULL,
  `otp_send_at` datetime DEFAULT NULL,
  `status` varchar(32) DEFAULT 'pending',
  `insert_date` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_parcel_delivery_parcel_id` (`parcel_id`),
  KEY `idx_parcel_delivery_customer` (`customer_id`),
  KEY `idx_parcel_delivery_driver` (`assign_driver_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Hub-to-hub legs of a parcel; parcel_id = tbl_parcel_delivery.id
CREATE TABLE IF NOT EXISTS `tbl_parcel_n_route` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `parcel_id` bigint NOT NULL,
  `pickup_address` text,
  `pickup_latitude` varchar(16) DEFAULT NULL,
  `pickup_longitude` varchar(16) DEFAULT NULL,
  `dropoff_address` text,
  `dropoff_latitude` varchar(16) DEFAULT NULL,
  `dropoff_longitude` varchar(16) DEFAULT NULL,
  `status` varchar(32) DEFAULT 'pending',
  `insert_date` datetime DEFAULT CURRENT_TIMESTAMP,  -- inferred
  PRIMARY KEY (`id`),
  KEY `idx_parcel_n_route_parcel` (`parcel_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- parcel_id = tbl_parcel_delivery.id
CREATE TABLE IF NOT EXISTS `tbl_parcel_tracker` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `parcel_id` bigint NOT NULL,
  `event_name` varchar(150) DEFAULT NULL,
  `event_note` text,
  `event_time` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_parcel_tracker_parcel` (`parcel_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- One row per driver per operation_date
CREATE TABLE IF NOT EXISTS `tbl_parcel_driver_disburse` (
  `id` int NOT NULL AUTO_INCREMENT,
  `driver_id` bigint NOT NULL,
  `total_item_delivered` int DEFAULT '0',
  `total_amount_receivable` double(10,2) DEFAULT '0.00',
  `operation_date` date DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `idx_parcel_driver_disburse` (`driver_id`,`operation_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
