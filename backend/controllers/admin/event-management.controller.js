
const db = require("../../config/database");

// Lấy ID Admin từ JWT
const getAdminId = (req) => {
    return req.user?.user_id || req.user?.id;
};

// A03.1 - Lấy danh sách sự kiện
const getAllEvents = async (req, res) => {
    try {
        const { search = "", status = "ALL", locked = "ALL" } = req.query;

        const conditions = [];
        const params = [];

        if (search.trim()) {
            conditions.push("e.event_name LIKE ?");
            params.push(`%${search.trim()}%`);
        }

        const allowedStatuses = [
            "DRAFT",
            "PENDING",
            "APPROVED",
            "REJECTED",
            "CANCELLED",
            "COMPLETED"
        ];

        if (status !== "ALL" && allowedStatuses.includes(status)) {
            conditions.push("e.status = ?");
            params.push(status);
        }

        if (locked === "LOCKED") {
            conditions.push("e.is_locked = 1");
        } else if (locked === "UNLOCKED") {
            conditions.push("e.is_locked = 0");
        }

        const whereClause = conditions.length
            ? `WHERE ${conditions.join(" AND ")}`
            : "";

        const [events] = await db.query(
            `
            SELECT
                e.event_id,
                e.event_name,
                e.banner_url,
                e.location,
                e.start_time,
                e.end_time,
                e.registration_start,
                e.registration_end,
                e.capacity,
                e.registration_open,
                e.status,
                e.is_locked,
                e.locked_reason,
                e.locked_at,
                e.created_at,

                c.category_name,
                o.organization_name,

                u.user_id AS organizer_id,
                u.full_name AS organizer_name,
                u.username AS organizer_username,

                (
                    SELECT COUNT(*)
                    FROM registrations r
                    WHERE r.event_id = e.event_id
                      AND r.status IN ('PENDING', 'CONFIRMED')
                ) AS registration_count,

                (
                    SELECT ea.decision
                    FROM event_approvals ea
                    WHERE ea.event_id = e.event_id
                    ORDER BY ea.reviewed_at DESC, ea.approval_id DESC
                    LIMIT 1
                ) AS latest_decision

            FROM events e

            LEFT JOIN categories c
                ON e.category_id = c.category_id

            LEFT JOIN organizations o
                ON e.organization_id = o.organization_id

            LEFT JOIN event_organizers eo
                ON e.event_id = eo.event_id

            LEFT JOIN users u
                ON eo.organizer_id = u.user_id

            ${whereClause}

            ORDER BY
                CASE WHEN e.status = 'PENDING' THEN 0 ELSE 1 END,
                e.created_at DESC
            `,
            params
        );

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

// A03.2 - Xem chi tiết sự kiện
const getEventDetail = async (req, res) => {
    try {
        const { eventId } = req.params;

        const [events] = await db.query(
            `
            SELECT
                e.*,
                c.category_name,
                o.organization_name,

                creator.full_name AS created_by_name,
                creator.username AS created_by_username,

                organizer.user_id AS organizer_id,
                organizer.full_name AS organizer_name,
                organizer.username AS organizer_username,
                organizer.email AS organizer_email,
                organizer.phone AS organizer_phone,

                (
                    SELECT COUNT(*)
                    FROM registrations r
                    WHERE r.event_id = e.event_id
                      AND r.status IN ('PENDING', 'CONFIRMED')
                ) AS registration_count

            FROM events e

            LEFT JOIN categories c
                ON e.category_id = c.category_id

            LEFT JOIN organizations o
                ON e.organization_id = o.organization_id

            LEFT JOIN users creator
                ON e.created_by = creator.user_id

            LEFT JOIN event_organizers eo
                ON e.event_id = eo.event_id

            LEFT JOIN users organizer
                ON eo.organizer_id = organizer.user_id

            WHERE e.event_id = ?
            `,
            [eventId]
        );

        if (events.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Không tìm thấy sự kiện."
            });
        }

        // Lấy lịch sử duyệt
        const [approvalHistory] = await db.query(
            `
            SELECT
                ea.approval_id,
                ea.decision,
                ea.feedback,
                ea.reviewed_at,
                u.full_name AS admin_name,
                u.username AS admin_username
            FROM event_approvals ea
            LEFT JOIN users u
                ON ea.admin_id = u.user_id
            WHERE ea.event_id = ?
            ORDER BY ea.reviewed_at DESC, ea.approval_id DESC
            `,
            [eventId]
        );

        return res.status(200).json({
            success: true,
            message: "Lấy chi tiết sự kiện thành công.",
            data: {
                event: events[0],
                approvalHistory
            }
        });

    } catch (error) {
        console.error("Lỗi chi tiết sự kiện:", error);

        return res.status(500).json({
            success: false,
            message: "Không thể lấy chi tiết sự kiện."
        });
    }
};

// A03.3 - Duyệt sự kiện
const approveEvent = async (req, res) => {
    const connection = await db.getConnection();

    try {
        const { eventId } = req.params;
        const adminId = getAdminId(req);
        const feedback = req.body.feedback?.trim() ||
            "Sự kiện đáp ứng yêu cầu và được phê duyệt.";

        if (!adminId) {
            return res.status(401).json({
                success: false,
                message: "Không xác định được tài khoản Admin."
            });
        }

        await connection.beginTransaction();

        const [events] = await connection.query(
            `
            SELECT event_id, status
            FROM events
            WHERE event_id = ?
            FOR UPDATE
            `,
            [eventId]
        );

        if (events.length === 0) {
            await connection.rollback();

            return res.status(404).json({
                success: false,
                message: "Không tìm thấy sự kiện."
            });
        }

        if (events[0].status !== "PENDING") {
            await connection.rollback();

            return res.status(400).json({
                success: false,
                message: "Chỉ có thể duyệt sự kiện đang chờ duyệt."
            });
        }

        await connection.query(
            `
            UPDATE events
            SET status = 'APPROVED'
            WHERE event_id = ?
            `,
            [eventId]
        );

        await connection.query(
            `
            INSERT INTO event_approvals
                (event_id, admin_id, decision, feedback)
            VALUES (?, ?, 'APPROVED', ?)
            `,
            [eventId, adminId, feedback]
        );

        await connection.commit();

        return res.status(200).json({
            success: true,
            message: "Duyệt sự kiện thành công."
        });

    } catch (error) {
        await connection.rollback();

        console.error("Lỗi duyệt sự kiện:", error);

        return res.status(500).json({
            success: false,
            message: "Không thể duyệt sự kiện."
        });

    } finally {
        connection.release();
    }
};

// A03.4 - Từ chối sự kiện
const rejectEvent = async (req, res) => {
    const connection = await db.getConnection();

    try {
        const { eventId } = req.params;
        const adminId = getAdminId(req);
        const feedback = req.body.feedback?.trim();

        if (!adminId) {
            return res.status(401).json({
                success: false,
                message: "Không xác định được tài khoản Admin."
            });
        }

        if (!feedback) {
            return res.status(400).json({
                success: false,
                message: "Vui lòng nhập lý do từ chối sự kiện."
            });
        }

        await connection.beginTransaction();

        const [events] = await connection.query(
            `
            SELECT event_id, status
            FROM events
            WHERE event_id = ?
            FOR UPDATE
            `,
            [eventId]
        );

        if (events.length === 0) {
            await connection.rollback();

            return res.status(404).json({
                success: false,
                message: "Không tìm thấy sự kiện."
            });
        }

        if (events[0].status !== "PENDING") {
            await connection.rollback();

            return res.status(400).json({
                success: false,
                message: "Chỉ có thể từ chối sự kiện đang chờ duyệt."
            });
        }

        await connection.query(
            `
            UPDATE events
            SET status = 'REJECTED'
            WHERE event_id = ?
            `,
            [eventId]
        );

        await connection.query(
            `
            INSERT INTO event_approvals
                (event_id, admin_id, decision, feedback)
            VALUES (?, ?, 'REJECTED', ?)
            `,
            [eventId, adminId, feedback]
        );

        await connection.commit();

        return res.status(200).json({
            success: true,
            message: "Từ chối sự kiện thành công."
        });

    } catch (error) {
        await connection.rollback();

        console.error("Lỗi từ chối sự kiện:", error);

        return res.status(500).json({
            success: false,
            message: "Không thể từ chối sự kiện."
        });

    } finally {
        connection.release();
    }
};

// A03.5 - Khóa sự kiện
const lockEvent = async (req, res) => {
    try {
        const { eventId } = req.params;
        const adminId = getAdminId(req);
        const reason = req.body.reason?.trim();

        if (!adminId) {
            return res.status(401).json({
                success: false,
                message: "Không xác định được tài khoản Admin."
            });
        }

        if (!reason) {
            return res.status(400).json({
                success: false,
                message: "Vui lòng nhập lý do khóa sự kiện."
            });
        }

        const [result] = await db.query(
            `
            UPDATE events
            SET
                is_locked = 1,
                locked_reason = ?,
                locked_at = NOW(),
                locked_by = ?
            WHERE event_id = ?
              AND status = 'APPROVED'
              AND is_locked = 0
            `,
            [reason, adminId, eventId]
        );

        if (result.affectedRows === 0) {
            const [events] = await db.query(
                `
                SELECT event_id, status, is_locked
                FROM events
                WHERE event_id = ?
                `,
                [eventId]
            );

            if (events.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: "Không tìm thấy sự kiện."
                });
            }

            return res.status(400).json({
                success: false,
                message: events[0].is_locked
                    ? "Sự kiện đã được khóa trước đó."
                    : "Chỉ có thể khóa sự kiện đã được duyệt."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Khóa sự kiện thành công."
        });

    } catch (error) {
        console.error("Lỗi khóa sự kiện:", error);

        return res.status(500).json({
            success: false,
            message: "Không thể khóa sự kiện."
        });
    }
};

// A03.6 - Mở khóa sự kiện
const unlockEvent = async (req, res) => {
    try {
        const { eventId } = req.params;

        const [result] = await db.query(
            `
            UPDATE events
            SET
                is_locked = 0,
                locked_reason = NULL,
                locked_at = NULL,
                locked_by = NULL
            WHERE event_id = ?
              AND status = 'APPROVED'
              AND is_locked = 1
            `,
            [eventId]
        );

        if (result.affectedRows === 0) {
            const [events] = await db.query(
                `
                SELECT event_id, status, is_locked
                FROM events
                WHERE event_id = ?
                `,
                [eventId]
            );

            if (events.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: "Không tìm thấy sự kiện."
                });
            }

            return res.status(400).json({
                success: false,
                message: events[0].is_locked
                    ? "Chỉ có thể mở khóa sự kiện đã được duyệt."
                    : "Sự kiện hiện không bị khóa."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Mở khóa sự kiện thành công."
        });

    } catch (error) {
        console.error("Lỗi mở khóa sự kiện:", error);

        return res.status(500).json({
            success: false,
            message: "Không thể mở khóa sự kiện."
        });
    }
};

module.exports = {
    getAllEvents,
    getEventDetail,
    approveEvent,
    rejectEvent,
    lockEvent,
    unlockEvent
};
