const express = require("express");
const router = express.Router();
const { authenticateToken, authorizeRoles } = require("../../middlewares/auth.middleware");
const { getOrganizerDashboard } = require("../../controllers/organizer/organizer-dashboard.controller");
router.use(authenticateToken, authorizeRoles("ORGANIZER"));
router.get("/dashboard", getOrganizerDashboard);
module.exports = router;
