const db = require("../../config/database");

const getUserId = (req) => Number(req.user?.user_id || req.user?.id);

const sendError = (res, status, message) => res.status(status).json({
    success: false,
    message
});

// Lấy danh sách thông báo của chính sinh viên đang đăng nhập.
const getNotifications = async (req, res) => {
    try {
        const userId = getUserId(req);
        if (!Number.isInteger(userId) || userId <= 0) {
            return sendError(res, 401, "Không xác định được tài khoản đăng nhập.");
        }

        const unreadOnly = String(req.query.unread || "") === "1";
        const limit = Math.min(Math.max(Number(req.query.limit) || 50, 1), 100);
        const offset = Math.max(Number(req.query.offset) || 0, 0);
        const where = unreadOnly ? "AND n.is_read = 0" : "";

        const [rows] = await db.query(
            `SELECT n.notification_id, n.event_id, n.notification_type,
                    n.title, n.content, n.is_read, n.created_at, n.read_at,
                    e.event_name
             FROM notifications n
             LEFT JOIN events e ON e.event_id = n.event_id
             WHERE n.user_id = ? ${where}
             ORDER BY n.created_at DESC, n.notification_id DESC
             LIMIT ? OFFSET ?`,
            [userId, limit, offset]
        );

        const [[counts]] = await db.query(
            `SELECT COUNT(*) AS total,
                    SUM(CASE WHEN is_read = 0 THEN 1 ELSE 0 END) AS unread
             FROM notifications WHERE user_id = ?`,
            [userId]
        );

        return res.json({
            success: true,
            data: rows,
            summary: {
                total: Number(counts.total || 0),
                unread: Number(counts.unread || 0)
            },
            pagination: { limit, offset }
        });
    } catch (error) {
        console.error("Lỗi lấy thông báo sinh viên:", error);
        return sendError(res, 500, "Không thể tải danh sách thông báo.");
    }
};

// Xem chi tiết thông báo và tự động đánh dấu đã đọc.
const getNotificationDetail = async (req, res) => {
    try {
        const userId = getUserId(req);
        const notificationId = Number(req.params.notificationId);
        if (!Number.isInteger(userId) || userId <= 0) return sendError(res, 401, "Không xác định được tài khoản đăng nhập.");
        if (!Number.isInteger(notificationId) || notificationId <= 0) return sendError(res, 400, "Thông báo không hợp lệ.");

        const [result] = await db.query(
            `UPDATE notifications SET is_read = 1, read_at = COALESCE(read_at, NOW())
             WHERE notification_id = ? AND user_id = ?`,
            [notificationId, userId]
        );
        if (result.affectedRows === 0) {
            const [exists] = await db.query(
                "SELECT notification_id FROM notifications WHERE notification_id = ? AND user_id = ?",
                [notificationId, userId]
            );
            if (!exists.length) return sendError(res, 404, "Không tìm thấy thông báo.");
        }

        const [rows] = await db.query(
            `SELECT n.notification_id, n.event_id, n.notification_type,
                    n.title, n.content, n.is_read, n.created_at, n.read_at,
                    e.event_name, e.start_time, e.location
             FROM notifications n
             LEFT JOIN events e ON e.event_id = n.event_id
             WHERE n.notification_id = ? AND n.user_id = ? LIMIT 1`,
            [notificationId, userId]
        );

        return res.json({ success: true, data: rows[0] });
    } catch (error) {
        console.error("Lỗi xem chi tiết thông báo:", error);
        return sendError(res, 500, "Không thể tải chi tiết thông báo.");
    }
};

// Đánh dấu một thông báo đã đọc.
const markAsRead = async (req, res) => {
    try {
        const userId = getUserId(req);
        const notificationId = Number(req.params.notificationId);
        if (!Number.isInteger(userId) || userId <= 0) return sendError(res, 401, "Không xác định được tài khoản đăng nhập.");
        if (!Number.isInteger(notificationId) || notificationId <= 0) return sendError(res, 400, "Thông báo không hợp lệ.");

        const [result] = await db.query(
            `UPDATE notifications SET is_read = 1, read_at = COALESCE(read_at, NOW())
             WHERE notification_id = ? AND user_id = ?`,
            [notificationId, userId]
        );
        if (!result.affectedRows) {
            const [rows] = await db.query(
                "SELECT notification_id FROM notifications WHERE notification_id = ? AND user_id = ?",
                [notificationId, userId]
            );
            if (!rows.length) return sendError(res, 404, "Không tìm thấy thông báo.");
        }
        return res.json({ success: true, message: "Đã đánh dấu thông báo đã đọc." });
    } catch (error) {
        console.error("Lỗi đánh dấu thông báo:", error);
        return sendError(res, 500, "Không thể cập nhật trạng thái thông báo.");
    }
};

// Đánh dấu tất cả thông báo của sinh viên đã đọc.
const markAllAsRead = async (req, res) => {
    try {
        const userId = getUserId(req);
        if (!Number.isInteger(userId) || userId <= 0) return sendError(res, 401, "Không xác định được tài khoản đăng nhập.");
        const [result] = await db.query(
            `UPDATE notifications SET is_read = 1, read_at = COALESCE(read_at, NOW())
             WHERE user_id = ? AND is_read = 0`,
            [userId]
        );
        return res.json({ success: true, message: `Đã đánh dấu ${result.affectedRows} thông báo đã đọc.` });
    } catch (error) {
        console.error("Lỗi đánh dấu tất cả thông báo:", error);
        return sendError(res, 500, "Không thể cập nhật danh sách thông báo.");
    }
};

module.exports = { getNotifications, getNotificationDetail, markAsRead, markAllAsRead };
