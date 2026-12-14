const pool = require("../../config/database");

const getStudentContext = async (userId) => {
    const [rows] = await pool.execute(
        `SELECT
            u.user_id, u.username, u.email, u.full_name, u.phone,
            u.role, u.status, u.must_change_password,
            s.student_id, s.student_code, s.class_name, s.course_year,
            s.major, s.study_status
         FROM users u
         INNER JOIN students s ON s.user_id = u.user_id
         WHERE u.user_id = ? AND u.role = 'STUDENT'
         LIMIT 1`,
        [userId]
    );
    return rows[0] || null;
};

const getDashboard = async (req, res) => {
    try {
        const student = await getStudentContext(req.user.user_id);
        if (!student) return res.status(404).json({ success: false, message: "Không tìm thấy hồ sơ sinh viên." });

        const [statsRows] = await pool.execute(
            `SELECT
                COUNT(DISTINCT CASE WHEN r.status IN ('PENDING','CONFIRMED') THEN r.registration_id END) AS registeredEvents,
                COUNT(DISTINCT CASE WHEN a.attendance_id IS NOT NULL THEN r.registration_id END) AS attendedEvents,
                COUNT(DISTINCT CASE WHEN r.status = 'CONFIRMED' AND e.start_time >= NOW() THEN r.registration_id END) AS upcomingEvents,
                COUNT(DISTINCT CASE WHEN t.status = 'ACTIVE' THEN t.ticket_id END) AS activeTickets
             FROM registrations r
             INNER JOIN events e ON e.event_id = r.event_id
             LEFT JOIN tickets t ON t.registration_id = r.registration_id
             LEFT JOIN attendances a ON a.ticket_id = t.ticket_id
             WHERE r.student_id = ?`,
            [student.student_id]
        );

        const [recentEvents] = await pool.execute(
            `SELECT e.event_id, e.event_name, e.start_time, e.end_time, e.location,
                    e.status AS event_status, r.status AS registration_status,
                    t.ticket_code, a.checked_in_at
             FROM registrations r
             INNER JOIN events e ON e.event_id = r.event_id
             LEFT JOIN tickets t ON t.registration_id = r.registration_id
             LEFT JOIN attendances a ON a.ticket_id = t.ticket_id
             WHERE r.student_id = ?
             ORDER BY r.registered_at DESC
             LIMIT 5`,
            [student.student_id]
        );

        return res.json({
            success: true,
            data: {
                student,
                statistics: statsRows[0] || {},
                recentEvents
            }
        });
    } catch (error) {
        console.error("getDashboard student:", error);
        return res.status(500).json({ success: false, message: "Không thể tải tổng quan sinh viên." });
    }
};

module.exports = { getDashboard };
