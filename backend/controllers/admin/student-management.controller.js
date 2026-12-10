
const db = require("../../config/database");

// GET /api/admin/students
// Chỉ lấy sinh viên đã đăng ký sự kiện
const getStudents = async (req, res) => {
    try {
        const { keyword = "", className = "", eventId = "" } = req.query;

        const searchKeyword = `%${keyword.trim()}%`;

        const params = [
            searchKeyword,
            searchKeyword,
            searchKeyword,
            searchKeyword,
            className,
            eventId
        ];

        const [students] = await db.query(
            `
            SELECT
                s.student_id,
                s.student_code,
                s.class_name,
                s.course_year,
                s.major,

                u.user_id,
                u.username,
                u.full_name,
                u.email,
                u.phone,
                u.created_at,

                COUNT(DISTINCT r.registration_id) AS registration_count,
                MAX(r.registered_at) AS latest_registered_at,

                GROUP_CONCAT(
                    DISTINCT e.event_name
                    ORDER BY e.event_name
                    SEPARATOR '|||'
                ) AS event_names

            FROM students s

            INNER JOIN users u
                ON s.user_id = u.user_id

            INNER JOIN registrations r
                ON s.student_id = r.student_id

            INNER JOIN events e
                ON r.event_id = e.event_id

            WHERE
                u.role = 'STUDENT'
                AND r.status IN ('PENDING', 'CONFIRMED')

                AND (
                    ? = '%%'
                    OR s.student_code LIKE ?
                    OR u.full_name LIKE ?
                    OR u.email LIKE ?
                    OR u.username LIKE ?
                )

                AND (? = '' OR s.class_name = ?)

                AND (
                    ? = ''
                    OR EXISTS (
                        SELECT 1
                        FROM registrations rf
                        WHERE rf.student_id = s.student_id
                          AND rf.event_id = ?
                          AND rf.status IN ('PENDING', 'CONFIRMED')
                    )
                )

            GROUP BY
                s.student_id,
                s.student_code,
                s.class_name,
                s.course_year,
                s.major,
                u.user_id,
                u.username,
                u.full_name,
                u.email,
                u.phone,
                u.created_at

            ORDER BY latest_registered_at DESC
            `,
            [
                searchKeyword,
                searchKeyword,
                searchKeyword,
                searchKeyword,
                searchKeyword,
                className,
                className,
                eventId,
                eventId
            ]
        );

        return res.status(200).json({
            success: true,
            message: "Lấy danh sách sinh viên đã đăng ký sự kiện thành công.",
            data: students
        });

    } catch (error) {
        console.error("Lỗi lấy danh sách sinh viên:", error);

        return res.status(500).json({
            success: false,
            message: "Không thể lấy danh sách sinh viên."
        });
    }
};


// GET /api/admin/students/events
// Lấy danh sách sự kiện để Admin lọc
const getRegistrationEvents = async (req, res) => {
    try {
        const [events] = await db.query(`
            SELECT DISTINCT
                e.event_id,
                e.event_name
            FROM events e
            INNER JOIN registrations r
                ON e.event_id = r.event_id
            WHERE r.status IN ('PENDING', 'CONFIRMED')
            ORDER BY e.event_name ASC
        `);

        return res.status(200).json({
            success: true,
            message: "Lấy danh sách sự kiện thành công.",
            data: events
        });

    } catch (error) {
        console.error("Lỗi lấy danh sách sự kiện:", error);

        return res.status(500).json({
            success: false,
            message: "Không thể lấy danh sách sự kiện."
        });
    }
};


// GET /api/admin/students/:studentId
// Xem thông tin và các lượt đăng ký của một sinh viên
const getStudentDetail = async (req, res) => {
    try {
        const { studentId } = req.params;

        const [students] = await db.query(
            `
            SELECT
                s.student_id,
                s.student_code,
                s.class_name,
                s.course_year,
                s.major,
                u.user_id,
                u.username,
                u.full_name,
                u.email,
                u.phone,
                u.created_at
            FROM students s
            INNER JOIN users u ON s.user_id = u.user_id
            WHERE s.student_id = ?
              AND u.role = 'STUDENT'
            `,
            [studentId]
        );

        if (students.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Không tìm thấy sinh viên."
            });
        }

        const [registrations] = await db.query(
            `
            SELECT
                r.registration_id,
                r.status AS registration_status,
                r.registered_at,
                r.cancelled_at,
                e.event_id,
                e.event_name,
                e.location,
                e.start_time,
                e.end_time
            FROM registrations r
            INNER JOIN events e ON r.event_id = e.event_id
            WHERE r.student_id = ?
            ORDER BY r.registered_at DESC
            `,
            [studentId]
        );

        return res.status(200).json({
            success: true,
            message: "Lấy thông tin sinh viên thành công.",
            data: {
                ...students[0],
                registrations
            }
        });

    } catch (error) {
        console.error("Lỗi lấy chi tiết sinh viên:", error);

        return res.status(500).json({
            success: false,
            message: "Không thể lấy thông tin sinh viên."
        });
    }
};


module.exports = {
    getStudents,
    getRegistrationEvents,
    getStudentDetail
};
