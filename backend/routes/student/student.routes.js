const express = require("express");
const router = express.Router();
const { authenticateToken, authorizeRoles } = require("../../middlewares/auth.middleware");
const controller = require("../../controllers/student/student.controller");

router.use(authenticateToken, authorizeRoles("STUDENT"));
router.get("/dashboard", controller.getDashboard);

module.exports = router;
