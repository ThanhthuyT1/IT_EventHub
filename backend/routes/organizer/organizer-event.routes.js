const express = require("express");
const router = express.Router();
const { authenticateToken, authorizeRoles } = require("../../middlewares/auth.middleware");
const {
    getEvents, getCategories, getEventDetail, createEvent,
    updateEvent, submitForApproval, toggleRegistration
} = require("../../controllers/organizer/organizer-event.controller");

router.use(authenticateToken, authorizeRoles("ORGANIZER"));
router.get("/categories", getCategories);
router.get("/", getEvents);
router.post("/", createEvent);
router.get("/:eventId", getEventDetail);
router.put("/:eventId", updateEvent);
router.patch("/:eventId/submit", submitForApproval);
router.patch("/:eventId/registration", toggleRegistration);
module.exports = router;
