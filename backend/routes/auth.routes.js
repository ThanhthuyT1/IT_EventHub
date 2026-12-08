
const express = require("express");
const router = express.Router();

const {
    register,
    login,
    getCurrentUser
} = require("../controllers/auth.controller");

const {
    authenticateToken
} = require("../middlewares/auth.middleware");

// Đăng ký
router.post("/register", register);

// Đăng nhập
router.post("/login", login);

// Lấy thông tin người dùng hiện tại
router.get("/me", authenticateToken, getCurrentUser);

module.exports = router;
