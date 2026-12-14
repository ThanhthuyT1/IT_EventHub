const db = require("../../config/database");

const getPaginationParams = (query) => {
    const requestedPage = Math.max(1, Number.parseInt(query.page, 10) || 1);
    const allowedLimits = [10, 20, 50, 100];
    const requestedLimit = Number.parseInt(query.limit, 10) || 20;
    const limit = allowedLimits.includes(requestedLimit) ? requestedLimit : 20;

    return { requestedPage, limit };
};

// GET /api/admin/students
// Danh sách sinh viên đã đăng ký sự kiện
const getStudents = async (req, res) => {
    try {
        const {
            keyword = "",
            className = "",
            eventId = ""
        } = req.query;

        const { requestedPage, limit } = getPaginationParams(req.query);
        const searchKeyword = `%${String(keyword).trim()}%`;

        const whereSql = `
            WHERE u.role = 'STUDENT'
              AND r.status IN ('PENDING', 'CONFIRMED')
              AND (? = '%%' OR s.student_code LIKE ? OR u.full_name LIKE ?
                   OR u.email LIKE ? OR u.username LIKE ?)
              AND (? = '' OR s.class_name = ?)
              AND (? = '' OR EXISTS (
                    SELECT 1
                    FROM registrations rf
                    WHERE rf.student_id = s.student_id
                      AND rf.event_id = ?
                      AND rf.status IN ('PENDING', 'CONFIRMED')
              ))
        `;

        const filterParams = [
            searchKeyword, searchKeyword, searchKeyword, searchKeyword, searchKeyword,
            className, className, eventId, eventId
        ];

        const [countRows] = await db.query(
            `
            SELECT
                COUNT(DISTINCT s.student_id) AS total,
                COUNT(DISTINCT r.registration_id) AS totalRegistrations
            FROM students s
            INNER JOIN users u ON u.user_id = s.user_id
            INNER JOIN registrations r ON r.student_id = s.student_id
            INNER JOIN events e ON e.event_id = r.event_id
            ${whereSql}
            `,
            filterParams
        );

        const total = Number(countRows[0]?.total || 0);
        const totalRegistrations = Number(countRows[0]?.totalRegistrations || 0);
        const totalPages = Math.ceil(total / limit);
        const page = totalPages > 0 ? Math.min(requestedPage, totalPages) : 1;
        const offset = (page - 1) * limit;

        const [students] = await db.query(
            `
            SELECT
                s.student_id, s.student_code, s.class_name, s.course_year, s.major,
                s.study_status,
                u.user_id, u.username, u.full_name, u.email, u.phone,
                u.status AS account_status, u.created_at,
                COUNT(DISTINCT r.registration_id) AS registration_count,
                MAX(r.registered_at) AS latest_registered_at,
                GROUP_CONCAT(
                    DISTINCT e.event_name
                    ORDER BY e.event_name
                    SEPARATOR '|||'
                ) AS event_names
            FROM students s
            INNER JOIN users u ON u.user_id = s.user_id
            INNER JOIN registrations r ON r.student_id = s.student_id
            INNER JOIN events e ON e.event_id = r.event_id
            ${whereSql}
            GROUP BY
                s.student_id, s.student_code, s.class_name, s.course_year, s.major,
                s.study_status, u.user_id, u.username, u.full_name, u.email, u.phone,
                u.status, u.created_at
            ORDER BY latest_registered_at DESC
            LIMIT ? OFFSET ?
            `,
            [...filterParams, limit, offset]
        );

        return res.status(200).json({
            success: true,
            message: "Lấy danh sách sinh viên đã đăng ký sự kiện thành công.",
            data: students,
            pagination: { page, limit, total, totalPages },
            summary: { total, totalRegistrations }
        });
    } catch (error) {
        console.error("Lỗi lấy danh sách sinh viên:", error);
        return res.status(500).json({
            success: false,
            message: "Không thể lấy danh sách sinh viên."
        });
    }
};

// GET /api/admin/students/all
// Toàn bộ sinh viên, kể cả sinh viên chưa đăng ký sự kiện
const getAllStudents = async (req, res) => {
    try {
        const {
            keyword = "",
            className = "",
            studyStatus = "",
            accountStatus = ""
        } = req.query;

        const { requestedPage, limit } = getPaginationParams(req.query);
        const searchKeyword = `%${String(keyword).trim()}%`;

        const allowedStudyStatuses = [
            "STUDYING", "SUSPENDED", "DROPPED_OUT", "GRADUATED"
        ];
        const allowedAccountStatuses = ["ACTIVE", "LOCKED"];

        if (studyStatus && !allowedStudyStatuses.includes(studyStatus)) {
            return res.status(400).json({
                success: false,
                message: "Trạng thái học tập không hợp lệ."
            });
        }

        if (accountStatus && !allowedAccountStatuses.includes(accountStatus)) {
            return res.status(400).json({
                success: false,
                message: "Trạng thái tài khoản không hợp lệ."
            });
        }

        const whereSql = `
            WHERE u.role = 'STUDENT'
              AND (? = '%%' OR s.student_code LIKE ? OR u.full_name LIKE ?
                   OR u.username LIKE ? OR u.email LIKE ?)
              AND (? = '' OR s.class_name = ?)
              AND (? = '' OR s.study_status = ?)
              AND (? = '' OR u.status = ?)
        `;

        const filterParams = [
            searchKeyword, searchKeyword, searchKeyword, searchKeyword, searchKeyword,
            className, className, studyStatus, studyStatus, accountStatus, accountStatus
        ];

        // Thống kê toàn bộ kết quả phù hợp bộ lọc, không chỉ trang hiện tại
        const [summaryRows] = await db.query(
            `
            SELECT
                COUNT(*) AS total,
                COALESCE(SUM(u.status = 'ACTIVE'), 0) AS active,
                COALESCE(SUM(u.status = 'LOCKED'), 0) AS locked,
                COALESCE(SUM(s.study_status = 'STUDYING'), 0) AS studying
            FROM students s
            INNER JOIN users u ON u.user_id = s.user_id
            ${whereSql}
            `,
            filterParams
        );

        const summary = {
            total: Number(summaryRows[0]?.total || 0),
            active: Number(summaryRows[0]?.active || 0),
            locked: Number(summaryRows[0]?.locked || 0),
            studying: Number(summaryRows[0]?.studying || 0)
        };

        const totalPages = Math.ceil(summary.total / limit);
        const page = totalPages > 0 ? Math.min(requestedPage, totalPages) : 1;
        const offset = (page - 1) * limit;

        const [students] = await db.query(
            `
            SELECT
                s.student_id, s.student_code, s.class_name, s.course_year, s.major,
                s.study_status,
                u.user_id, u.username, u.full_name, u.email, u.phone,
                u.status AS account_status, u.must_change_password, u.created_at
            FROM students s
            INNER JOIN users u ON u.user_id = s.user_id
            ${whereSql}
            ORDER BY s.student_code ASC
            LIMIT ? OFFSET ?
            `,
            [...filterParams, limit, offset]
        );

        // Danh sách lớp đầy đủ để bộ lọc không bị giới hạn bởi trang hiện tại
        const [classRows] = await db.query(
            `
            SELECT DISTINCT s.class_name
            FROM students s
            INNER JOIN users u ON u.user_id = s.user_id
            WHERE u.role = 'STUDENT'
              AND s.class_name IS NOT NULL
              AND TRIM(s.class_name) <> ''
            ORDER BY s.class_name ASC
            `
        );

        return res.status(200).json({
            success: true,
            message: "Lấy toàn bộ danh sách sinh viên thành công.",
            data: students,
            pagination: { page, limit, total: summary.total, totalPages },
            summary,
            classes: classRows.map((row) => row.class_name)
        });
    } catch (error) {
        console.error("Lỗi lấy toàn bộ sinh viên:", error);
        return res.status(500).json({
            success: false,
            message: "Không thể lấy toàn bộ danh sách sinh viên."
        });
    }
};

// GET /api/admin/students/events
const getRegistrationEvents = async (req, res) => {
    try {
        const [events] = await db.query(`
            SELECT DISTINCT e.event_id, e.event_name
            FROM events e
            INNER JOIN registrations r ON e.event_id = r.event_id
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

// PATCH /api/admin/students/:studentId/status
const updateStudentAccountStatus = async (req, res) => {
    try {
        const studentId = Number(req.params.studentId);
        const { status } = req.body;

        if (!Number.isInteger(studentId) || studentId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Mã sinh viên không hợp lệ."
            });
        }

        if (!["ACTIVE", "LOCKED"].includes(status)) {
            return res.status(400).json({
                success: false,
                message: "Trạng thái tài khoản chỉ được là ACTIVE hoặc LOCKED."
            });
        }

        const [result] = await db.execute(
            `
            UPDATE users u
            INNER JOIN students s ON s.user_id = u.user_id
            SET u.status = ?
            WHERE s.student_id = ? AND u.role = 'STUDENT'
            `,
            [status, studentId]
        );

        if (result.affectedRows === 0) {
            const [existing] = await db.execute(
                `
                SELECT u.status
                FROM students s
                INNER JOIN users u ON u.user_id = s.user_id
                WHERE s.student_id = ? AND u.role = 'STUDENT'
                `,
                [studentId]
            );

            if (!existing.length) {
                return res.status(404).json({
                    success: false,
                    message: "Không tìm thấy sinh viên."
                });
            }
        }

        return res.status(200).json({
            success: true,
            message: status === "LOCKED"
                ? "Đã khóa tài khoản sinh viên."
                : "Đã mở khóa tài khoản sinh viên.",
            data: { student_id: studentId, account_status: status }
        });
    } catch (error) {
        console.error("Lỗi cập nhật trạng thái tài khoản sinh viên:", error);
        return res.status(500).json({
            success: false,
            message: "Không thể cập nhật trạng thái tài khoản."
        });
    }
};

// GET /api/admin/students/:studentId
const getStudentDetail = async (req, res) => {
    try {
        const studentId = Number(req.params.studentId);

        if (!Number.isInteger(studentId) || studentId <= 0) {
            return res.status(400).json({
                success: false,
                message: "Mã sinh viên không hợp lệ."
            });
        }

        const [students] = await db.query(
            `
            SELECT
                s.student_id, s.student_code, s.class_name, s.course_year, s.major,
                s.study_status,
                u.user_id, u.username, u.full_name, u.email, u.phone,
                u.status AS account_status, u.must_change_password, u.created_at
            FROM students s
            INNER JOIN users u ON u.user_id = s.user_id
            WHERE s.student_id = ? AND u.role = 'STUDENT'
            `,
            [studentId]
        );

        if (!students.length) {
            return res.status(404).json({
                success: false,
                message: "Không tìm thấy sinh viên."
            });
        }

        const [registrations] = await db.query(
            `
            SELECT
                r.registration_id, r.status AS registration_status,
                r.registered_at, r.cancelled_at,
                e.event_id, e.event_name, e.location, e.start_time, e.end_time
            FROM registrations r
            INNER JOIN events e ON e.event_id = r.event_id
            WHERE r.student_id = ?
            ORDER BY r.registered_at DESC
            `,
            [studentId]
        );

        return res.status(200).json({
            success: true,
            message: "Lấy thông tin sinh viên thành công.",
            data: { ...students[0], registrations }
        });
    } catch (error) {
        console.error("Lỗi lấy chi tiết sinh viên:", error);
        return res.status(500).json({
            success: false,
            message: "Không thể lấy thông tin chi tiết sinh viên."
        });
    }
};

module.exports = {
    getStudents,
    getAllStudents,
    getRegistrationEvents,
    getStudentDetail,
    updateStudentAccountStatus
};
