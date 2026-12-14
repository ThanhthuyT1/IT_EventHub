const express = require("express");
const router = express.Router();
const { authenticateToken, authorizeRoles } = require("../../middlewares/auth.middleware");
const controller = require("../../controllers/student/student-ticket.controller");

router.use(authenticateToken, authorizeRoles("STUDENT"));
router.get("/tickets", controller.getMyTickets);

module.exports = router;
