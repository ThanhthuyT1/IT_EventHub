
const jwt = require("jsonwebtoken");

// ======================================
// XÁC THỰC JWT
// ======================================
const authenticateToken = (req, res, next) => {
    // Lấy token từ Header Authorization
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
        return res.status(401).json({
            success: false,
            message: "Bạn chưa đăng nhập hoặc thiếu token."
        });
    }

    const token = authHeader.split(" ")[1];

    if (!token) {
        return res.status(401).json({
            success: false,
            message: "Token không hợp lệ."
        });
    }

    // Kiểm tra token
    jwt.verify(token, process.env.JWT_SECRET, (error, decoded) => {
        if (error) {
            return res.status(403).json({
                success: false,
                message: "Token không hợp lệ hoặc đã hết hạn."
            });
        }

        // Lưu thông tin người dùng vào request
        req.user = decoded;

        next();
    });
};

// ======================================
// PHÂN QUYỀN THEO VAI TRÒ
// ======================================
const authorizeRoles = (...allowedRoles) => {
    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: "Vui lòng đăng nhập."
            });
        }

        if (!allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: "Bạn không có quyền thực hiện chức năng này."
            });
        }

        next();
    };
};

module.exports = {
    authenticateToken,
    authorizeRoles
};
