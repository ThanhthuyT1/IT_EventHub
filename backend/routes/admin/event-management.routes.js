
const express = require("express");
const router = express.Router();

const {
    getAllEvents,
    getEventDetail,
    approveEvent,
    rejectEvent,
    lockEvent,
    unlockEvent
} = require("../../controllers/admin/event-management.controller");

const {
    authenticateToken,
    authorizeRoles
} = require("../../middlewares/auth.middleware");

// Tất cả API chỉ dành cho Admin
router.use(authenticateToken, authorizeRoles("ADMIN"));

// A03 - Quản lý sự kiện
router.get("/", getAllEvents);

// Lưu ý: đặt các route cụ thể trước route có tham số
router.get("/:eventId", getEventDetail);

router.patch("/:eventId/approve", approveEvent);
router.patch("/:eventId/reject", rejectEvent);

router.patch("/:eventId/lock", lockEvent);
router.patch("/:eventId/unlock", unlockEvent);

module.exports = router;
