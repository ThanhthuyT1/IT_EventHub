const db = require("../../config/database");

const getUserId = (req) => Number(req.user?.user_id || req.user?.id);

const getReceivedNotifications = async (req, res) => {
    try {
        const userId = getUserId(req);
        const status = ["ALL", "READ", "UNREAD"].includes(req.query.status)
            ? req.query.status : "ALL";
        const conditions = ["n.user_id = ?", "(n.sender_id IS NULL OR n.sender_id <> ?)"];
        const params = [userId, userId];

        if (status === "READ") conditions.push("n.is_read = 1");
        if (status === "UNREAD") conditions.push("n.is_read = 0");

        const [notifications] = await db.query(
            `SELECT n.notification_id, n.sender_id, n.event_id,
                    n.notification_type, n.title, n.content, n.is_read,
                    n.created_at, n.read_at, sender.full_name AS sender_name,
                    e.event_name
             FROM notifications n
             LEFT JOIN users sender ON sender.user_id = n.sender_id
             LEFT JOIN events e ON e.event_id = n.event_id
             WHERE ${conditions.join(" AND ")}
             ORDER BY n.created_at DESC, n.notification_id DESC`,
            params
        );

        const [[summary]] = await db.query(
            `SELECT COUNT(*) AS total,
                    COALESCE(SUM(is_read = 0), 0) AS unread,
                    COALESCE(SUM(is_read = 1), 0) AS read_count
             FROM notifications n
             WHERE n.user_id = ? AND (n.sender_id IS NULL OR n.sender_id <> ?)`,
            [userId, userId]
        );

        return res.json({
            success: true,
            data: {
                notifications,
                summary: {
                    total: Number(summary.total || 0),
                    unread: Number(summary.unread || 0),
                    read: Number(summary.read_count || 0)
                }
            }
        });
    } catch (error) {
        console.error("getReceivedNotifications:", error);
        return res.status(500).json({ success: false, message: "Không thể tải thông báo." });
    }
};

const getSentNotifications = async (req, res) => {
    try {
        const userId = getUserId(req);
        const [notifications] = await db.query(
            `SELECT n.notification_id, n.user_id AS recipient_id,
                    recipient.full_name AS recipient_name,
                    recipient.username AS recipient_username,
                    n.event_id, e.event_name, n.title, n.content,
                    n.notification_type, n.is_read, n.created_at, n.read_at
             FROM notifications n
             JOIN users recipient ON recipient.user_id = n.user_id
             LEFT JOIN events e ON e.event_id = n.event_id
             WHERE n.sender_id = ?
             ORDER BY n.created_at DESC, n.notification_id DESC`,
            [userId]
        );
        const summary = notifications.reduce((s, n) => {
            s.total += 1;
            Number(n.is_read) ? s.read++ : s.unread++;
            return s;
        }, { total: 0, read: 0, unread: 0 });

        return res.json({ success: true, data: { notifications, summary } });
    } catch (error) {
        console.error("getSentNotifications:", error);
        return res.status(500).json({ success: false, message: "Không thể tải lịch sử gửi." });
    }
};

// Chỉ trả về sự kiện được phân công cho Organizer đang đăng nhập.
const getMyEvents = async (req, res) => {
    try {
        const [events] = await db.query(
            `SELECT e.event_id, e.event_name, e.status,
                    COUNT(DISTINCT CASE WHEN r.status <> 'CANCELLED' THEN r.student_id END) AS registered_count
             FROM event_organizers eo
             JOIN events e ON e.event_id = eo.event_id
             LEFT JOIN registrations r ON r.event_id = e.event_id
             WHERE eo.organizer_id = ?
             GROUP BY e.event_id, e.event_name, e.status
             ORDER BY e.start_time DESC, e.event_id DESC`,
            [getUserId(req)]
        );
        return res.json({ success: true, data: events });
    } catch (error) {
        console.error("getMyEvents:", error);
        return res.status(500).json({ success: false, message: "Không thể tải sự kiện được phân công." });
    }
};

const getEventRecipients = async (req, res) => {
    try {
        const userId = getUserId(req);
        const eventId = Number(req.params.eventId);
        const [owned] = await db.query(
            `SELECT event_id FROM event_organizers WHERE event_id = ? AND organizer_id = ?`,
            [eventId, userId]
        );
        if (!owned.length) return res.status(403).json({ success: false, message: "Bạn không có quyền quản lý sự kiện này." });

        const [students] = await db.query(
            `SELECT DISTINCT u.user_id, u.username, u.full_name, u.email,
                    s.student_code, s.class_name
             FROM registrations r
             JOIN students s ON s.student_id = r.student_id
             JOIN users u ON u.user_id = s.user_id
             WHERE r.event_id = ? AND r.status <> 'CANCELLED'
             ORDER BY u.full_name`,
            [eventId]
        );
        return res.json({ success: true, data: students });
    } catch (error) {
        console.error("getEventRecipients:", error);
        return res.status(500).json({ success: false, message: "Không thể tải danh sách sinh viên đăng ký." });
    }
};

const sendNotification = async (req, res) => {
    const connection = await db.getConnection();
    try {
        const userId = getUserId(req);
        const { eventId, title, content, recipientType = "ALL", recipientIds = [] } = req.body;
        const parsedEventId = Number(eventId);

        if (!Number.isInteger(parsedEventId) || parsedEventId <= 0) {
            return res.status(400).json({ success: false, message: "Vui lòng chọn sự kiện." });
        }
        if (!title?.trim() || !content?.trim()) {
            return res.status(400).json({ success: false, message: "Vui lòng nhập tiêu đề và nội dung." });
        }
        if (title.trim().length > 200) {
            return res.status(400).json({ success: false, message: "Tiêu đề không được vượt quá 200 ký tự." });
        }

        const [owned] = await connection.query(
            `SELECT event_id FROM event_organizers WHERE event_id = ? AND organizer_id = ?`,
            [parsedEventId, userId]
        );
        if (!owned.length) {
            return res.status(403).json({ success: false, message: "Bạn không có quyền gửi thông báo cho sự kiện này." });
        }

        let recipients;
        if (recipientType === "ALL") {
            [recipients] = await connection.query(
                `SELECT DISTINCT u.user_id
                 FROM registrations r
                 JOIN students s ON s.student_id = r.student_id
                 JOIN users u ON u.user_id = s.user_id
                 WHERE r.event_id = ? AND r.status <> 'CANCELLED'`,
                [parsedEventId]
            );
        } else if (recipientType === "SELECTED" && Array.isArray(recipientIds) && recipientIds.length) {
            const ids = [...new Set(recipientIds.map(Number).filter((id) => Number.isInteger(id) && id > 0))];
            if (!ids.length) return res.status(400).json({ success: false, message: "Danh sách người nhận không hợp lệ." });
            const placeholders = ids.map(() => "?").join(",");
            [recipients] = await connection.query(
                `SELECT DISTINCT u.user_id
                 FROM registrations r
                 JOIN students s ON s.student_id = r.student_id
                 JOIN users u ON u.user_id = s.user_id
                 WHERE r.event_id = ? AND r.status <> 'CANCELLED'
                   AND u.user_id IN (${placeholders})`,
                [parsedEventId, ...ids]
            );
        } else {
            return res.status(400).json({ success: false, message: "Vui lòng chọn người nhận hợp lệ." });
        }

        if (!recipients.length) {
            return res.status(400).json({ success: false, message: "Sự kiện chưa có sinh viên phù hợp để nhận thông báo." });
        }

        await connection.beginTransaction();
        const values = recipients.map((r) => [
            r.user_id, userId, parsedEventId, "GENERAL", title.trim(), content.trim()
        ]);
        await connection.query(
            `INSERT INTO notifications (user_id, sender_id, event_id, notification_type, title, content)
             VALUES ?`,
            [values]
        );
        await connection.commit();

        return res.status(201).json({
            success: true,
            message: `Đã gửi thông báo đến ${recipients.length} sinh viên.`,
            data: { recipientCount: recipients.length }
        });
    } catch (error) {
        await connection.rollback();
        console.error("sendNotification:", error);
        return res.status(500).json({ success: false, message: "Gửi thông báo thất bại." });
    } finally {
        connection.release();
    }
};

const markNotificationRead = async (req, res) => {
    try {
        const [result] = await db.query(
            `UPDATE notifications SET is_read = 1, read_at = COALESCE(read_at, NOW())
             WHERE notification_id = ? AND user_id = ?`,
            [req.params.notificationId, getUserId(req)]
        );
        if (!result.affectedRows) {
            const [rows] = await db.query(
                `SELECT notification_id FROM notifications WHERE notification_id = ? AND user_id = ?`,
                [req.params.notificationId, getUserId(req)]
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
             WHERE user_id = ? AND is_read = 0
               AND (sender_id IS NULL OR sender_id <> ?)`,
            [getUserId(req), getUserId(req)]
        );
        return res.json({ success: true, message: "Đã đánh dấu tất cả đã đọc." });
    } catch (error) {
        console.error("markAllNotificationsRead:", error);
        return res.status(500).json({ success: false, message: "Không thể cập nhật thông báo." });
    }
};

module.exports = {
    getReceivedNotifications, getSentNotifications, getMyEvents,
    getEventRecipients, sendNotification, markNotificationRead,
    markAllNotificationsRead
};
