const pool = require("../../config/database");

// =========================================
// QUAN LY SU KIEN - SINH VIEN
// =========================================

const STATUS_LABELS = {
    PENDING: "Chờ xác nhận",
    CONFIRMED: "Đã xác nhận tham gia",
    REJECTED: "Từ chối",
    CANCELLED: "Đã hủy"
};

const getStudentForEvents = async (userId) => {
    const [rows] = await pool.execute(
        `SELECT s.student_id, s.study_status, u.status AS account_status
         FROM students s
         INNER JOIN users u ON u.user_id = s.user_id
         WHERE s.user_id = ? AND u.role = 'STUDENT'
         LIMIT 1`,
        [userId]
    );
    return rows[0] || null;
};

/**
 * Khi BTC đóng đăng ký (registration_open = 0), hết hạn đăng ký,
 * hoặc sự kiện bị khóa, các đăng ký PENDING được chốt thành CONFIRMED.
 *
 * Hàm được gọi trước khi trả dữ liệu cho sinh viên. Vì vậy trạng thái
 * được cập nhật trong DB ngay ở lần sinh viên tải danh sách/chi tiết/
 * danh sách đăng ký sau khi BTC đóng đăng ký.
 */
const confirmPendingRegistrationsForClosedEvents = async (studentId, eventId = null) => {
    const params = [studentId];
    let eventCondition = "";
    if (eventId !== null && eventId !== undefined) {
        eventCondition = " AND e.event_id = ?";
        params.push(eventId);
    }

    await pool.execute(
        `UPDATE registrations r
         INNER JOIN events e ON e.event_id = r.event_id
         SET r.status = 'CONFIRMED',
             r.processed_at = COALESCE(r.processed_at, NOW()),
             r.processed_by = NULL
         WHERE r.student_id = ?
           AND r.status = 'PENDING'
           AND (
                COALESCE(e.registration_open, 0) = 0
                OR NOW() > e.registration_end
                OR NOW() >= e.start_time
                OR COALESCE(e.is_locked, 0) = 1
           )${eventCondition}`,
        params
    );
};

const getStudentEvents = async (req, res) => {
    try {
        const student = await getStudentForEvents(req.user.user_id);
        if (!student) {
            return res.status(404).json({ success: false, message: "Không tìm thấy hồ sơ sinh viên." });
        }

        await confirmPendingRegistrationsForClosedEvents(student.student_id);

        const { keyword = "", category_id = "", date_from = "", date_to = "" } = req.query;
        const conditions = ["e.status = 'APPROVED'", "COALESCE(e.is_locked, 0) = 0", "e.start_time >= NOW()"];
        const params = [];

        if (String(keyword).trim()) {
            conditions.push("e.event_name LIKE ?");
            params.push(`%${String(keyword).trim()}%`);
        }
        if (category_id && /^\d+$/.test(String(category_id))) {
            conditions.push("e.category_id = ?");
            params.push(Number(category_id));
        }
        if (date_from) {
            conditions.push("DATE(e.start_time) >= ?");
            params.push(date_from);
        }
        if (date_to) {
            conditions.push("DATE(e.start_time) <= ?");
            params.push(date_to);
        }

        const [events] = await pool.execute(
            `SELECT e.event_id, e.event_name, e.description, e.banner_url, e.location,
                    e.start_time, e.end_time, e.registration_start, e.registration_end,
                    e.capacity, e.registration_open, e.is_locked,
                    c.category_id, c.category_name, o.organization_name,
                    COUNT(DISTINCT CASE WHEN r.status IN ('PENDING','CONFIRMED')
                        THEN r.registration_id END) AS registered_count,
                    MAX(CASE WHEN r.student_id = ? THEN r.status ELSE NULL END) AS my_registration_status
             FROM events e
             INNER JOIN categories c ON c.category_id = e.category_id
             INNER JOIN organizations o ON o.organization_id = e.organization_id
             LEFT JOIN registrations r ON r.event_id = e.event_id
             WHERE ${conditions.join(" AND ")}
             GROUP BY e.event_id
             ORDER BY e.start_time ASC`,
            [student.student_id, ...params]
        );

        const now = new Date();
        const data = events.map((event) => {
            const registered = Number(event.registered_count || 0);
            const registrationOpen = Number(event.registration_open) === 1
                && Number(event.is_locked || 0) === 0
                && now >= new Date(event.registration_start)
                && now <= new Date(event.registration_end);
            const available = registrationOpen && registered < Number(event.capacity);
            const myStatus = event.my_registration_status;

            let registrationNote = "";
            if (student.study_status !== "STUDYING" || student.account_status !== "ACTIVE") {
                registrationNote = "Tài khoản không đủ điều kiện đăng ký.";
            } else if (Number(event.is_locked || 0) === 1) {
                registrationNote = "Sự kiện đang bị khóa.";
            } else if (Number(event.registration_open) !== 1 || now > new Date(event.registration_end)) {
                registrationNote = "Ban tổ chức đã đóng đăng ký.";
            } else if (now < new Date(event.registration_start)) {
                registrationNote = "Chưa đến thời gian mở đăng ký.";
            } else if (registered >= Number(event.capacity)) {
                registrationNote = "Sự kiện đã hết chỗ.";
            }

            return {
                ...event,
                registered_count: registered,
                registration_available: available,
                can_register: available
                    && !["PENDING", "CONFIRMED"].includes(myStatus)
                    && student.study_status === "STUDYING"
                    && student.account_status === "ACTIVE",
                registration_note: registrationNote,
                my_registration_status_label: STATUS_LABELS[myStatus] || ""
            };
        });

        const [categories] = await pool.execute(
            "SELECT category_id, category_name FROM categories ORDER BY category_name"
        );
        return res.json({ success: true, data, categories });
    } catch (error) {
        console.error("getStudentEvents:", error);
        return res.status(500).json({ success: false, message: "Không thể tải danh sách sự kiện." });
    }
};

const getStudentEventDetail = async (req, res) => {
    try {
        const student = await getStudentForEvents(req.user.user_id);
        if (!student) {
            return res.status(404).json({ success: false, message: "Không tìm thấy hồ sơ sinh viên." });
        }

        await confirmPendingRegistrationsForClosedEvents(student.student_id, req.params.eventId);

        const [rows] = await pool.execute(
            `SELECT e.event_id, e.event_name, e.description, e.banner_url, e.location,
                    e.start_time, e.end_time, e.registration_start, e.registration_end,
                    e.capacity, e.registration_open, e.status, e.is_locked,
                    c.category_name, o.organization_name,
                    COUNT(DISTINCT CASE WHEN r.status IN ('PENDING','CONFIRMED')
                        THEN r.registration_id END) AS registered_count,
                    MAX(CASE WHEN r.student_id = ? THEN r.status ELSE NULL END) AS my_registration_status
             FROM events e
             INNER JOIN categories c ON c.category_id = e.category_id
             INNER JOIN organizations o ON o.organization_id = e.organization_id
             LEFT JOIN registrations r ON r.event_id = e.event_id
             WHERE e.event_id = ? AND e.status = 'APPROVED' AND COALESCE(e.is_locked, 0) = 0
             GROUP BY e.event_id
             LIMIT 1`,
            [student.student_id, req.params.eventId]
        );

        if (!rows.length) {
            return res.status(404).json({
                success: false,
                message: "Không tìm thấy sự kiện hoặc sự kiện không còn khả dụng."
            });
        }

        const event = rows[0];
        const now = new Date();
        const count = Number(event.registered_count || 0);
        const registrationOpen = Number(event.registration_open) === 1
            && Number(event.is_locked || 0) === 0
            && now >= new Date(event.registration_start)
            && now <= new Date(event.registration_end);
        const available = registrationOpen && count < Number(event.capacity);
        const myStatus = event.my_registration_status;
        const canCancel = ["PENDING", "CONFIRMED"].includes(myStatus)
            && Number(event.registration_open) === 1
            && Number(event.is_locked || 0) === 0
            && now <= new Date(event.registration_end)
            && now < new Date(event.start_time);

        return res.json({
            success: true,
            data: {
                ...event,
                registered_count: count,
                registration_available: available,
                can_register: available
                    && !["PENDING", "CONFIRMED"].includes(myStatus)
                    && student.study_status === "STUDYING"
                    && student.account_status === "ACTIVE",
                can_cancel: canCancel,
                cancel_note: myStatus === "CANCELLED"
                    ? "Bạn đã hủy đăng ký sự kiện này."
                    : (["PENDING", "CONFIRMED"].includes(myStatus) && !canCancel
                        ? "Ban tổ chức đã đóng đăng ký; bạn không thể hủy."
                        : ""),
                my_registration_status_label: STATUS_LABELS[myStatus] || ""
            }
        });
    } catch (error) {
        console.error("getStudentEventDetail:", error);
        return res.status(500).json({ success: false, message: "Không thể tải chi tiết sự kiện." });
    }
};

const registerStudentEvent = async (req, res) => {
    let connection;
    try {
        connection = await pool.getConnection();
        await connection.beginTransaction();

        const [students] = await connection.execute(
            `SELECT s.student_id, s.study_status, u.status AS account_status
             FROM students s
             INNER JOIN users u ON u.user_id = s.user_id
             WHERE s.user_id = ? AND u.role = 'STUDENT'
             FOR UPDATE`,
            [req.user.user_id]
        );

        if (!students.length) {
            await connection.rollback();
            return res.status(404).json({ success: false, message: "Không tìm thấy hồ sơ sinh viên." });
        }

        const student = students[0];
        if (student.account_status !== "ACTIVE" || student.study_status !== "STUDYING") {
            await connection.rollback();
            return res.status(403).json({
                success: false,
                message: "Tài khoản của bạn hiện không đủ điều kiện đăng ký sự kiện."
            });
        }

        const [events] = await connection.execute(
            `SELECT event_id, capacity, registration_open, registration_start,
                    registration_end, start_time, status, COALESCE(is_locked, 0) AS is_locked
             FROM events WHERE event_id = ? FOR UPDATE`,
            [req.params.eventId]
        );

        if (!events.length || events[0].status !== "APPROVED" || Number(events[0].is_locked) === 1) {
            await connection.rollback();
            return res.status(404).json({
                success: false,
                message: "Sự kiện không tồn tại hoặc không còn khả dụng."
            });
        }

        const event = events[0];
        const [timeRows] = await connection.execute(
            `SELECT
                (NOW() >= ? AND NOW() <= ? AND NOW() < ?) AS in_registration_period`,
            [event.registration_start, event.registration_end, event.start_time]
        );

        if (Number(event.registration_open) !== 1 || Number(timeRows[0].in_registration_period) !== 1) {
            await connection.rollback();
            return res.status(400).json({
                success: false,
                message: "Sự kiện hiện không trong thời gian đăng ký hoặc Ban tổ chức đã đóng đăng ký."
            });
        }

        const [existing] = await connection.execute(
            "SELECT registration_id, status FROM registrations WHERE event_id = ? AND student_id = ? FOR UPDATE",
            [event.event_id, student.student_id]
        );

        if (existing.length && existing[0].status !== "CANCELLED") {
            await connection.rollback();
            return res.status(409).json({ success: false, message: "Bạn đã đăng ký sự kiện này rồi." });
        }

        const [counts] = await connection.execute(
            "SELECT COUNT(*) AS total FROM registrations WHERE event_id = ? AND status IN ('PENDING','CONFIRMED')",
            [event.event_id]
        );

        if (Number(counts[0].total) >= Number(event.capacity)) {
            await connection.rollback();
            return res.status(400).json({ success: false, message: "Sự kiện đã hết chỗ." });
        }

        if (existing.length) {
            await connection.execute(
                `UPDATE registrations
                 SET status = 'PENDING', registered_at = NOW(), cancelled_at = NULL,
                     processed_by = NULL, processed_at = NULL
                 WHERE registration_id = ?`,
                [existing[0].registration_id]
            );
            await connection.execute(
                "UPDATE tickets SET status = 'REVOKED' WHERE registration_id = ?",
                [existing[0].registration_id]
            );
        } else {
            await connection.execute(
                "INSERT INTO registrations(event_id, student_id, status) VALUES(?, ?, 'PENDING')",
                [event.event_id, student.student_id]
            );
        }

        await connection.commit();
        return res.status(201).json({
            success: true,
            message: "Đăng ký sự kiện thành công. Trạng thái hiện tại: Chờ xác nhận từ Ban tổ chức."
        });
    } catch (error) {
        if (connection) await connection.rollback();
        console.error("registerStudentEvent:", error);
        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({ success: false, message: "Bạn đã đăng ký sự kiện này rồi." });
        }
        return res.status(500).json({ success: false, message: "Không thể đăng ký sự kiện." });
    } finally {
        if (connection) connection.release();
    }
};

const cancelStudentRegistration = async (req, res) => {
    let connection;
    try {
        connection = await pool.getConnection();
        await connection.beginTransaction();

        const [students] = await connection.execute(
            "SELECT student_id FROM students WHERE user_id = ? LIMIT 1",
            [req.user.user_id]
        );
        if (!students.length) {
            await connection.rollback();
            return res.status(404).json({ success: false, message: "Không tìm thấy hồ sơ sinh viên." });
        }

        // Khóa dòng sự kiện để tránh race condition với thao tác đóng đăng ký của BTC.
        const [events] = await connection.execute(
            `SELECT event_id, registration_open, registration_end, start_time,
                    COALESCE(is_locked, 0) AS is_locked,
                    (NOW() <= registration_end) AS registration_not_ended,
                    (NOW() < start_time) AS event_not_started
             FROM events WHERE event_id = ? FOR UPDATE`,
            [req.params.eventId]
        );

        if (!events.length) {
            await connection.rollback();
            return res.status(404).json({ success: false, message: "Không tìm thấy sự kiện." });
        }

        const event = events[0];
        if (Number(event.registration_open) !== 1
            || Number(event.is_locked) === 1
            || Number(event.registration_not_ended) !== 1) {
            await connection.rollback();
            return res.status(400).json({
                success: false,
                message: "Ban tổ chức đã đóng đăng ký. Bạn không thể hủy đăng ký sự kiện này."
            });
        }

        if (Number(event.event_not_started) !== 1) {
            await connection.rollback();
            return res.status(400).json({
                success: false,
                message: "Không thể hủy đăng ký khi sự kiện đã bắt đầu."
            });
        }

        const [rows] = await connection.execute(
            `SELECT registration_id, status
             FROM registrations
             WHERE event_id = ? AND student_id = ?
             FOR UPDATE`,
            [req.params.eventId, students[0].student_id]
        );

        if (!rows.length || !["PENDING", "CONFIRMED"].includes(rows[0].status)) {
            await connection.rollback();
            return res.status(404).json({ success: false, message: "Không tìm thấy đăng ký còn hiệu lực." });
        }

        await connection.execute(
            "UPDATE registrations SET status = 'CANCELLED', cancelled_at = NOW() WHERE registration_id = ?",
            [rows[0].registration_id]
        );
        await connection.execute(
            "UPDATE tickets SET status = 'REVOKED' WHERE registration_id = ? AND status = 'ACTIVE'",
            [rows[0].registration_id]
        );

        await connection.commit();
        return res.json({ success: true, message: "Đã hủy đăng ký sự kiện thành công." });
    } catch (error) {
        if (connection) await connection.rollback();
        console.error("cancelStudentRegistration:", error);
        return res.status(500).json({ success: false, message: "Không thể hủy đăng ký sự kiện." });
    } finally {
        if (connection) connection.release();
    }
};

const getMyEventRegistrations = async (req, res) => {
    try {
        const student = await getStudentForEvents(req.user.user_id);
        if (!student) {
            return res.status(404).json({ success: false, message: "Không tìm thấy hồ sơ sinh viên." });
        }

        await confirmPendingRegistrationsForClosedEvents(student.student_id);

        const [rows] = await pool.execute(
            `SELECT r.registration_id, r.event_id, r.status, e.event_name, e.start_time,
                    e.location, e.registration_open, e.registration_end, e.is_locked,
                    CASE
                        WHEN r.status IN ('PENDING','CONFIRMED')
                         AND e.registration_open = 1
                         AND COALESCE(e.is_locked, 0) = 0
                         AND NOW() <= e.registration_end
                         AND NOW() < e.start_time
                        THEN 1 ELSE 0
                    END AS can_cancel
             FROM registrations r
             INNER JOIN events e ON e.event_id = r.event_id
             WHERE r.student_id = ?
               AND r.status IN ('PENDING','CONFIRMED','REJECTED','CANCELLED')
             ORDER BY r.registered_at DESC`,
            [student.student_id]
        );

        const data = rows.map((row) => {
            const canCancel = Number(row.can_cancel) === 1;
            let cancelNote = "";
            if (row.status === "CANCELLED") {
                cancelNote = "Đã hủy đăng ký.";
            } else if (row.status === "REJECTED") {
                cancelNote = "Đăng ký đã bị từ chối.";
            } else if (!canCancel) {
                cancelNote = "Ban tổ chức đã đóng đăng ký; không thể hủy.";
            }

            return {
                ...row,
                can_cancel: canCancel,
                status_label: STATUS_LABELS[row.status] || row.status,
                cancel_note: cancelNote
            };
        });

        return res.json({ success: true, data });
    } catch (error) {
        console.error("getMyEventRegistrations:", error);
        return res.status(500).json({ success: false, message: "Không thể tải danh sách đăng ký." });
    }
};

module.exports = {
    getStudentEvents,
    getStudentEventDetail,
    registerStudentEvent,
    cancelStudentRegistration,
    getMyEventRegistrations
};
