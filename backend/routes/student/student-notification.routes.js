const express = require("express");
const router = express.Router();
const { authenticateToken, authorizeRoles } = require("../../middlewares/auth.middleware");
const controller = require("../../controllers/student/student-notification.controller");

router.use(authenticateToken, authorizeRoles("STUDENT"));
router.get("/", controller.getNotifications);
router.patch("/read-all", controller.markAllAsRead);
router.get("/:notificationId", controller.getNotificationDetail);
router.patch("/:notificationId/read", controller.markAsRead);

module.exports = router;
