const crypto = require("crypto");
const db = require("../../config/database");

const getUserId = (req) => Number(req.user?.user_id || req.user?.id);

async function getAssignedEvent(eventId, userId, executor = db, lock = false) {
    const [rows] = await executor.query(
        `SELECT e.event_id, e.event_name, e.status, e.registration_open, e.is_locked,
                e.start_time, e.end_time, e.capacity
           FROM events e
           JOIN event_organizers eo ON eo.event_id = e.event_id
          WHERE eo.organizer_id = ? AND e.event_id = ? ${lock ? "FOR UPDATE" : ""}`,
        [userId, eventId]
    );
    return rows[0] || null;
}

exports.getEvents = async (req, res) => {
    try {
        const userId = getUserId(req);
        const [rows] = await db.query(
            `SELECT e.event_id, e.event_name, e.status, e.start_time, e.end_time,
                    e.registration_open, e.capacity,
                    (SELECT COUNT(*) FROM registrations r WHERE r.event_id=e.event_id AND r.status='CONFIRMED') AS confirmed_count,
                    (SELECT COUNT(*) FROM tickets t JOIN registrations r ON r.registration_id=t.registration_id WHERE r.event_id=e.event_id) AS ticket_count,
                    (SELECT COUNT(*) FROM attendances a JOIN tickets t ON t.ticket_id=a.ticket_id JOIN registrations r ON r.registration_id=t.registration_id WHERE r.event_id=e.event_id) AS checked_in_count
               FROM events e JOIN event_organizers eo ON eo.event_id=e.event_id
              WHERE eo.organizer_id=? ORDER BY e.start_time DESC`, [userId]
        );
        res.json({ success: true, data: rows });
    } catch (error) {
        console.error("getOrganizerTicketEvents:", error);
        res.status(500).json({ success: false, message: "Không thể tải danh sách sự kiện." });
    }
};

exports.getEventTickets = async (req, res) => {
    try {
        const eventId = Number(req.params.eventId);
        if (!Number.isInteger(eventId) || eventId <= 0) return res.status(400).json({ success: false, message: "Sự kiện không hợp lệ." });
        const event = await getAssignedEvent(eventId, getUserId(req));
        if (!event) return res.status(404).json({ success: false, message: "Không tìm thấy sự kiện hoặc bạn không được phân công." });

        const [rows] = await db.query(
            `SELECT t.ticket_id, t.ticket_code, t.qr_token, t.status AS ticket_status, t.issued_at,
                    r.registration_id, r.status AS registration_status, r.registered_at,
                    s.student_id, s.student_code, s.class_name,
                    u.full_name, u.email, u.phone,
                    a.attendance_id, a.checked_in_at, a.checkin_method,
                    checker.full_name AS checked_in_by_name
               FROM registrations r
               JOIN students s ON s.student_id=r.student_id
               JOIN users u ON u.user_id=s.user_id
               LEFT JOIN tickets t ON t.registration_id=r.registration_id
               LEFT JOIN attendances a ON a.ticket_id=t.ticket_id
               LEFT JOIN users checker ON checker.user_id=a.checked_in_by
              WHERE r.event_id=? AND r.status='CONFIRMED'
              ORDER BY r.registered_at DESC`, [eventId]
        );
        res.json({ success: true, data: { event, tickets: rows } });
    } catch (error) {
        console.error("getOrganizerEventTickets:", error);
        res.status(500).json({ success: false, message: "Không thể tải danh sách vé." });
    }
};

exports.generateTickets = async (req, res) => {
    const connection = await db.getConnection();
    try {
        const eventId = Number(req.params.eventId);
        if (!Number.isInteger(eventId) || eventId <= 0) return res.status(400).json({ success: false, message: "Sự kiện không hợp lệ." });
        await connection.beginTransaction();
        const event = await getAssignedEvent(eventId, getUserId(req), connection, true);
        if (!event) {
            await connection.rollback();
            return res.status(404).json({ success: false, message: "Không tìm thấy sự kiện hoặc bạn không được phân công." });
        }
        if (event.status !== "APPROVED") {
            await connection.rollback();
            return res.status(400).json({ success: false, message: "Chỉ sự kiện đã được Admin phê duyệt mới được tạo vé." });
        }
        const [registrations] = await connection.query(
            `SELECT r.registration_id FROM registrations r
              LEFT JOIN tickets t ON t.registration_id=r.registration_id
             WHERE r.event_id=? AND r.status='CONFIRMED' AND t.ticket_id IS NULL
             FOR UPDATE`, [eventId]
        );
        for (const row of registrations) {
            const token = crypto.randomBytes(32).toString("hex");
            const code = `EPU-${eventId}-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
            await connection.query(
                `INSERT INTO tickets (registration_id, ticket_code, qr_token, status) VALUES (?, ?, ?, 'ACTIVE')`,
                [row.registration_id, code, token]
            );
        }
        await connection.commit();
        res.json({ success: true, message: registrations.length ? `Đã tạo ${registrations.length} vé điện tử.` : "Không có đăng ký CONFIRMED mới cần tạo vé.", data: { created: registrations.length } });
    } catch (error) {
        await connection.rollback();
        console.error("generateOrganizerTickets:", error);
        res.status(500).json({ success: false, message: "Không thể tạo vé điện tử." });
    } finally {
        connection.release();
    }
};

exports.checkInByQr = async (req, res) => {
    const connection = await db.getConnection();
    try {
        const eventId = Number(req.params.eventId);
        const token = String(req.body?.qr_token || "").trim();
        if (!Number.isInteger(eventId) || eventId <= 0 || !/^[a-f0-9]{64}$/i.test(token)) {
            return res.status(400).json({ success: false, message: "Mã QR không hợp lệ." });
        }
        await connection.beginTransaction();
        const event = await getAssignedEvent(eventId, getUserId(req), connection, true);
        if (!event) {
            await connection.rollback();
            return res.status(404).json({ success: false, message: "Bạn không được phân công sự kiện này." });
        }
        const [rows] = await connection.query(
            `SELECT t.ticket_id, t.ticket_code, t.status AS ticket_status,
                    r.status AS registration_status, s.student_code, s.class_name,
                    u.full_name, u.email, a.attendance_id, a.checked_in_at
               FROM tickets t
               JOIN registrations r ON r.registration_id=t.registration_id
               JOIN students s ON s.student_id=r.student_id
               JOIN users u ON u.user_id=s.user_id
               LEFT JOIN attendances a ON a.ticket_id=t.ticket_id
              WHERE t.qr_token=? AND r.event_id=? FOR UPDATE`, [token, eventId]
        );
        const ticket = rows[0];
        if (!ticket) {
            await connection.rollback();
            return res.status(404).json({ success: false, message: "Không tìm thấy vé hợp lệ cho sự kiện này." });
        }
        if (ticket.registration_status !== "CONFIRMED" || ticket.ticket_status === "REVOKED") {
            await connection.rollback();
            return res.status(400).json({ success: false, message: "Vé không còn đủ điều kiện điểm danh." });
        }
        if (ticket.attendance_id || ticket.ticket_status === "USED") {
            await connection.rollback();
            return res.status(409).json({ success: false, alreadyCheckedIn: true, message: "Vé này đã được điểm danh trước đó.", data: { student: ticket, checked_in_at: ticket.checked_in_at } });
        }
        await connection.query(
            `INSERT INTO attendances (ticket_id, checked_in_by, checkin_method) VALUES (?, ?, 'QR')`,
            [ticket.ticket_id, getUserId(req)]
        );
        await connection.query(`UPDATE tickets SET status='USED' WHERE ticket_id=?`, [ticket.ticket_id]);
        await connection.commit();
        res.json({ success: true, message: "Điểm danh thành công.", data: { student: ticket, checked_in_at: new Date().toISOString() } });
    } catch (error) {
        await connection.rollback();
        if (error.code === "ER_DUP_ENTRY") return res.status(409).json({ success: false, alreadyCheckedIn: true, message: "Vé này đã được điểm danh trước đó." });
        console.error("checkInOrganizerTicket:", error);
        res.status(500).json({ success: false, message: "Không thể ghi nhận điểm danh." });
    } finally {
        connection.release();
    }
};
