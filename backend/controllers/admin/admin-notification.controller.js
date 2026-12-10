const db = require("../../config/database");

const getAdminId = (req) => req.user?.user_id || req.user?.id;

const getReceivedNotifications = async (req, res) => {
    try {
        const adminId = getAdminId(req);
        const status = req.query.status || "ALL";
        const conditions = ["n.user_id = ?", "n.sender_id IS NULL OR n.sender_id <> ?"];
        const params = [adminId, adminId];

        if (status === "UNREAD") conditions.push("n.is_read = 0");
        if (status === "READ") conditions.push("n.is_read = 1");

        const [rows] = await db.query(
            `SELECT n.notification_id, n.user_id, n.sender_id, n.event_id,
                    n.notification_type, n.title, n.content, n.is_read,
                    n.created_at, n.read_at,
                    sender.full_name AS sender_name,
                    e.event_name
             FROM notifications n
             LEFT JOIN users sender ON sender.user_id = n.sender_id
             LEFT JOIN events e ON e.event_id = n.event_id
             WHERE n.user_id = ? AND (n.sender_id IS NULL OR n.sender_id <> ?)
             ${status === "UNREAD" ? "AND n.is_read = 0" : ""}
             ${status === "READ" ? "AND n.is_read = 1" : ""}
             ORDER BY n.created_at DESC, n.notification_id DESC`,
            params
        );

        const [[summary]] = await db.query(
            `SELECT COUNT(*) AS total,
                    SUM(is_read = 0) AS unread,
                    SUM(is_read = 1) AS read_count
             FROM notifications
             WHERE user_id = ? AND (sender_id IS NULL OR sender_id <> ?)`,
            [adminId, adminId]
        );

        return res.json({
            success: true,
            data: {
                notifications: rows,
                summary: {
                    total: Number(summary.total || 0),
                    unread: Number(summary.unread || 0),
                    read: Number(summary.read_count || 0)
                }
            }
        });
    } catch (error) {
        console.error("getReceivedNotifications:", error);
        return res.status(500).json({ success: false, message: "Không thể tải thông báo nhận được." });
    }
};

const getSentNotifications = async (req, res) => {
    try {
        const adminId = getAdminId(req);
        const [rows] = await db.query(
            `SELECT n.notification_id, n.user_id AS recipient_id,
                    recipient.full_name AS recipient_name,
                    recipient.username AS recipient_username,
                    n.title, n.content, n.notification_type, n.is_read,
                    n.created_at, n.read_at, n.event_id
             FROM notifications n
             JOIN users recipient ON recipient.user_id = n.user_id
             WHERE n.sender_id = ?
             ORDER BY n.created_at DESC, n.notification_id DESC`,
            [adminId]
        );

        const summary = rows.reduce((result, item) => {
            result.total += 1;
            if (Number(item.is_read) === 1) result.read += 1;
            else result.unread += 1;
            return result;
        }, { total: 0, read: 0, unread: 0 });

        return res.json({ success: true, data: { notifications: rows, summary } });
    } catch (error) {
        console.error("getSentNotifications:", error);
        return res.status(500).json({ success: false, message: "Không thể tải lịch sử gửi." });
    }
};

const getOrganizers = async (req, res) => {
    try {
        const [rows] = await db.query(
            `SELECT user_id, username, full_name, email
             FROM users
             WHERE role = 'ORGANIZER' AND status = 'ACTIVE'
             ORDER BY full_name ASC`
        );
        return res.json({ success: true, data: rows });
    } catch (error) {
        console.error("getOrganizers:", error);
        return res.status(500).json({ success: false, message: "Không thể tải danh sách Organizer." });
    }
};

const sendNotificationToOrganizers = async (req, res) => {
    const connection = await db.getConnection();
    try {
        const adminId = getAdminId(req);
        const { title, content, recipientType, recipientIds = [] } = req.body;

        if (!title?.trim() || !content?.trim()) {
            return res.status(400).json({ success: false, message: "Vui lòng nhập tiêu đề và nội dung." });
        }
        if (title.trim().length > 200) {
            return res.status(400).json({ success: false, message: "Tiêu đề không được vượt quá 200 ký tự." });
        }

        let organizers;
        if (recipientType === "ALL") {
            [organizers] = await connection.query(
                `SELECT user_id FROM users WHERE role = 'ORGANIZER' AND status = 'ACTIVE'`
            );
        } else {
            if (!Array.isArray(recipientIds) || recipientIds.length === 0) {
                return res.status(400).json({ success: false, message: "Hãy chọn ít nhất một Organizer." });
            }
            const ids = [...new Set(recipientIds.map(Number).filter(Number.isInteger))];
            if (!ids.length) {
                return res.status(400).json({ success: false, message: "Danh sách Organizer không hợp lệ." });
            }
            const placeholders = ids.map(() => "?").join(",");
            [organizers] = await connection.query(
                `SELECT user_id FROM users
                 WHERE role = 'ORGANIZER' AND status = 'ACTIVE'
                 AND user_id IN (${placeholders})`,
                ids
            );
        }

        if (!organizers.length) {
            return res.status(400).json({ success: false, message: "Không tìm thấy Organizer đang hoạt động để gửi." });
        }

        await connection.beginTransaction();
        const values = organizers.map((organizer) => [
            organizer.user_id,
            adminId,
            "GENERAL",
            title.trim(),
            content.trim()
        ]);

        await connection.query(
            `INSERT INTO notifications
                (user_id, sender_id, notification_type, title, content)
             VALUES ?`,
            [values]
        );

        await connection.commit();
        return res.status(201).json({
            success: true,
            message: `Đã gửi thông báo đến ${organizers.length} Organizer.`,
            data: { recipientCount: organizers.length }
        });
    } catch (error) {
        await connection.rollback();
        console.error("sendNotificationToOrganizers:", error);
        return res.status(500).json({ success: false, message: "Gửi thông báo thất bại." });
    } finally {
        connection.release();
    }
};

const markNotificationRead = async (req, res) => {
    try {
        const adminId = getAdminId(req);
        const [result] = await db.query(
            `UPDATE notifications
             SET is_read = 1, read_at = COALESCE(read_at, NOW())
             WHERE notification_id = ? AND user_id = ?`,
            [req.params.notificationId, adminId]
        );
        if (!result.affectedRows) {
            const [rows] = await db.query(
                `SELECT notification_id FROM notifications WHERE notification_id = ? AND user_id = ?`,
                [req.params.notificationId, adminId]
            );
            if (!rows.length) return res.status(404).json({ success: false, message: "Không tìm thấy thông báo." });
        }
        return res.json({ success: true, message: "Đã đánh dấu đã đọc." });
    } catch (error) {
        console.error("markNotificationRead:", error);
        return res.status(500).json({ success: false, message: "Không thể cập nhật thông báo." });
    }
};

const markAllNotificationsRead = async (req, res) => {
    try {
        await db.query(
            `UPDATE notifications SET is_read = 1, read_at = COALESCE(read_at, NOW())
             WHERE user_id = ? AND is_read = 0`,
            [getAdminId(req)]
        );
        return res.json({ success: true, message: "Đã đánh dấu tất cả đã đọc." });
    } catch (error) {
        console.error("markAllNotificationsRead:", error);
        return res.status(500).json({ success: false, message: "Không thể cập nhật thông báo." });
    }
};

module.exports = {
    getReceivedNotifications,
    getSentNotifications,
    getOrganizers,
    sendNotificationToOrganizers,
    markNotificationRead,
    markAllNotificationsRead
};
