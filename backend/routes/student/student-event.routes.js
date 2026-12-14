const express = require("express");
const router = express.Router();
const { authenticateToken, authorizeRoles } = require("../../middlewares/auth.middleware");
const controller = require("../../controllers/student/student-event.controller");

router.use(authenticateToken, authorizeRoles("STUDENT"));
router.get("/events/my-registrations", controller.getMyEventRegistrations);
router.get("/events/:eventId", controller.getStudentEventDetail);
router.post("/events/:eventId/register", controller.registerStudentEvent);
router.delete("/events/:eventId/register", controller.cancelStudentRegistration);
router.get("/events", controller.getStudentEvents);

module.exports = router;
