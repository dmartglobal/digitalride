
/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;
DROP TABLE IF EXISTS `ci_sessions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `ci_sessions` (
  `id` varchar(40) NOT NULL,
  `ip_address` varchar(45) NOT NULL,
  `timestamp` int unsigned NOT NULL DEFAULT '0',
  `data` blob NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=latin1;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `idtbl_vehicle_assign_to`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `idtbl_vehicle_assign_to` (
  `id` int NOT NULL AUTO_INCREMENT,
  `fleet_id` int NOT NULL,
  `driver_id` int NOT NULL,
  `vehicle_id` int NOT NULL,
  `start_time` datetime NOT NULL,
  `end_time` datetime NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `table_fleet_issue`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `table_fleet_issue` (
  `id` int NOT NULL AUTO_INCREMENT,
  `fleet_id` int NOT NULL,
  `vehicle_id` int NOT NULL,
  `issue_reason` text NOT NULL,
  `issue_date` datetime NOT NULL,
  `issue_status` int NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_admin`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_admin` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `name` varchar(64) CHARACTER SET utf8mb3 COLLATE utf8mb3_general_ci NOT NULL,
  `email` varchar(128) CHARACTER SET utf8mb3 COLLATE utf8mb3_general_ci NOT NULL,
  `password` text NOT NULL,
  `country_code` varchar(8) NOT NULL,
  `phone` varchar(16) CHARACTER SET utf8mb3 COLLATE utf8mb3_general_ci NOT NULL,
  `profile_image` text NOT NULL,
  `last_login` datetime NOT NULL,
  `login` enum('Online','Offline') NOT NULL,
  `status` enum('Active','Inactive') NOT NULL COMMENT '''active'',''inactive''',
  `insertdate` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=latin1;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_bankinfo`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_bankinfo` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `driver_id` bigint NOT NULL,
  `bank_name` varchar(256) NOT NULL,
  `account_holder_name` varchar(256) NOT NULL,
  `account_number` varchar(64) NOT NULL,
  `routing_number` varchar(32) NOT NULL,
  `status` enum('Active','Inactive') NOT NULL,
  `updatetime` datetime NOT NULL DEFAULT '0000-00-00 00:00:00' ON UPDATE CURRENT_TIMESTAMP,
  `insertdate` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_bus_booking`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_bus_booking` (
  `id` int NOT NULL AUTO_INCREMENT,
  `bus_company_id` int NOT NULL,
  `bus_id` int NOT NULL,
  `route_id` int NOT NULL,
  `user_id` int NOT NULL,
  `driver_id` int NOT NULL,
  `bus_details` blob NOT NULL,
  `date_time` date NOT NULL,
  `start_time` time NOT NULL,
  `end_time` time NOT NULL,
  `bus_seats` varchar(64) NOT NULL,
  `seat_choice` text NOT NULL,
  `per_seat_amount` double(8,2) NOT NULL,
  `sub_total` double(8,2) NOT NULL,
  `amount` double(8,2) NOT NULL,
  `base_fare` double(8,2) NOT NULL,
  `service_charge` double(8,2) NOT NULL,
  `processing_charge` double(8,2) NOT NULL,
  `splitting_ratio` varchar(16) NOT NULL,
  `bus_company_earning` double(8,2) NOT NULL,
  `bus_company_owner_earning` double(8,2) NOT NULL,
  `bus_company_driver_earning` double(8,2) NOT NULL,
  `owner_earning` double(8,2) NOT NULL,
  `promocode` blob NOT NULL,
  `promocode_id` int NOT NULL,
  `promocode_name` varchar(64) NOT NULL,
  `promocode_type` enum('','Percentage','Amount') NOT NULL,
  `amount_type` varchar(64) NOT NULL,
  `promocode_amount` double(8,2) NOT NULL,
  `payment_status` enum('Unpaid','Paid') NOT NULL,
  `payment_type` enum('Cash','Card','Wallet') NOT NULL,
  `wallet` double(8,2) NOT NULL,
  `transaction_id` varchar(128) NOT NULL,
  `path` text NOT NULL,
  `is_settle` tinyint(1) NOT NULL COMMENT '''1''=>''yes'', ''0''=>''no''',
  `is_driver_settle` tinyint(1) NOT NULL COMMENT '''1''=>''yes'', ''0''=>''no''',
  `status` enum('Pending','Completed','Cancelled','Confirmed','Auto_rejected') NOT NULL,
  `cancel_by` enum('','Customer','Admin') NOT NULL,
  `cancel_reason` text NOT NULL,
  `feedback` text NOT NULL,
  `completed_at` datetime NOT NULL,
  `confirmed_at` datetime NOT NULL,
  `cancelled_at` datetime NOT NULL,
  `autorejected_at` datetime NOT NULL,
  `updatetime` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `insertdate` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_bus_coach`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_bus_coach` (
  `id` int NOT NULL AUTO_INCREMENT,
  `bus_company_id` int NOT NULL,
  `name` varchar(64) NOT NULL,
  `number` varchar(64) NOT NULL,
  `bus_type` enum('AC','Non_AC') NOT NULL,
  `total_rows` int NOT NULL,
  `total_cols` int NOT NULL,
  `total_seat` varchar(64) NOT NULL,
  `seat_layout_type` varchar(64) NOT NULL,
  `seat_layout` blob NOT NULL,
  `working_days` text NOT NULL COMMENT 'Total days which admin should enter for every bus',
  `status` enum('Active','Inactive','Deleted','') NOT NULL,
  `insertdate` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_bus_company`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_bus_company` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(64) NOT NULL,
  `email` varchar(64) NOT NULL,
  `password` varchar(64) NOT NULL,
  `country_code` varchar(6) NOT NULL,
  `phone` varchar(16) NOT NULL,
  `address` text NOT NULL,
  `latitude` varchar(64) NOT NULL,
  `longitude` varchar(64) NOT NULL,
  `city` varchar(64) NOT NULL,
  `country` varchar(64) NOT NULL,
  `profile_image` varchar(64) NOT NULL,
  `rating` double(8,2) NOT NULL,
  `login` enum('Offline','Online') NOT NULL,
  `last_login` datetime NOT NULL,
  `status` enum('Active','Inactive','Deleted') NOT NULL,
  `insertdate` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_bus_company_driver`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_bus_company_driver` (
  `id` int NOT NULL AUTO_INCREMENT,
  `bus_company_id` int NOT NULL,
  `name` varchar(64) NOT NULL,
  `email` varchar(64) NOT NULL,
  `country_code` varchar(6) NOT NULL,
  `phone` varchar(13) NOT NULL,
  `emergency_country_code` varchar(8) NOT NULL,
  `emergency_phone` varchar(16) NOT NULL,
  `location` text NOT NULL,
  `city` varchar(64) NOT NULL,
  `latitude` varchar(64) NOT NULL,
  `longitude` varchar(64) NOT NULL,
  `postal_code` varchar(8) NOT NULL,
  `pre_latitude` varchar(64) NOT NULL,
  `pre_longitude` varchar(64) NOT NULL,
  `passport_number` varchar(64) NOT NULL,
  `licence_number` varchar(64) NOT NULL,
  `licence_issue_date` date NOT NULL,
  `licence_expiry_date` date NOT NULL,
  `profile_image` varchar(64) NOT NULL,
  `gender` enum('Male','Female') NOT NULL,
  `last_login` datetime NOT NULL,
  `login` enum('Offline','Online') NOT NULL,
  `status` enum('Active','Inactive','Deleted','Not Approved') NOT NULL,
  `insertdate` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_bus_company_driver_documents`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_bus_company_driver_documents` (
  `id` int NOT NULL AUTO_INCREMENT,
  `driver_id` int NOT NULL,
  `passport_size_photo` varchar(64) NOT NULL,
  `national_id_card` varchar(64) NOT NULL,
  `driving_licence` varchar(64) NOT NULL,
  `driver_present_address` varchar(64) NOT NULL,
  `vehicle_registration_certificate` varchar(64) NOT NULL,
  `fitness_certificate` varchar(64) NOT NULL,
  `vehicle_insurance` varchar(64) NOT NULL,
  `tax_token_number` varchar(64) NOT NULL,
  `route_permit_certificate` varchar(64) NOT NULL,
  `other_document` varchar(64) NOT NULL,
  `insertdate` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_bus_route`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_bus_route` (
  `id` int NOT NULL AUTO_INCREMENT,
  `bus_id` int NOT NULL,
  `bus_company_id` int NOT NULL,
  `start_point` varchar(64) NOT NULL,
  `end_point` varchar(64) NOT NULL,
  `start_time` time NOT NULL,
  `end_time` time NOT NULL,
  `total_time` time NOT NULL,
  `base_fare` double(8,2) NOT NULL,
  `service_charge` double(8,2) NOT NULL,
  `processing_frees` double(8,2) NOT NULL,
  `amount` double(8,2) NOT NULL,
  `status` enum('Active','Inactive','Deleted') NOT NULL,
  `insertdate` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_bus_station`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_bus_station` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(64) NOT NULL,
  `status` enum('Active','Inactive','Deleted') NOT NULL,
  `insertdate` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_cardinfo`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_cardinfo` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `user_id` bigint NOT NULL,
  `user_type` enum('Driver','Customer') NOT NULL,
  `card_id` varchar(64) NOT NULL,
  `cardholder_name` varchar(64) NOT NULL,
  `mask_number` varchar(64) NOT NULL,
  `expiry_date` varchar(16) NOT NULL,
  `card_image` varchar(32) NOT NULL,
  `status` enum('Active','Deleted') NOT NULL,
  `insertdate` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_cms_pages`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_cms_pages` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `page_name` text NOT NULL,
  `title` text NOT NULL,
  `contents` longblob NOT NULL,
  `contents_bn` longblob NULL, -- migration 005 (proposed, KI-DEF-018)
  `insertdate` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_company_details`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_company_details` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `driver_id` bigint NOT NULL,
  `vehicle_id` varchar(11) NOT NULL,
  `name` varchar(32) NOT NULL,
  `registration_number` varchar(32) NOT NULL,
  `licence_number` varchar(32) NOT NULL,
  `TIN_certificate_number` varchar(32) NOT NULL,
  `email` varchar(32) NOT NULL,
  `country_code` varchar(32) NOT NULL,
  `phone` varchar(32) NOT NULL,
  `address` text NOT NULL,
  `latitude` varchar(16) NOT NULL,
  `longitude` varchar(16) NOT NULL,
  `is_service` enum('Off','On') NOT NULL,
  `is_free` enum('Free','Busy') NOT NULL,
  `status` enum('Active','Inactive','','') NOT NULL,
  `insertdate` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_contactus`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_contactus` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` int NOT NULL,
  `country_code` varchar(6) NOT NULL,
  `phone` varchar(15) NOT NULL,
  `title` varchar(128) CHARACTER SET utf8mb3 COLLATE utf8mb3_general_ci NOT NULL,
  `subject` varchar(264) CHARACTER SET utf8mb3 COLLATE utf8mb3_general_ci NOT NULL,
  `email` varchar(128) CHARACTER SET utf8mb3 COLLATE utf8mb3_general_ci NOT NULL,
  `message` varchar(1000) CHARACTER SET utf8mb3 COLLATE utf8mb3_general_ci NOT NULL,
  `insertdate` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `message_view` tinyint NOT NULL,
  `message_response` tinyint NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=latin1;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_country`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_country` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(32) NOT NULL,
  `code` varchar(5) NOT NULL,
  `image` varchar(64) NOT NULL,
  `short_code` varchar(16) NOT NULL,
  `status` enum('Active','Inactive') NOT NULL,
  `insertdate` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_customer_address`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_customer_address` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `user_id` bigint NOT NULL,
  `house_number` varchar(16) NOT NULL,
  `road_number` varchar(16) NOT NULL,
  `location` text NOT NULL,
  `latitude` varchar(64) NOT NULL,
  `longitude` varchar(64) NOT NULL,
  `city` varchar(32) NOT NULL,
  `country` varchar(32) NOT NULL,
  `postal_code` varchar(8) NOT NULL,
  `address_type` varchar(16) NOT NULL,
  `status` enum('Active','Inactive','Deleted') NOT NULL,
  `insertdate` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_driver_details`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_driver_details` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `driver_id` bigint NOT NULL,
  `vehicle_id` bigint NOT NULL,
  `type_of_cng` enum('Commercial','Private') NOT NULL,
  `vehicle_color` varchar(64) NOT NULL,
  `vehicle_image` text NOT NULL,
  `plate_number` varchar(64) NOT NULL,
  `passport_number` varchar(64) NOT NULL,
  `registration_number` varchar(64) NOT NULL,
  `fitness_certificate_number` varchar(64) NOT NULL,
  `tax_token_number` varchar(64) NOT NULL,
  `licence_number` varchar(64) NOT NULL,
  `route_permit_number` varchar(64) NOT NULL,
  `licence_issue_date` date NOT NULL,
  `licence_expiry_date` date NOT NULL,
  `insertdate` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_driver_document`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_driver_document` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `driver_id` bigint NOT NULL,
  `vehicle_id` bigint NOT NULL,
  `company_registration_certificate` varchar(32) NOT NULL,
  `company_trade_licence` varchar(32) NOT NULL,
  `company_tin_certificate` varchar(32) NOT NULL,
  `passport_size_photo` varchar(64) NOT NULL,
  `national_id_card` varchar(64) NOT NULL,
  `driving_licence` varchar(64) NOT NULL,
  `driver_present_address` varchar(64) NOT NULL,
  `vehicle_registration_certificate` varchar(64) NOT NULL,
  `vehicle_insurance` varchar(64) NOT NULL,
  `tax_token` varchar(64) NOT NULL,
  `plate_number` varchar(64) NOT NULL,
  `fitness_certificate` varchar(32) NOT NULL,
  `route_permit_certificate` varchar(32) NOT NULL,
  `other_document` varchar(64) NOT NULL,
  `status` enum('Unverified','Verified','Pending') NOT NULL,
  `insertdate` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_driver_vehicle`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_driver_vehicle` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `driver_id` bigint NOT NULL,
  `vehicle_id` bigint NOT NULL,
  `make` varchar(32) NOT NULL,
  `model` varchar(32) NOT NULL,
  `vehicle_color` varchar(64) NOT NULL,
  `vehicle_image` varchar(128) NOT NULL,
  `type_of_cng` enum('','Commercial','Private') NOT NULL,
  `registration_number` varchar(64) NOT NULL,
  `fitness_certificate_number` varchar(64) NOT NULL,
  `tax_token_number` varchar(64) NOT NULL,
  `route_permit_number` varchar(64) NOT NULL,
  `plate_number` varchar(64) NOT NULL,
  `year` varchar(16) NOT NULL,
  `status` enum('Active','Inactive') NOT NULL,
  `insertdate` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_fare_time`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_fare_time` (
  `id` tinyint NOT NULL AUTO_INCREMENT,
  `vehicle_id` int NOT NULL,
  `base_fare` float NOT NULL,
  `rate_per_km` float NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_fare_with_time`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_fare_with_time` (
  `id` int NOT NULL AUTO_INCREMENT,
  `vehicle_id` bigint DEFAULT NULL,
  `start_time` time NOT NULL,
  `end_time` time NOT NULL,
  `base_fare` double(8,2) NOT NULL,
  `rate_per_km` double(8,2) NOT NULL,
  `rate_per_min` double(8,2) DEFAULT NULL,
  `minimum_fare` double(8,2) DEFAULT NULL,
  `cancellation` double(8,2) DEFAULT NULL,
  `splitting_ratio` double(8,2) DEFAULT NULL,
  `last_update_time` datetime DEFAULT NULL,
  `update_by` int DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `vehicle_id` (`vehicle_id`),
  CONSTRAINT `tbl_fare_with_time_ibfk_1` FOREIGN KEY (`vehicle_id`) REFERENCES `tbl_vehicle` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_fleet_account`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_fleet_account` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `name` varchar(64) NOT NULL,
  `email` varchar(64) NOT NULL,
  `password` varchar(128) NOT NULL,
  `country_code` varchar(8) NOT NULL,
  `phone` varchar(16) NOT NULL,
  `registration_number` varchar(64) NOT NULL,
  `tax_token_number` varchar(64) NOT NULL,
  `insuarance_number` varchar(64) NOT NULL,
  `owner_tin_number` varchar(64) NOT NULL,
  `owner_nid_number` varchar(64) NOT NULL,
  `fleet_percent` bigint NOT NULL,
  `driver_percent` bigint NOT NULL,
  `owner_percent` bigint NOT NULL,
  `profile_image` varchar(64) NOT NULL DEFAULT 'default.jpeg',
  `national_id_card` varchar(64) NOT NULL,
  `fitness_certificate_number` varchar(64) NOT NULL,
  `status` enum('Active','Inactive','Deleted','Not Approved') NOT NULL,
  `login` enum('Offline','Online') NOT NULL,
  `insertdate` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_fleet_fuel`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_fleet_fuel` (
  `id` int NOT NULL AUTO_INCREMENT,
  `gallons` float NOT NULL,
  `cost_per_gallons` float NOT NULL,
  `date` datetime NOT NULL,
  `vehicle_id` int NOT NULL,
  `fleet_id` int NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_fleet_issue`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_fleet_issue` (
  `id` int NOT NULL AUTO_INCREMENT,
  `fleet_id` int NOT NULL,
  `vehicle_id` int NOT NULL,
  `issue_reason` text NOT NULL,
  `issue_date` date NOT NULL,
  `issue_status` int NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_fleet_product_inventory`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_fleet_product_inventory` (
  `id` int NOT NULL AUTO_INCREMENT,
  `fleet_id` int NOT NULL,
  `product_name` text NOT NULL,
  `product_price` float NOT NULL,
  `product_quantity` int NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_fleet_purchase_item`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_fleet_purchase_item` (
  `id` int NOT NULL AUTO_INCREMENT,
  `vehicle_id` int NOT NULL,
  `fleet_id` int NOT NULL,
  `purchase_item_name` text NOT NULL,
  `unit_price` float NOT NULL,
  `quantity` int NOT NULL,
  `purchase_date` date NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_fleet_workorder`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_fleet_workorder` (
  `id` int NOT NULL AUTO_INCREMENT,
  `fleet_id` int NOT NULL,
  `vehicle_id` int NOT NULL,
  `service_provider` text NOT NULL,
  `service_task` text NOT NULL,
  `service_charge` float NOT NULL,
  `service_startdate` datetime NOT NULL,
  `service_enddate` datetime NOT NULL,
  `next_service_date` datetime NOT NULL,
  `service_status` int NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_help_faqs`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_help_faqs` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `question` varchar(255) NOT NULL,
  `answer` text NOT NULL,
  `updated_at` datetime NOT NULL,
  `user_type` enum('Doctor','Patient') NOT NULL,
  `insertdate` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_mediator_points`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_mediator_points` (
  `id` int NOT NULL AUTO_INCREMENT,
  `route_id` int NOT NULL,
  `location` varchar(64) NOT NULL,
  `time` time NOT NULL,
  `insertdate` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_notification`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_notification` (
  `id` int NOT NULL AUTO_INCREMENT,
  `sender_type` enum('Driver','Customer','Admin') NOT NULL,
  `sender_id` int NOT NULL,
  `receiver_type` enum('Driver','Customer') NOT NULL,
  `receiver_id` int NOT NULL,
  `action_id` int NOT NULL,
  `tag` enum('RideRequest','RideCancelled','RideAccepted','RideStarted','RideArrived','RideCompleted','RideRejected','NoDriverFound','RideConfirmed') NOT NULL,
  `message` text NOT NULL,
  `status` enum('New','Accepted','Started','Arrived','Completed','Cancelled','Rejected','Confirmed') NOT NULL,
  `is_read` enum('Unread','Read') NOT NULL,
  `updated_at` datetime NOT NULL DEFAULT '0000-00-00 00:00:00' ON UPDATE CURRENT_TIMESTAMP,
  `insertdate` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_promocode`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_promocode` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `promocodetype` bigint NOT NULL COMMENT '''Amount'',''Percentage''',
  `promocode` varchar(255) CHARACTER SET latin1 COLLATE latin1_general_cs NOT NULL,
  `amounttype` enum('Amount','Percentage') NOT NULL,
  `amount` bigint NOT NULL COMMENT '''Freeride''=>0.0,''Amount''=>20.00,''Percentage''=> 5%',
  `start_date` date NOT NULL,
  `end_date` date NOT NULL,
  `count` int NOT NULL DEFAULT '0',
  `per_user_count` int NOT NULL DEFAULT '0',
  `description` text NOT NULL,
  `is_active` tinyint(1) NOT NULL DEFAULT '1' COMMENT '1 for active, 0 for inactive',
  `insertdate` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=latin1;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_promocode_request`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_promocode_request` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `user_id` bigint NOT NULL,
  `ride_id` bigint NOT NULL,
  `booking_id` int NOT NULL,
  `promocodetype` bigint NOT NULL,
  `name` varchar(128) NOT NULL,
  `document` varchar(64) NOT NULL,
  `status` enum('Pending','Verified','Declined','Deleted') NOT NULL,
  `insertdate` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_promocode_type`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_promocode_type` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `name` varchar(256) NOT NULL,
  `name_bn` varchar(256) NOT NULL,
  `name_tm` varchar(256) NOT NULL,
  `status` enum('Active','Inactive','Deleted') NOT NULL,
  `insertdate` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_rate_review`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_rate_review` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `ride_id` bigint NOT NULL,
  `customer_id` bigint NOT NULL,
  `driver_id` bigint NOT NULL,
  `rate_to` enum('Driver','Customer') NOT NULL,
  `rate` double(8,2) NOT NULL,
  `review` text NOT NULL,
  `insertdate` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_referral_use`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_referral_use` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `user_id` bigint NOT NULL,
  `referral_user` bigint NOT NULL,
  `referral_code` varchar(64) NOT NULL,
  `referral_amount` double(8,2) NOT NULL,
  `status` enum('Active','Inactive','Deleted','') NOT NULL,
  `insertdate` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_ride`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_ride` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `customer_id` bigint NOT NULL,
  `driver_id` bigint NOT NULL,
  `vehicle_id` bigint NOT NULL,
  `address_id` bigint NOT NULL,
  `fleet_id` bigint NOT NULL,
  `vehicle_details` blob NOT NULL,
  `pickup_address` text NOT NULL,
  `pickup_latitude` varchar(16) NOT NULL,
  `pickup_longitude` varchar(16) NOT NULL,
  `dropoff_address` text NOT NULL,
  `dropoff_latitude` varchar(16) NOT NULL,
  `dropoff_longitude` varchar(16) NOT NULL,
  `distance` double(10,2) NOT NULL,
  `start_datetime` datetime NOT NULL,
  `end_datetime` datetime NOT NULL,
  `driver_gender` enum('Male','Female','Other') NOT NULL,
  `base_fare` double(10,2) NOT NULL,
  `rate_per_km` double(10,2) NOT NULL,
  `rate_per_min` double(10,2) NOT NULL,
  `cancellation` double(10,2) NOT NULL,
  `amount` double(10,2) NOT NULL,
  `total_amount` double(10,2) NOT NULL,
  `total_time` double(10,2) NOT NULL,
  `splitting_ratio` varchar(16) NOT NULL,
  `fleet_earning` double(8,2) NOT NULL,
  `fleet_driver_earning` double(8,2) NOT NULL,
  `fleet_owner_earning` double(8,2) NOT NULL,
  `driver_earning` double(10,2) NOT NULL,
  `owner_earning` double(10,2) NOT NULL,
  `ride_type` enum('Now','Later') NOT NULL,
  `payment_type` enum('Cash','Card','Wallet') NOT NULL,
  `wallet` double(10,2) NOT NULL,
  `transaction_id` varchar(64) NOT NULL,
  `mask_number` varchar(32) NOT NULL,
  `promocode` blob NOT NULL,
  `promocode_name` varchar(64) NOT NULL,
  `promocode_id` bigint NOT NULL,
  `promocode_amount` double(10,2) NOT NULL,
  `payment_status` enum('Unpaid','Paid') NOT NULL,
  `promocode_type` varchar(256) NOT NULL,
  `amount_type` varchar(64) NOT NULL,
  `path` text NOT NULL,
  `status` enum('Pending','Accepted','Started','Arrived','Completed','Cancelled','Rejected','Not_accepted','Confirmed') NOT NULL COMMENT ''''',''Pending'',''Accepted'',''Started'',''Completed'',''Rejected'',''Canceled'',''Arrived''',
  `is_settle` tinyint(1) NOT NULL COMMENT '''1''=>''yes'', ''0''=>''no''',
  `is_owner_settle` tinyint(1) NOT NULL COMMENT '''1''=>''yes'', ''0''=>''no''',
  `cancel_by` enum('','Driver','Admin','Customer') NOT NULL,
  `cancel_reason` text NOT NULL,
  `feedback` text NOT NULL,
  `accepted_at` datetime NOT NULL,
  `started_at` datetime NOT NULL,
  `arrived_at` datetime NOT NULL,
  `cancelled_at` datetime NOT NULL,
  `completed_at` datetime NOT NULL,
  `rejected_at` datetime NOT NULL,
  `updatetime` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `insertdate` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_ride_location`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_ride_location` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `ride_id` bigint NOT NULL,
  `latitude` varchar(16) NOT NULL,
  `longitude` varchar(16) NOT NULL,
  `insertdate` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_ride_mapping`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_ride_mapping` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `ride_id` bigint NOT NULL,
  `user_id` bigint NOT NULL,
  `order_datetime` datetime NOT NULL,
  `type` enum('','Bus','Taxi') NOT NULL,
  `insertdate` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_ride_queue`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_ride_queue` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `ride_id` bigint NOT NULL,
  `driver_id` bigint NOT NULL,
  `status` enum('Auto_rejected','Rejected','Assigned','Pending','Cancelled') NOT NULL,
  `rejected_at` datetime NOT NULL,
  `auto_rejected_at` datetime NOT NULL,
  `assigned_at` datetime NOT NULL,
  `insertdate` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_settings`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_settings` (
  `id` int NOT NULL AUTO_INCREMENT,
  `attribute_name` varchar(32) NOT NULL,
  `attribute_value` text NOT NULL,
  `vehicle_type` enum('','Bike','Car','Ambulance','CNG','Micro_bus','Bus') NOT NULL,
  `status` enum('Active','Inactive') NOT NULL DEFAULT 'Active',
  `insertdate` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updatedate` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_settlement`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_settlement` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `order_id` mediumtext NOT NULL,
  `driver_id` bigint NOT NULL,
  `settlement_date` date NOT NULL,
  `tot_cash` double(11,2) NOT NULL,
  `tot_card` double(11,2) NOT NULL,
  `total_earning` double(11,2) NOT NULL,
  `tot_driver_earning` double(11,2) NOT NULL,
  `tot_owner_earning` double(11,2) NOT NULL,
  `driver_settlement` double(11,2) NOT NULL,
  `owner_settlement` double(11,2) NOT NULL,
  `driver_net_profit` double(11,2) NOT NULL,
  `amount_adjustment` double(11,2) NOT NULL COMMENT 'Amount to be transfered either to or from the driver(+/-)',
  `received_amount` double(11,2) NOT NULL,
  `settled_date` date NOT NULL COMMENT 'When admin/accountant settled',
  `payment_status` enum('paid','unpaid','partiallypaid') NOT NULL DEFAULT 'unpaid',
  `insertdate` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_settlement_history`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_settlement_history` (
  `id` int NOT NULL AUTO_INCREMENT,
  `user_id` bigint NOT NULL,
  `total_amount` double(8,2) NOT NULL,
  `user_type` enum('Admin','Fleet','Fleet_driver','Fleet_owner') NOT NULL,
  `insertdate` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_sos_request`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_sos_request` (
  `id` bigint DEFAULT NULL,
  `user_id` bigint DEFAULT NULL,
  `driver_id` bigint DEFAULT NULL,
  `ride_id` bigint DEFAULT NULL,
  `insertdate` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_usedpromocode`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_usedpromocode` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `user_id` bigint NOT NULL,
  `promocode_id` bigint NOT NULL,
  `booking_id` int NOT NULL,
  `ride_id` bigint NOT NULL,
  `promocode` varchar(128) NOT NULL,
  `amount` double(8,2) NOT NULL COMMENT '''Freeride''=>0.0,''Amount''=>20.00,''Percentage''=> 5%',
  `is_active` tinyint(1) NOT NULL DEFAULT '1' COMMENT '1 for Active, 0 for Inactive',
  `insertdate` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=latin1;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_user`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_user` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `vehicle_id` bigint NOT NULL,
  `fleet_id` bigint NOT NULL,
  `name` varchar(64) NOT NULL,
  `email` varchar(64) NOT NULL,
  `password` varchar(64) NOT NULL,
  `country_code` varchar(8) NOT NULL,
  `phone` varchar(15) NOT NULL,
  `emergency_country_code` varchar(6) NOT NULL,
  `emergency_phone` varchar(16) NOT NULL,
  `house_number` varchar(16) NOT NULL,
  `location` text NOT NULL,
  `postal_code` varchar(16) NOT NULL,
  `city` varchar(32) NOT NULL,
  `city_id` bigint NOT NULL DEFAULT '0',
  `latitude` varchar(13) NOT NULL,
  `longitude` varchar(13) NOT NULL,
  `pre_latitude` varchar(64) NOT NULL,
  `pre_longitude` varchar(64) NOT NULL,
  `profile_image` varchar(64) NOT NULL DEFAULT 'default.jpeg',
  `gender` enum('','Male','Female','') NOT NULL,
  `blood_group` varchar(16) NOT NULL,
  `referral_code` varchar(32) NOT NULL,
  `rating` float(8,1) NOT NULL,
  `wallet` double(8,2) NOT NULL,
  `total_driver_earning` double(8,2) NOT NULL,
  `last_login` datetime NOT NULL,
  `changepwdate` datetime NOT NULL,
  `login` enum('Offline','Online') NOT NULL COMMENT 'Email activation datetime',
  `user_type` enum('Driver','Customer') NOT NULL,
  `is_service` enum('Off','On') NOT NULL,
  `is_free` enum('Busy','Free') NOT NULL,
  `is_verified` enum('Pending','Verified','Unverified') NOT NULL,
  `status` enum('Active','Inactive','Deleted','Not Approved') NOT NULL,
  `insertdate` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_user_device`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_user_device` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `user_id` bigint NOT NULL,
  `user_type` enum('Driver','Customer') NOT NULL,
  `token` text NOT NULL,
  `device_type` char(1) NOT NULL,
  `device_token` text NOT NULL,
  `uuid` varchar(64) NOT NULL,
  `os_version` varchar(8) NOT NULL,
  `device_name` varchar(64) NOT NULL,
  `model_name` varchar(64) NOT NULL,
  `ip` varchar(32) NOT NULL,
  `api_version` varchar(16) NOT NULL,
  `insertdate` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_vehicle`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_vehicle` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `fleet_id` bigint NOT NULL,
  `name` varchar(64) NOT NULL,
  `vehicle_type` varchar(64) NOT NULL,
  `vehicle_gender` enum('','Female','Male','') NOT NULL,
  `sub_title` varchar(32) NOT NULL,
  `capacity` varchar(16) NOT NULL,
  `description` text NOT NULL,
  `base_fare` double(8,2) NOT NULL,
  `rate_per_km` double(8,2) NOT NULL,
  `rate_per_min` double(8,2) NOT NULL,
  `minimum_fare` double(8,2) NOT NULL,
  `cancellation` double(8,2) NOT NULL,
  `splitting_ratio` varchar(16) NOT NULL,
  `selected_image` varchar(64) NOT NULL,
  `unselected_image` varchar(64) NOT NULL,
  `parent_id` bigint NOT NULL,
  `level` bigint NOT NULL,
  `status` enum('Active','Inactive') NOT NULL,
  `insertdate` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_vehicle_assign_to`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_vehicle_assign_to` (
  `id` int NOT NULL AUTO_INCREMENT,
  `fleet_id` int NOT NULL,
  `driver_id` int NOT NULL,
  `vehicle_id` int NOT NULL,
  `start_time` datetime NOT NULL,
  `end_time` datetime NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_vehicle_owner`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_vehicle_owner` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `vehicle_id` bigint NOT NULL,
  `driver_id` bigint NOT NULL,
  `name` varchar(64) NOT NULL,
  `country_code` varchar(64) NOT NULL,
  `phone` varchar(15) NOT NULL,
  `TIN_number` varchar(32) NOT NULL,
  `NID_number` varchar(32) NOT NULL,
  `status` enum('Active','Inactive') NOT NULL,
  `insertdate` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;
/*!40101 SET character_set_client = @saved_cs_client */;
DROP TABLE IF EXISTS `tbl_wallet`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tbl_wallet` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `customer_id` bigint NOT NULL,
  `ride_id` bigint NOT NULL,
  `driver_id` bigint NOT NULL,
  `bus_id` int NOT NULL,
  `bus_booking_id` int NOT NULL,
  `transaction_id` varchar(64) NOT NULL,
  `amount` double(8,2) NOT NULL,
  `description` text NOT NULL,
  `status` enum('Add','Referral','Ride','Booking') NOT NULL,
  `type` enum('Credited','Debited') NOT NULL,
  `currentdate` varchar(16) NOT NULL,
  `insertdate` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3;
/*!40101 SET character_set_client = @saved_cs_client */;

-- =================================================================
-- Migrations 003 and 004 (database/migrations/), applied for a fresh
-- Docker database. Keep in sync with those files.
-- =================================================================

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

/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;
