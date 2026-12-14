const express = require("express");
const router = express.Router();
const { authenticateToken, authorizeRoles } = require("../../middlewares/auth.middleware");
const controller = require("../../controllers/student/student-profile.controller");

router.use(authenticateToken, authorizeRoles("STUDENT"));

router.get("/profile", controller.getProfile);
router.put("/profile", controller.updateProfile);
router.put("/change-password", controller.changePassword);

module.exports = router;
