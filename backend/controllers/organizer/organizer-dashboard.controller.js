const db = require("../../config/database");

const getOrganizerDashboard = async (req, res) => {
    try {
        const organizerId = req.user.user_id;
        const [[eventStats]] = await db.query(`
            SELECT COUNT(DISTINCT e.event_id) AS totalEvents,
                   COUNT(DISTINCT CASE WHEN e.start_time >= NOW() AND e.status = 'APPROVED' THEN e.event_id END) AS upcomingEvents
            FROM event_organizers eo
            INNER JOIN events e ON e.event_id = eo.event_id
            WHERE eo.organizer_id = ?`, [organizerId]);
        const [[registrationStats]] = await db.query(`
            SELECT COUNT(r.registration_id) AS totalRegistrations
            FROM registrations r
            INNER JOIN event_organizers eo ON eo.event_id = r.event_id
            WHERE eo.organizer_id = ? AND r.status IN ('PENDING','CONFIRMED')`, [organizerId]);
        const [[notificationStats]] = await db.query(`
            SELECT COUNT(*) AS unreadNotifications FROM notifications
            WHERE user_id = ? AND is_read = 0`, [organizerId]);
        const [recentEvents] = await db.query(`
            SELECT e.event_id, e.event_name, e.start_time, e.location, e.status
            FROM event_organizers eo
            INNER JOIN events e ON e.event_id = eo.event_id
            WHERE eo.organizer_id = ?
            ORDER BY e.updated_at DESC, e.created_at DESC LIMIT 5`, [organizerId]);
        return res.json({ success: true, data: { statistics: { ...eventStats, ...registrationStats, ...notificationStats }, recentEvents } });
    } catch (error) {
        console.error("Organizer dashboard error:", error);
        return res.status(500).json({ success: false, message: "Không thể tải dữ liệu tổng quan Ban tổ chức." });
    }
};
module.exports = { getOrganizerDashboard };
