const pool = require("../../config/database");

// Sinh viên chỉ được truy cập vé gắn với hồ sơ của chính tài khoản đang đăng nhập.
exports.getMyTickets = async (req, res) => {
    try {
        const [students] = await pool.execute(
            `SELECT s.student_id, s.student_code, s.class_name,
                    u.full_name, u.email, u.phone
             FROM students s
             INNER JOIN users u ON u.user_id = s.user_id
             WHERE s.user_id = ? AND u.role = 'STUDENT'
             LIMIT 1`,
            [req.user.user_id]
        );

        if (!students.length) {
            return res.status(404).json({
                success: false,
                message: "Không tìm thấy hồ sơ sinh viên."
            });
        }

        const student = students[0];
        const [rows] = await pool.execute(
            `SELECT
                r.registration_id, r.status AS registration_status,
                r.registered_at, r.cancelled_at,
                e.event_id, e.event_name, e.description, e.banner_url,
                e.location, e.start_time, e.end_time, e.status AS event_status,
                c.category_name, o.organization_name,
                t.ticket_id, t.ticket_code, t.qr_token,
                t.status AS ticket_status, t.issued_at,
                a.attendance_id, a.checked_in_at, a.checkin_method,
                checker.full_name AS checked_in_by_name
             FROM registrations r
             INNER JOIN events e ON e.event_id = r.event_id
             LEFT JOIN categories c ON c.category_id = e.category_id
             LEFT JOIN organizations o ON o.organization_id = e.organization_id
             LEFT JOIN tickets t ON t.registration_id = r.registration_id
             LEFT JOIN attendances a ON a.ticket_id = t.ticket_id
             LEFT JOIN users checker ON checker.user_id = a.checked_in_by
             WHERE r.student_id = ?
             ORDER BY e.start_time DESC, r.registered_at DESC`,
            [student.student_id]
        );

        const data = rows.map(row => ({
            ...row,
            attendance_status: row.attendance_id ? "CHECKED_IN" : "NOT_CHECKED_IN",
            can_show_qr: Boolean(row.ticket_id && row.ticket_status === "ACTIVE"
                && row.registration_status === "CONFIRMED" && !row.attendance_id)
        }));

        return res.json({ success: true, data: { student, tickets: data } });
    } catch (error) {
        console.error("getMyStudentTickets:", error);
        return res.status(500).json({
            success: false,
            message: "Không thể tải vé điện tử và lịch sử tham gia."
        });
    }
};
