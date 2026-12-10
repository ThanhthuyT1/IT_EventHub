
const express = require("express");
const router = express.Router();

const {
    getStudents,
    getRegistrationEvents,
    getStudentDetail
} = require("../../controllers/admin/student-management.controller");

const {
    authenticateToken,
    authorizeRoles
} = require("../../middlewares/auth.middleware");

// Tất cả API trong router này chỉ dành cho ADMIN
router.use(authenticateToken, authorizeRoles("ADMIN"));

// Danh sách sinh viên đã đăng ký sự kiện
router.get("/", getStudents);

// Danh sách sự kiện phục vụ bộ lọc
router.get("/events", getRegistrationEvents);

// Chi tiết sinh viên và lịch sử đăng ký
router.get("/:studentId", getStudentDetail);

module.exports = router;
