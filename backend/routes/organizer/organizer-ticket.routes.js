const express = require("express");
const router = express.Router();
const { authenticateToken, authorizeRoles } = require("../../middlewares/auth.middleware");
const controller = require("../../controllers/organizer/organizer-ticket.controller");

router.use(authenticateToken, authorizeRoles("ORGANIZER"));
router.get("/events", controller.getEvents);
router.get("/events/:eventId", controller.getEventTickets);
router.post("/events/:eventId/generate", controller.generateTickets);
router.post("/events/:eventId/check-in", controller.checkInByQr);

module.exports = router;
