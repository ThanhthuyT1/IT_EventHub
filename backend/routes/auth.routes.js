
const express = require("express");
const router = express.Router();

const {
    login,
    getCurrentUser
} = require("../controllers/auth.controller");

const {
    authenticateToken
} = require("../middlewares/auth.middleware");

// Đăng nhập chung cho ADMIN, ORGANIZER, STUDENT
router.post("/login", login);

// Lấy thông tin người dùng hiện tại
router.get("/me", authenticateToken, getCurrentUser);

module.exports = router;
