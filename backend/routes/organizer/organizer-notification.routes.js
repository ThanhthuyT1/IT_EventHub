const express = require("express");
const router = express.Router();

const {
    getReceivedNotifications,
    getSentNotifications,
    getMyEvents,
    getEventRecipients,
    sendNotification,
    markNotificationRead,
    markAllNotificationsRead
} = require("../../controllers/organizer/organizer-notification.controller");

const { authenticateToken, authorizeRoles } = require("../../middlewares/auth.middleware");

router.use(authenticateToken, authorizeRoles("ORGANIZER"));

router.get("/events", getMyEvents);
router.get("/events/:eventId/recipients", getEventRecipients);
router.get("/sent", getSentNotifications);
router.get("/", getReceivedNotifications);
router.post("/send", sendNotification);
router.patch("/read-all", markAllNotificationsRead);
router.patch("/:notificationId/read", markNotificationRead);

module.exports = router;
