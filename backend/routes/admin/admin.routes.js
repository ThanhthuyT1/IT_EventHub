
const express = require("express");
const router = express.Router();

const {
    getDashboardStats
} = require("../../controllers/admin/admin.controller");

const {
    authenticateToken,
    authorizeRoles
} = require("../../middlewares/auth.middleware");

// A01 - Dashboard Admin
router.get(
    "/dashboard",
    authenticateToken,
    authorizeRoles("ADMIN"),
    getDashboardStats
);

module.exports = router;
