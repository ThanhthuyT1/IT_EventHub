-- MySQL dump 10.13  Distrib 8.0.46, for Win64 (x86_64)
--
-- Host: 127.0.0.1    Database: it_eventhub
-- ------------------------------------------------------
-- Server version	8.0.46

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `attendances`
--

DROP TABLE IF EXISTS `attendances`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `attendances` (
  `attendance_id` bigint NOT NULL AUTO_INCREMENT,
  `ticket_id` bigint NOT NULL,
  `checked_in_by` bigint NOT NULL,
  `checkin_method` enum('QR','MANUAL') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'QR',
  `checked_in_at` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`attendance_id`),
  UNIQUE KEY `ticket_id` (`ticket_id`),
  KEY `fk_attendances_users` (`checked_in_by`),
  CONSTRAINT `fk_attendances_tickets` FOREIGN KEY (`ticket_id`) REFERENCES `tickets` (`ticket_id`),
  CONSTRAINT `fk_attendances_users` FOREIGN KEY (`checked_in_by`) REFERENCES `users` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `attendances`
--

LOCK TABLES `attendances` WRITE;
/*!40000 ALTER TABLE `attendances` DISABLE KEYS */;
/*!40000 ALTER TABLE `attendances` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `categories`
--

DROP TABLE IF EXISTS `categories`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `categories` (
  `category_id` bigint NOT NULL AUTO_INCREMENT,
  `category_name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` text COLLATE utf8mb4_unicode_ci,
  `created_at` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`category_id`),
  UNIQUE KEY `category_name` (`category_name`)
) ENGINE=InnoDB AUTO_INCREMENT=8 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `categories`
--

LOCK TABLES `categories` WRITE;
/*!40000 ALTER TABLE `categories` DISABLE KEYS */;
INSERT INTO `categories` VALUES (1,'Hội thảo','Các buổi hội thảo chuyên môn và học thuật','2026-12-08 10:08:26'),(2,'Workshop','Các buổi thực hành và trải nghiệm kỹ năng','2026-12-08 10:08:26'),(3,'Cuộc thi','Các cuộc thi học thuật và công nghệ','2026-12-08 10:08:26'),(4,'Tình nguyện','Các hoạt động tình nguyện và cộng đồng','2026-12-08 10:08:26'),(5,'Giao lưu','Các hoạt động giao lưu giữa sinh viên','2026-12-08 10:08:26'),(6,'Định hướng nghề nghiệp','Các chương trình tư vấn và định hướng nghề nghiệp','2026-12-08 10:08:26'),(7,'Khác','Các sự kiện thuộc nhóm khác','2026-12-08 10:08:26');
/*!40000 ALTER TABLE `categories` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `certificates`
--

DROP TABLE IF EXISTS `certificates`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `certificates` (
  `certificate_id` bigint NOT NULL AUTO_INCREMENT,
  `student_id` bigint NOT NULL,
  `event_id` bigint NOT NULL,
  `certificate_code` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `certificate_url` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `issued_at` datetime DEFAULT CURRENT_TIMESTAMP,
  `status` enum('ACTIVE','REVOKED') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'ACTIVE',
  PRIMARY KEY (`certificate_id`),
  UNIQUE KEY `certificate_code` (`certificate_code`),
  UNIQUE KEY `uq_certificate_student_event` (`student_id`,`event_id`),
  KEY `fk_certificates_events` (`event_id`),
  CONSTRAINT `fk_certificates_events` FOREIGN KEY (`event_id`) REFERENCES `events` (`event_id`),
  CONSTRAINT `fk_certificates_students` FOREIGN KEY (`student_id`) REFERENCES `students` (`student_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `certificates`
--

LOCK TABLES `certificates` WRITE;
/*!40000 ALTER TABLE `certificates` DISABLE KEYS */;
/*!40000 ALTER TABLE `certificates` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `event_approvals`
--

DROP TABLE IF EXISTS `event_approvals`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `event_approvals` (
  `approval_id` bigint NOT NULL AUTO_INCREMENT,
  `event_id` bigint NOT NULL,
  `admin_id` bigint NOT NULL,
  `decision` enum('APPROVED','REJECTED') COLLATE utf8mb4_unicode_ci NOT NULL,
  `feedback` text COLLATE utf8mb4_unicode_ci,
  `reviewed_at` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`approval_id`),
  KEY `fk_event_approvals_events` (`event_id`),
  KEY `fk_event_approvals_users` (`admin_id`),
  CONSTRAINT `fk_event_approvals_events` FOREIGN KEY (`event_id`) REFERENCES `events` (`event_id`),
  CONSTRAINT `fk_event_approvals_users` FOREIGN KEY (`admin_id`) REFERENCES `users` (`user_id`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `event_approvals`
--

LOCK TABLES `event_approvals` WRITE;
/*!40000 ALTER TABLE `event_approvals` DISABLE KEYS */;
INSERT INTO `event_approvals` VALUES (1,1,1,'APPROVED','Sự kiện đáp ứng yêu cầu và được phê duyệt.','2026-12-08 10:39:29'),(2,2,1,'APPROVED','Sự kiện đáp ứng yêu cầu và được phê duyệt.','2026-12-08 10:39:29'),(3,3,1,'APPROVED','Sự kiện đáp ứng yêu cầu và được phê duyệt.','2026-12-08 10:39:29');
/*!40000 ALTER TABLE `event_approvals` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `event_organizers`
--

DROP TABLE IF EXISTS `event_organizers`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `event_organizers` (
  `event_organizer_id` bigint NOT NULL AUTO_INCREMENT,
  `event_id` bigint NOT NULL,
  `organizer_id` bigint NOT NULL,
  `assigned_at` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`event_organizer_id`),
  UNIQUE KEY `uq_event_organizer` (`event_id`,`organizer_id`),
  KEY `fk_event_organizers_users` (`organizer_id`),
  CONSTRAINT `fk_event_organizers_events` FOREIGN KEY (`event_id`) REFERENCES `events` (`event_id`),
  CONSTRAINT `fk_event_organizers_users` FOREIGN KEY (`organizer_id`) REFERENCES `users` (`user_id`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `event_organizers`
--

LOCK TABLES `event_organizers` WRITE;
/*!40000 ALTER TABLE `event_organizers` DISABLE KEYS */;
INSERT INTO `event_organizers` VALUES (1,1,2,'2026-12-08 10:39:29'),(2,2,3,'2026-12-08 10:39:29'),(3,3,2,'2026-12-08 10:39:29');
/*!40000 ALTER TABLE `event_organizers` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `events`
--

DROP TABLE IF EXISTS `events`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `events` (
  `event_id` bigint NOT NULL AUTO_INCREMENT,
  `organization_id` bigint NOT NULL,
  `category_id` bigint NOT NULL,
  `created_by` bigint NOT NULL,
  `event_name` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` text COLLATE utf8mb4_unicode_ci,
  `banner_url` varchar(500) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `location` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `start_time` datetime NOT NULL,
  `end_time` datetime NOT NULL,
  `registration_start` datetime NOT NULL,
  `registration_end` datetime NOT NULL,
  `capacity` int NOT NULL,
  `registration_open` tinyint(1) DEFAULT '0',
  `status` enum('DRAFT','PENDING','APPROVED','REJECTED','CANCELLED','COMPLETED') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'DRAFT',
  `created_at` datetime DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`event_id`),
  KEY `fk_events_organizations` (`organization_id`),
  KEY `fk_events_categories` (`category_id`),
  KEY `fk_events_users` (`created_by`),
  CONSTRAINT `fk_events_categories` FOREIGN KEY (`category_id`) REFERENCES `categories` (`category_id`),
  CONSTRAINT `fk_events_organizations` FOREIGN KEY (`organization_id`) REFERENCES `organizations` (`organization_id`),
  CONSTRAINT `fk_events_users` FOREIGN KEY (`created_by`) REFERENCES `users` (`user_id`),
  CONSTRAINT `chk_events_capacity` CHECK ((`capacity` > 0)),
  CONSTRAINT `chk_events_time` CHECK ((`end_time` > `start_time`)),
  CONSTRAINT `chk_registration_time` CHECK ((`registration_end` > `registration_start`))
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `events`
--

LOCK TABLES `events` WRITE;
/*!40000 ALTER TABLE `events` DISABLE KEYS */;
INSERT INTO `events` VALUES (1,1,2,2,'Workshop Lập trình Web với ReactJS','Workshop giới thiệu ReactJS và hướng dẫn xây dựng giao diện website.',NULL,'Phòng thực hành Khoa CNTT - EPU','2027-01-10 08:00:00','2027-01-10 11:00:00','2026-12-08 00:00:00','2027-01-09 23:59:59',50,1,'APPROVED','2026-12-08 10:39:29','2026-12-08 10:39:29'),(2,1,6,3,'Hội thảo Định hướng nghề nghiệp IT','Chia sẻ kinh nghiệm học tập, thực tập và tìm kiếm việc làm trong lĩnh vực CNTT.',NULL,'Hội trường - EPU','2027-01-17 14:00:00','2027-01-17 17:00:00','2026-12-08 00:00:00','2027-01-16 23:59:59',100,1,'APPROVED','2026-12-08 10:39:29','2026-12-08 10:39:29'),(3,1,3,2,'Cuộc thi Sáng tạo sản phẩm công nghệ','Cuộc thi dành cho sinh viên Khoa CNTT phát triển ý tưởng và sản phẩm công nghệ.',NULL,'Phòng hội thảo Khoa CNTT - EPU','2027-01-24 08:00:00','2027-01-24 16:00:00','2026-12-08 00:00:00','2027-01-23 23:59:59',40,1,'APPROVED','2026-12-08 10:39:29','2026-12-08 10:39:29');
/*!40000 ALTER TABLE `events` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `notifications`
--

DROP TABLE IF EXISTS `notifications`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `notifications` (
  `notification_id` bigint NOT NULL AUTO_INCREMENT,
  `user_id` bigint NOT NULL,
  `event_id` bigint DEFAULT NULL,
  `notification_type` enum('REGISTRATION','EVENT_UPDATE','EVENT_REMINDER','GENERAL') COLLATE utf8mb4_unicode_ci NOT NULL,
  `title` varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  `content` text COLLATE utf8mb4_unicode_ci NOT NULL,
  `is_read` tinyint(1) NOT NULL DEFAULT '0',
  `created_at` datetime DEFAULT CURRENT_TIMESTAMP,
  `read_at` datetime DEFAULT NULL,
  PRIMARY KEY (`notification_id`),
  KEY `fk_notifications_users` (`user_id`),
  KEY `fk_notifications_events` (`event_id`),
  CONSTRAINT `fk_notifications_events` FOREIGN KEY (`event_id`) REFERENCES `events` (`event_id`),
  CONSTRAINT `fk_notifications_users` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `notifications`
--

LOCK TABLES `notifications` WRITE;
/*!40000 ALTER TABLE `notifications` DISABLE KEYS */;
/*!40000 ALTER TABLE `notifications` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `organization_members`
--

DROP TABLE IF EXISTS `organization_members`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `organization_members` (
  `organization_member_id` bigint NOT NULL AUTO_INCREMENT,
  `organization_id` bigint NOT NULL,
  `user_id` bigint NOT NULL,
  `member_role` enum('MANAGER','MEMBER') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'MEMBER',
  `joined_at` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`organization_member_id`),
  UNIQUE KEY `uq_organization_user` (`organization_id`,`user_id`),
  KEY `fk_org_members_user` (`user_id`),
  CONSTRAINT `fk_org_members_organization` FOREIGN KEY (`organization_id`) REFERENCES `organizations` (`organization_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_org_members_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `organization_members`
--

LOCK TABLES `organization_members` WRITE;
/*!40000 ALTER TABLE `organization_members` DISABLE KEYS */;
INSERT INTO `organization_members` VALUES (1,1,2,'MANAGER','2026-12-08 10:33:27'),(2,1,3,'MEMBER','2026-12-08 10:33:27');
/*!40000 ALTER TABLE `organization_members` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `organizations`
--

DROP TABLE IF EXISTS `organizations`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `organizations` (
  `organization_id` bigint NOT NULL AUTO_INCREMENT,
  `organization_name` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` text COLLATE utf8mb4_unicode_ci,
  `contact_email` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `contact_phone` varchar(15) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_at` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`organization_id`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `organizations`
--

LOCK TABLES `organizations` WRITE;
/*!40000 ALTER TABLE `organizations` DISABLE KEYS */;
INSERT INTO `organizations` VALUES (1,'Câu lạc bộ Công nghệ thông tin EPU','Tổ chức các hoạt động, hội thảo và sự kiện dành cho sinh viên Khoa CNTT.','clb.cntt@iteventhub.local',NULL,'2026-12-08 10:33:27');
/*!40000 ALTER TABLE `organizations` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `registrations`
--

DROP TABLE IF EXISTS `registrations`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `registrations` (
  `registration_id` bigint NOT NULL AUTO_INCREMENT,
  `event_id` bigint NOT NULL,
  `student_id` bigint NOT NULL,
  `status` enum('PENDING','CONFIRMED','REJECTED','CANCELLED') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'PENDING',
  `registered_at` datetime DEFAULT CURRENT_TIMESTAMP,
  `cancelled_at` datetime DEFAULT NULL,
  `processed_by` bigint DEFAULT NULL,
  `processed_at` datetime DEFAULT NULL,
  PRIMARY KEY (`registration_id`),
  UNIQUE KEY `uq_event_student` (`event_id`,`student_id`),
  KEY `fk_registrations_students` (`student_id`),
  KEY `fk_registrations_processed_by` (`processed_by`),
  CONSTRAINT `fk_registrations_events` FOREIGN KEY (`event_id`) REFERENCES `events` (`event_id`),
  CONSTRAINT `fk_registrations_processed_by` FOREIGN KEY (`processed_by`) REFERENCES `users` (`user_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_registrations_students` FOREIGN KEY (`student_id`) REFERENCES `students` (`student_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `registrations`
--

LOCK TABLES `registrations` WRITE;
/*!40000 ALTER TABLE `registrations` DISABLE KEYS */;
/*!40000 ALTER TABLE `registrations` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `students`
--

DROP TABLE IF EXISTS `students`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `students` (
  `student_id` bigint NOT NULL AUTO_INCREMENT,
  `user_id` bigint NOT NULL,
  `student_code` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `class_name` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `course_year` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `major` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`student_id`),
  UNIQUE KEY `user_id` (`user_id`),
  UNIQUE KEY `student_code` (`student_code`),
  CONSTRAINT `fk_students_users` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `students`
--

LOCK TABLES `students` WRITE;
/*!40000 ALTER TABLE `students` DISABLE KEYS */;
INSERT INTO `students` VALUES (1,4,'EPU001','D17CNPM1',NULL,'Công nghệ thông tin'),(2,5,'EPU002','D17CNPM1',NULL,'Công nghệ thông tin'),(3,6,'EPU003','D17CNTT1',NULL,'Công nghệ thông tin'),(4,7,'EPU004','D17CNTT1',NULL,'Công nghệ thông tin'),(5,8,'EPU005','D17HTTT1',NULL,'Công nghệ thông tin'),(6,9,'23810310205','D18CNPM3','K18','Công nghệ phần mềm');
/*!40000 ALTER TABLE `students` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `tickets`
--

DROP TABLE IF EXISTS `tickets`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `tickets` (
  `ticket_id` bigint NOT NULL AUTO_INCREMENT,
  `registration_id` bigint NOT NULL,
  `ticket_code` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `qr_token` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` enum('ACTIVE','USED','REVOKED') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'ACTIVE',
  `issued_at` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`ticket_id`),
  UNIQUE KEY `registration_id` (`registration_id`),
  UNIQUE KEY `ticket_code` (`ticket_code`),
  UNIQUE KEY `qr_token` (`qr_token`),
  CONSTRAINT `fk_tickets_registrations` FOREIGN KEY (`registration_id`) REFERENCES `registrations` (`registration_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `tickets`
--

LOCK TABLES `tickets` WRITE;
/*!40000 ALTER TABLE `tickets` DISABLE KEYS */;
/*!40000 ALTER TABLE `tickets` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `users`
--

DROP TABLE IF EXISTS `users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `users` (
  `user_id` bigint NOT NULL AUTO_INCREMENT,
  `username` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL,
  `password_hash` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `email` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `full_name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `phone` varchar(15) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `role` enum('STUDENT','ORGANIZER','ADMIN') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'STUDENT',
  `status` enum('ACTIVE','LOCKED') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'ACTIVE',
  `created_at` datetime DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`user_id`),
  UNIQUE KEY `username` (`username`),
  UNIQUE KEY `email` (`email`)
) ENGINE=InnoDB AUTO_INCREMENT=10 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `users`
--

LOCK TABLES `users` WRITE;
/*!40000 ALTER TABLE `users` DISABLE KEYS */;
INSERT INTO `users` VALUES (1,'admin01','$2b$10$2wzclyBTr7PJsZ.S89JIr.N6kSGuVHf262NG5ZPQDb/Uz1YSYPSci','admin01@iteventhub.local','Quản trị viên',NULL,'ADMIN','ACTIVE','2026-12-08 10:33:26','2026-12-08 10:33:26'),(2,'organizer01','$2b$10$IrMGudxBwcIhChCabYgrNe6htzhjYmpIg4wLiYLsD9dUGgSb1/ze6','organizer01@iteventhub.local','Nguyễn Văn An',NULL,'ORGANIZER','ACTIVE','2026-12-08 10:33:26','2026-12-08 10:33:26'),(3,'organizer02','$2b$10$YFrNp.bENdpBwXC1/sRaQ.8JczhTQB.faU57mWpC.8TRS6Jm2zfsK','organizer02@iteventhub.local','Trần Thị Bình',NULL,'ORGANIZER','ACTIVE','2026-12-08 10:33:26','2026-12-08 10:33:26'),(4,'student01','$2b$10$SDoPYGFjE45hqwFA79gl5es9OHIdryOJZGTKyeD.k23dN2XGVFKMO','student01@student.iteventhub.local','Nguyễn Minh Anh',NULL,'STUDENT','ACTIVE','2026-12-08 10:33:26','2026-12-08 10:33:26'),(5,'student02','$2b$10$BYPQ7/N/FuiEuNCgBVbKS.DcWC03Y26KO11Ju7r3YE6HLXtdEviC2','student02@student.iteventhub.local','Trần Hoàng Nam',NULL,'STUDENT','ACTIVE','2026-12-08 10:33:26','2026-12-08 10:33:26'),(6,'student03','$2b$10$z7PAlJl5511vN3tk6pwSGO2gUDxHtSrW0UGPPf1tB2Jtl9VEFjrw.','student03@student.iteventhub.local','Lê Thu Hà',NULL,'STUDENT','ACTIVE','2026-12-08 10:33:26','2026-12-08 10:33:26'),(7,'student04','$2b$10$5OvmdZUCtvjKDzWolN71yOaunPeR/hm/sdmTeEOs.zQ.fqqYBFsVG','student04@student.iteventhub.local','Phạm Đức Long',NULL,'STUDENT','ACTIVE','2026-12-08 10:33:26','2026-12-08 10:33:26'),(8,'student05','$2b$10$QdURVNqRHszZLsag6UKx6ehtlU.XE/uhD1PysskET.cGssJnc76X.','student05@student.iteventhub.local','Đỗ Khánh Linh',NULL,'STUDENT','ACTIVE','2026-12-08 10:33:27','2026-12-08 10:33:27'),(9,'Thanh Thủy','$2b$10$8edkEr9f8z3f9LPM4f50W.fwDJyQgbqHsITO4/FAfWP/rdnE3yt9C','tn02022020@gmail.com','Nguyễn Thị Thanh Thuỷ','0868182838','STUDENT','ACTIVE','2026-12-08 19:58:05','2026-12-08 19:58:05');
/*!40000 ALTER TABLE `users` ENABLE KEYS */;
UNLOCK TABLES;
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-08 20:54:49
