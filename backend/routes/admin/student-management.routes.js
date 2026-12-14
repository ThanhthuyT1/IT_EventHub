const express = require("express");
const router = express.Router();

const {
    getStudents,
    getAllStudents,
    getRegistrationEvents,
    getStudentDetail,
    updateStudentAccountStatus
} = require("../../controllers/admin/student-management.controller");

const {
    authenticateToken,
    authorizeRoles
} = require("../../middlewares/auth.middleware");

// Tất cả API trong router này chỉ dành cho ADMIN
router.use(authenticateToken, authorizeRoles("ADMIN"));

// Route cố định đặt trước /:studentId
router.get("/events", getRegistrationEvents);
router.get("/all", getAllStudents);

// Danh sách sinh viên đã đăng ký sự kiện (có phân trang)
router.get("/", getStudents);

// Khóa / mở khóa tài khoản sinh viên
router.patch("/:studentId/status", updateStudentAccountStatus);

// Chi tiết sinh viên và lịch sử đăng ký
router.get("/:studentId", getStudentDetail);

module.exports = router;
