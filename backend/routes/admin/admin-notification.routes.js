const express = require("express");
const router = express.Router();

const {
    getReceivedNotifications,
    getSentNotifications,
    getOrganizers,
    sendNotificationToOrganizers,
    markNotificationRead,
    markAllNotificationsRead
} = require("../../controllers/admin/admin-notification.controller");

const { authenticateToken, authorizeRoles } = require("../../middlewares/auth.middleware");

router.use(authenticateToken, authorizeRoles("ADMIN"));

router.get("/organizers", getOrganizers);
router.get("/sent", getSentNotifications);
router.get("/", getReceivedNotifications);
router.post("/send", sendNotificationToOrganizers);
router.patch("/read-all", markAllNotificationsRead);
router.patch("/:notificationId/read", markNotificationRead);

module.exports = router;
