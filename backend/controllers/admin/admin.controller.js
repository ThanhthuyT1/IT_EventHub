
const db = require("../../config/database");

// A01 - Dashboard tổng quan Admin
const getDashboardStats = async (req, res) => {
    try {
        // Tổng số sinh viên
        const [studentRows] = await db.query(`
            SELECT COUNT(*) AS total
            FROM users
            WHERE role = 'STUDENT'
        `);

        // Tổng số Organizer
        const [organizerRows] = await db.query(`
            SELECT COUNT(*) AS total
            FROM users
            WHERE role = 'ORGANIZER'
        `);

        // Tổng số sự kiện
        const [eventRows] = await db.query(`
            SELECT COUNT(*) AS total
            FROM events
        `);

        // Số sự kiện đang chờ duyệt
        const [pendingRows] = await db.query(`
            SELECT COUNT(*) AS total
            FROM events
            WHERE status = 'PENDING'
        `);

        // 5 sự kiện được tạo gần đây
        const [recentEvents] = await db.query(`
            SELECT
                e.event_id,
                e.event_name,
                e.start_time,
                e.location,
                e.status,
                c.category_name
            FROM events e
            LEFT JOIN categories c
                ON e.category_id = c.category_id
            ORDER BY e.event_id DESC
            LIMIT 5
        `);

        return res.status(200).json({
            success: true,
            message: "Lấy dữ liệu Dashboard thành công.",
            data: {
                statistics: {
                    totalStudents: studentRows[0].total,
                    totalOrganizers: organizerRows[0].total,
                    totalEvents: eventRows[0].total,
                    pendingEvents: pendingRows[0].total
                },
                recentEvents
            }
        });

    } catch (error) {
        console.error("Lỗi Dashboard Admin:", error);

        return res.status(500).json({
            success: false,
            message: "Không thể lấy dữ liệu Dashboard.",
            error: error.message
        });
    }
};

module.exports = {
    getDashboardStats
};
