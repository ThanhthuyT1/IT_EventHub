const db = require("../../config/database");

const getOrganizerId = (req) => Number(req.user?.user_id || req.user?.id);
const getPagination = (query) => {
    const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
    const allowed = [10, 20, 50, 100];
    const requested = Number.parseInt(query.limit, 10) || 20;
    return { requestedPage: page, limit: allowed.includes(requested) ? requested : 20 };
};

const getMyEvents = async (req, res) => {
    try {
        const [events] = await db.query(
            `SELECT e.event_id, e.event_name, e.start_time, e.end_time, e.status,
                    COUNT(DISTINCT CASE WHEN r.status IN ('PENDING','CONFIRMED') THEN r.registration_id END) AS registration_count
             FROM event_organizers eo
             JOIN events e ON e.event_id = eo.event_id
             LEFT JOIN registrations r ON r.event_id = e.event_id
             WHERE eo.organizer_id = ?
             GROUP BY e.event_id, e.event_name, e.start_time, e.end_time, e.status
             ORDER BY e.start_time DESC, e.event_id DESC`,
            [getOrganizerId(req)]
        );
        return res.json({ success: true, data: events });
    } catch (error) {
        console.error("Organizer students - getMyEvents:", error);
        return res.status(500).json({ success: false, message: "Không thể tải danh sách sự kiện." });
    }
};

const getRegisteredStudents = async (req, res) => {
    try {
        const organizerId = getOrganizerId(req);
        const eventId = Number(req.query.eventId);
        const keyword = String(req.query.keyword || "").trim();
        const registrationStatus = String(req.query.registrationStatus || "ALL").toUpperCase();
        const attendanceStatus = String(req.query.attendanceStatus || "ALL").toUpperCase();
        const { requestedPage, limit } = getPagination(req.query);

        if (!Number.isInteger(eventId) || eventId <= 0) {
            return res.status(400).json({ success: false, message: "Vui lòng chọn sự kiện." });
        }
        if (!["ALL", "PENDING", "CONFIRMED"].includes(registrationStatus)) {
            return res.status(400).json({ success: false, message: "Bộ lọc trạng thái đăng ký không hợp lệ." });
        }
        if (!["ALL", "CHECKED_IN", "NOT_CHECKED_IN"].includes(attendanceStatus)) {
            return res.status(400).json({ success: false, message: "Bộ lọc điểm danh không hợp lệ." });
        }

        const [owned] = await db.query(
            `SELECT e.event_id FROM event_organizers eo JOIN events e ON e.event_id = eo.event_id
             WHERE eo.event_id = ? AND eo.organizer_id = ?`, [eventId, organizerId]
        );
        if (!owned.length) return res.status(403).json({ success: false, message: "Bạn không được phân công quản lý sự kiện này." });

        const conditions = ["r.event_id = ?", "r.status IN ('PENDING','CONFIRMED')"];
        const params = [eventId];
        if (registrationStatus !== "ALL") { conditions.push("r.status = ?"); params.push(registrationStatus); }
        if (keyword) {
            conditions.push("(s.student_code LIKE ? OR u.full_name LIKE ? OR u.email LIKE ? OR s.class_name LIKE ?)");
            const term = `%${keyword}%`; params.push(term, term, term, term);
        }
        if (attendanceStatus === "CHECKED_IN") conditions.push("a.attendance_id IS NOT NULL");
        if (attendanceStatus === "NOT_CHECKED_IN") conditions.push("a.attendance_id IS NULL");
        const where = conditions.join(" AND ");

        const [[count]] = await db.query(
            `SELECT COUNT(*) AS total,
                    COALESCE(SUM(a.attendance_id IS NOT NULL),0) AS checkedIn,
                    COALESCE(SUM(a.attendance_id IS NULL),0) AS notCheckedIn
             FROM registrations r
             JOIN students s ON s.student_id = r.student_id
             JOIN users u ON u.user_id = s.user_id
             LEFT JOIN tickets t ON t.registration_id = r.registration_id
             LEFT JOIN attendances a ON a.ticket_id = t.ticket_id
             WHERE ${where}`,
            params
        );
        const total = Number(count.total || 0);
        const totalPages = Math.ceil(total / limit);
        const page = totalPages ? Math.min(requestedPage, totalPages) : 1;
        const offset = (page - 1) * limit;

        const [students] = await db.query(
            `SELECT r.registration_id, r.status AS registration_status, r.registered_at,
                    s.student_id, s.student_code, s.class_name, s.course_year, s.major,
                    u.user_id, u.full_name, u.email, u.phone,
                    t.ticket_code, t.status AS ticket_status,
                    a.attendance_id, a.checked_in_at,
                    checker.full_name AS checked_in_by_name
             FROM registrations r
             JOIN students s ON s.student_id = r.student_id
             JOIN users u ON u.user_id = s.user_id
             LEFT JOIN tickets t ON t.registration_id = r.registration_id
             LEFT JOIN attendances a ON a.ticket_id = t.ticket_id
             LEFT JOIN users checker ON checker.user_id = a.checked_in_by
             WHERE ${where}
             ORDER BY r.registered_at DESC, r.registration_id DESC
             LIMIT ? OFFSET ?`,
            [...params, limit, offset]
        );

        return res.json({
            success: true,
            data: students,
            pagination: { page, limit, total, totalPages },
            summary: {
                total,
                checkedIn: Number(count.checkedIn || 0),
                notCheckedIn: Number(count.notCheckedIn || 0)
            }
        });
    } catch (error) {
        console.error("Organizer students - getRegisteredStudents:", error);
        return res.status(500).json({ success: false, message: "Không thể tải danh sách sinh viên đăng ký." });
    }
};

const getStudentRegistrationDetail = async (req, res) => {
    try {
        const organizerId = getOrganizerId(req);
        const eventId = Number(req.query.eventId);
        const studentId = Number(req.params.studentId);
        if (!Number.isInteger(eventId) || eventId <= 0 || !Number.isInteger(studentId) || studentId <= 0) {
            return res.status(400).json({ success: false, message: "Thông tin sinh viên hoặc sự kiện không hợp lệ." });
        }
        const [rows] = await db.query(
            `SELECT r.registration_id, r.status AS registration_status, r.registered_at,
                    r.cancelled_at, s.student_id, s.student_code, s.class_name, s.course_year, s.major,
                    u.username, u.full_name, u.email, u.phone,
                    t.ticket_code, t.status AS ticket_status, t.issued_at,
                    a.checked_in_at, a.checkin_method, checker.full_name AS checked_in_by_name
             FROM event_organizers eo
             JOIN registrations r ON r.event_id = eo.event_id
             JOIN students s ON s.student_id = r.student_id
             JOIN users u ON u.user_id = s.user_id
             LEFT JOIN tickets t ON t.registration_id = r.registration_id
             LEFT JOIN attendances a ON a.ticket_id = t.ticket_id
             LEFT JOIN users checker ON checker.user_id = a.checked_in_by
             WHERE eo.organizer_id = ? AND eo.event_id = ? AND s.student_id = ?
             LIMIT 1`, [organizerId, eventId, studentId]
        );
        if (!rows.length) return res.status(404).json({ success: false, message: "Không tìm thấy sinh viên trong sự kiện này." });
        return res.json({ success: true, data: rows[0] });
    } catch (error) {
        console.error("Organizer students - getStudentRegistrationDetail:", error);
        return res.status(500).json({ success: false, message: "Không thể tải chi tiết sinh viên." });
    }
};

const exportRegisteredStudents = async (req, res) => {
    try {
        const organizerId = getOrganizerId(req);
        const eventId = Number(req.query.eventId);
        const registrationStatus = String(req.query.registrationStatus || "ALL").toUpperCase();
        if (!Number.isInteger(eventId) || eventId <= 0) return res.status(400).json({ success: false, message: "Vui lòng chọn sự kiện cần xuất." });
        if (!["ALL", "PENDING", "CONFIRMED"].includes(registrationStatus)) return res.status(400).json({ success: false, message: "Trạng thái đăng ký không hợp lệ." });

        const [owned] = await db.query(
            `SELECT e.event_name FROM event_organizers eo JOIN events e ON e.event_id = eo.event_id
             WHERE eo.event_id = ? AND eo.organizer_id = ?`, [eventId, organizerId]
        );
        if (!owned.length) return res.status(403).json({ success: false, message: "Bạn không được phân công quản lý sự kiện này." });

        const conditions = ["r.event_id = ?", "r.status IN ('PENDING','CONFIRMED')"];
        const params = [eventId];
        if (registrationStatus !== "ALL") { conditions.push("r.status = ?"); params.push(registrationStatus); }
        const [rows] = await db.query(
            `SELECT s.student_code, u.full_name, s.class_name, s.course_year, s.major,
                    u.email, u.phone, r.status AS registration_status, r.registered_at,
                    t.ticket_code, CASE WHEN a.attendance_id IS NULL THEN 'Chưa điểm danh' ELSE 'Đã điểm danh' END AS attendance_status,
                    a.checked_in_at
             FROM registrations r
             JOIN students s ON s.student_id = r.student_id
             JOIN users u ON u.user_id = s.user_id
             LEFT JOIN tickets t ON t.registration_id = r.registration_id
             LEFT JOIN attendances a ON a.ticket_id = t.ticket_id
             WHERE ${conditions.join(" AND ")}
             ORDER BY s.student_code ASC`, params
        );

        const quote = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
        const headers = ["STT", "Mã sinh viên", "Họ và tên", "Lớp", "Khóa", "Ngành", "Email", "Số điện thoại", "Trạng thái đăng ký", "Ngày đăng ký", "Mã vé", "Trạng thái điểm danh", "Thời gian điểm danh"];
        const lines = [headers, ...rows.map((r, index) => [
            index + 1, r.student_code, r.full_name, r.class_name, r.course_year, r.major,
            r.email, r.phone, r.registration_status === "CONFIRMED" ? "Đã xác nhận" : "Chờ xác nhận",
            r.registered_at ? new Date(r.registered_at).toLocaleString("vi-VN") : "",
            r.ticket_code, r.attendance_status,
            r.checked_in_at ? new Date(r.checked_in_at).toLocaleString("vi-VN") : ""
        ])].map(row => row.map(quote).join(","));
        const csv = "\uFEFF" + lines.join("\r\n");
        const safeName = String(owned[0].event_name).normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60) || `event-${eventId}`;
        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent(`Danh-sach-diem-danh-${safeName}.csv`)}`);
        return res.send(csv);
    } catch (error) {
        console.error("Organizer students - exportRegisteredStudents:", error);
        return res.status(500).json({ success: false, message: "Không thể xuất danh sách sinh viên." });
    }
};

module.exports = { getMyEvents, getRegisteredStudents, getStudentRegistrationDetail, exportRegisteredStudents };
