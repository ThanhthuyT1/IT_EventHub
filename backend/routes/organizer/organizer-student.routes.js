const express = require("express");
const router = express.Router();
const { authenticateToken, authorizeRoles } = require("../../middlewares/auth.middleware");
const {
    getMyEvents,
    getRegisteredStudents,
    getStudentRegistrationDetail,
    exportRegisteredStudents
} = require("../../controllers/organizer/organizer-student.controller");

router.use(authenticateToken, authorizeRoles("ORGANIZER"));
router.get("/events", getMyEvents);
router.get("/export", exportRegisteredStudents);
router.get("/", getRegisteredStudents);
router.get("/:studentId", getStudentRegistrationDetail);
module.exports = router;
