const db = require("../../config/database");

const getUserId = (req) => Number(req.user?.user_id || req.user?.id);
const allowedStatuses = ["DRAFT", "PENDING", "APPROVED", "REJECTED", "CANCELLED", "COMPLETED"];

async function getAssignedEvent(eventId, userId, executor = db, lock = false) {
    const [rows] = await executor.query(
        `SELECT e.*,
                c.category_name,
                o.organization_name,
                (SELECT COUNT(*) FROM registrations r
                  WHERE r.event_id = e.event_id AND r.status IN ('PENDING','CONFIRMED')) AS registration_count
           FROM events e
           JOIN event_organizers eo ON eo.event_id = e.event_id AND eo.organizer_id = ?
           LEFT JOIN categories c ON c.category_id = e.category_id
           LEFT JOIN organizations o ON o.organization_id = e.organization_id
          WHERE e.event_id = ? ${lock ? "FOR UPDATE" : ""}`,
        [userId, eventId]
    );
    return rows[0] || null;
}

function validateEvent(body) {
    const data = {
        event_name: String(body.event_name || "").trim(),
        category_id: Number(body.category_id),
        description: String(body.description || "").trim(),
        location: String(body.location || "").trim(),
        banner_url: String(body.banner_url || "").trim(),
        start_time: body.start_time,
        end_time: body.end_time,
        registration_start: body.registration_start,
        registration_end: body.registration_end,
        capacity: Number(body.capacity)
    };
    if (!data.event_name || data.event_name.length > 200) return { error: "Tên sự kiện bắt buộc và không quá 200 ký tự." };
    if (!Number.isInteger(data.category_id) || data.category_id <= 0) return { error: "Vui lòng chọn danh mục sự kiện." };
    if (!data.location || data.location.length > 255) return { error: "Vui lòng nhập địa điểm (tối đa 255 ký tự)." };
    if (!Number.isInteger(data.capacity) || data.capacity <= 0) return { error: "Số lượng tham gia phải là số nguyên lớn hơn 0." };
    if (data.banner_url && data.banner_url.length > 500) return { error: "Đường dẫn banner không được vượt quá 500 ký tự." };
    const dates = [data.start_time, data.end_time, data.registration_start, data.registration_end].map(v => new Date(v));
    if (dates.some(d => !vIsDate(d))) return { error: "Vui lòng nhập đầy đủ thời gian hợp lệ." };
    const [start, end, regStart, regEnd] = dates;
    if (end <= start) return { error: "Thời gian kết thúc phải sau thời gian bắt đầu." };
    if (regEnd <= regStart) return { error: "Thời gian kết thúc đăng ký phải sau thời gian bắt đầu đăng ký." };
    if (regEnd > start) return { error: "Thời gian kết thúc đăng ký phải trước hoặc bằng thời gian bắt đầu sự kiện." };
    return { data };
}
function vIsDate(d) { return d instanceof Date && !Number.isNaN(d.getTime()); }

const getEvents = async (req, res) => {
    try {
        const userId = getUserId(req);
        const search = String(req.query.search || "").trim();
        const status = String(req.query.status || "ALL").toUpperCase();
        const conditions = ["eo.organizer_id = ?"];
        const params = [userId];
        if (search) {
            conditions.push("(e.event_name LIKE ? OR e.location LIKE ?)");
            params.push(`%${search}%`, `%${search}%`);
        }
        if (status !== "ALL" && allowedStatuses.includes(status)) {
            conditions.push("e.status = ?");
            params.push(status);
        }
        const [events] = await db.query(
            `SELECT e.event_id, e.event_name, e.banner_url, e.location, e.start_time, e.end_time,
                    e.registration_start, e.registration_end, e.capacity, e.registration_open,
                    e.status, e.is_locked, e.created_at, c.category_name,
                    (SELECT COUNT(*) FROM registrations r WHERE r.event_id=e.event_id AND r.status IN ('PENDING','CONFIRMED')) AS registration_count,
                    CASE
                        WHEN e.status <> 'APPROVED' THEN 'Chỉ có thể mở đăng ký khi sự kiện đã được Admin phê duyệt.'
                        WHEN COALESCE(e.is_locked, 0) = 1 THEN 'Sự kiện đang bị Admin khóa.'
                        WHEN NOW() < e.registration_start THEN CONCAT('Chưa đến giờ mở đăng ký. Sẽ mở lúc ', DATE_FORMAT(e.registration_start, '%H:%i %d/%m/%Y'), '.')
                        WHEN NOW() > e.registration_end THEN CONCAT('Đã hết hạn đăng ký từ ', DATE_FORMAT(e.registration_end, '%H:%i %d/%m/%Y'), '.')
                        WHEN (SELECT COUNT(*) FROM registrations r2 WHERE r2.event_id=e.event_id AND r2.status IN ('PENDING','CONFIRMED')) >= e.capacity THEN 'Sự kiện đã đủ số lượng đăng ký.'
                        ELSE 'Có thể mở đăng ký ngay.'
                    END AS registration_reason
               FROM events e
               JOIN event_organizers eo ON eo.event_id=e.event_id
               LEFT JOIN categories c ON c.category_id=e.category_id
              WHERE ${conditions.join(" AND ")}
              ORDER BY e.updated_at DESC, e.created_at DESC`, params
        );
        return res.json({ success: true, data: events });
    } catch (error) {
        console.error("Organizer getEvents:", error);
        return res.status(500).json({ success: false, message: "Không thể tải danh sách sự kiện." });
    }
};

const getCategories = async (_req, res) => {
    try {
        const [rows] = await db.query("SELECT category_id, category_name, description FROM categories ORDER BY category_name ASC");
        return res.json({ success: true, data: rows });
    } catch (error) {
        console.error("Organizer getCategories:", error);
        return res.status(500).json({ success: false, message: "Không thể tải danh mục sự kiện." });
    }
};

const getEventDetail = async (req, res) => {
    try {
        const event = await getAssignedEvent(req.params.eventId, getUserId(req));
        if (!event) return res.status(404).json({ success: false, message: "Không tìm thấy sự kiện hoặc bạn không được phân công phụ trách." });
        return res.json({ success: true, data: event });
    } catch (error) {
        console.error("Organizer getEventDetail:", error);
        return res.status(500).json({ success: false, message: "Không thể tải chi tiết sự kiện." });
    }
};

const createEvent = async (req, res) => {
    const connection = await db.getConnection();
    let transactionStarted = false;
    try {
        const userId = getUserId(req);
        const checked = validateEvent(req.body);
        if (checked.error) return res.status(400).json({ success: false, message: checked.error });
        const d = checked.data;
        const [categories] = await connection.query("SELECT category_id FROM categories WHERE category_id = ?", [d.category_id]);
        if (!categories.length) return res.status(400).json({ success: false, message: "Danh mục không tồn tại." });
        const [memberships] = await connection.query(
            `SELECT organization_id FROM organization_members WHERE user_id = ? ORDER BY (member_role='MANAGER') DESC, organization_id ASC LIMIT 1`, [userId]
        );
        if (!memberships.length) return res.status(403).json({ success: false, message: "Tài khoản Ban tổ chức chưa được gán vào tổ chức. Vui lòng liên hệ Admin." });
        await connection.beginTransaction();
        transactionStarted = true;
        const [result] = await connection.query(
            `INSERT INTO events (organization_id, category_id, created_by, event_name, description, banner_url, location,
                start_time, end_time, registration_start, registration_end, capacity, registration_open, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'DRAFT')`,
            [memberships[0].organization_id, d.category_id, userId, d.event_name, d.description || null, d.banner_url || null,
             d.location, d.start_time, d.end_time, d.registration_start, d.registration_end, d.capacity]
        );
        await connection.query("INSERT INTO event_organizers (event_id, organizer_id) VALUES (?, ?)", [result.insertId, userId]);
        await connection.commit();
        transactionStarted = false;
        return res.status(201).json({ success: true, message: "Tạo sự kiện thành công. Sự kiện đang ở trạng thái bản nháp.", data: { event_id: result.insertId } });
    } catch (error) {
        if (transactionStarted) await connection.rollback();
        console.error("Organizer createEvent:", error);
        return res.status(500).json({ success: false, message: "Không thể tạo sự kiện." });
    } finally { connection.release(); }
};

const updateEvent = async (req, res) => {
    try {
        const userId = getUserId(req);
        const event = await getAssignedEvent(req.params.eventId, userId);
        if (!event) return res.status(404).json({ success: false, message: "Không tìm thấy sự kiện hoặc bạn không có quyền quản lý." });
        if (!["DRAFT", "REJECTED", "APPROVED"].includes(event.status)) {
            return res.status(400).json({ success: false, message: "Không thể chỉnh sửa sự kiện đang chờ duyệt, đã hủy hoặc đã kết thúc." });
        }
        const checked = validateEvent(req.body);
        if (checked.error) return res.status(400).json({ success: false, message: checked.error });
        const d = checked.data;
        const [categories] = await db.query("SELECT category_id FROM categories WHERE category_id = ?", [d.category_id]);
        if (!categories.length) return res.status(400).json({ success: false, message: "Danh mục không tồn tại." });
        const [countRows] = await db.query("SELECT COUNT(*) AS total FROM registrations WHERE event_id = ? AND status IN ('PENDING','CONFIRMED')", [event.event_id]);
        if (d.capacity < Number(countRows[0].total)) return res.status(400).json({ success: false, message: "Số lượng tối đa không được nhỏ hơn số sinh viên đã đăng ký." });
        const nextStatus = event.status === "APPROVED" ? "PENDING" : event.status;
        await db.query(
            `UPDATE events SET category_id=?, event_name=?, description=?, banner_url=?, location=?, start_time=?, end_time=?,
                registration_start=?, registration_end=?, capacity=?, status=?, registration_open=0 WHERE event_id=?`,
            [d.category_id, d.event_name, d.description || null, d.banner_url || null, d.location, d.start_time, d.end_time,
             d.registration_start, d.registration_end, d.capacity, nextStatus, event.event_id]
        );
        return res.json({ success: true, message: event.status === "APPROVED" ? "Cập nhật thành công. Sự kiện được chuyển về trạng thái chờ Admin duyệt lại; đăng ký đã tạm đóng." : "Cập nhật sự kiện thành công." });
    } catch (error) {
        console.error("Organizer updateEvent:", error);
        return res.status(500).json({ success: false, message: "Không thể cập nhật sự kiện." });
    }
};

const submitForApproval = async (req, res) => {
    try {
        const event = await getAssignedEvent(req.params.eventId, getUserId(req));
        if (!event) return res.status(404).json({ success: false, message: "Không tìm thấy sự kiện hoặc bạn không có quyền quản lý." });
        if (!["DRAFT", "REJECTED"].includes(event.status)) return res.status(400).json({ success: false, message: "Chỉ có thể gửi duyệt sự kiện ở trạng thái bản nháp hoặc bị từ chối." });
        await db.query("UPDATE events SET status='PENDING', registration_open=0 WHERE event_id=?", [event.event_id]);
        return res.json({ success: true, message: "Đã gửi sự kiện cho Admin phê duyệt." });
    } catch (error) {
        console.error("Organizer submitForApproval:", error);
        return res.status(500).json({ success: false, message: "Không thể gửi duyệt sự kiện." });
    }
};

const toggleRegistration = async (req, res) => {
    try {
        const event = await getAssignedEvent(req.params.eventId, getUserId(req));
        if (!event) {
            return res.status(404).json({ success: false, message: "Không tìm thấy sự kiện hoặc bạn không có quyền quản lý." });
        }

        const open = req.body.open === true || req.body.open === 1 || req.body.open === "true";

        if (event.status !== "APPROVED") {
            return res.status(400).json({
                success: false,
                message: "Không thể thay đổi đăng ký: sự kiện chưa được Admin phê duyệt."
            });
        }

        if (Number(event.is_locked)) {
            return res.status(400).json({
                success: false,
                message: "Không thể thay đổi đăng ký: sự kiện đang bị Admin khóa. Vui lòng liên hệ Admin."
            });
        }

        if (open) {
            // Compare with MySQL server time to avoid Node.js/MySQL timezone mismatches.
            const [timeRows] = await db.query(
                `SELECT
                    NOW() < registration_start AS before_start,
                    NOW() > registration_end AS after_end,
                    DATE_FORMAT(registration_start, '%H:%i %d/%m/%Y') AS registration_start_text,
                    DATE_FORMAT(registration_end, '%H:%i %d/%m/%Y') AS registration_end_text
                 FROM events WHERE event_id = ?`,
                [event.event_id]
            );
            const timeInfo = timeRows[0];

            if (Number(timeInfo.before_start)) {
                return res.status(400).json({
                    success: false,
                    code: "REGISTRATION_NOT_STARTED",
                    message: `Chưa đến thời gian mở đăng ký. Sinh viên có thể đăng ký từ ${timeInfo.registration_start_text}.`
                });
            }

            if (Number(timeInfo.after_end)) {
                return res.status(400).json({
                    success: false,
                    code: "REGISTRATION_ENDED",
                    message: `Đã hết thời gian đăng ký từ ${timeInfo.registration_end_text}. Không thể mở đăng ký lại.`
                });
            }

            if (Number(event.registration_count) >= Number(event.capacity)) {
                return res.status(400).json({
                    success: false,
                    code: "EVENT_FULL",
                    message: `Sự kiện đã đủ số lượng (${event.registration_count}/${event.capacity}), không thể mở đăng ký.`
                });
            }
        }

        await db.query("UPDATE events SET registration_open=? WHERE event_id=?", [open ? 1 : 0, event.event_id]);
        return res.json({
            success: true,
            message: open ? "Đã mở đăng ký sự kiện." : "Đã đóng đăng ký sự kiện."
        });
    } catch (error) {
        console.error("Organizer toggleRegistration:", error);
        return res.status(500).json({ success: false, message: "Không thể cập nhật trạng thái đăng ký." });
    }
};

module.exports = { getEvents, getCategories, getEventDetail, createEvent, updateEvent, submitForApproval, toggleRegistration };
