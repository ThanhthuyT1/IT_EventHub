
require("dotenv").config();

const mysql = require("mysql2/promise");

async function main() {
    const db = await mysql.createConnection({
        host: process.env.DB_HOST,
        port: Number(process.env.DB_PORT),
        user: process.env.DB_USER,
        password: process.env.DB_PASSWORD,
        database: process.env.DB_NAME
    });

    try {
        await db.beginTransaction();

        // Lấy Admin
        const [[admin]] = await db.execute(
            "SELECT user_id FROM users WHERE username = ? AND role = 'ADMIN'",
            ["admin01"]
        );

        if (!admin) {
            throw new Error("Không tìm thấy tài khoản Admin.");
        }

        // Lấy tổ chức
        const [[organization]] = await db.execute(
            "SELECT organization_id FROM organizations WHERE organization_name = ?",
            ["Câu lạc bộ Công nghệ thông tin EPU"]
        );

        if (!organization) {
            throw new Error("Không tìm thấy tổ chức mẫu.");
        }

        // Dữ liệu 3 sự kiện mẫu
        const events = [
            {
                name: "Workshop Lập trình Web với ReactJS",
                category: "Workshop",
                organizer: "organizer01",
                description: "Workshop giới thiệu ReactJS và hướng dẫn xây dựng giao diện website.",
                location: "Phòng thực hành Khoa CNTT - EPU",
                registrationStart: "2026-12-08 00:00:00",
                registrationEnd: "2027-01-09 23:59:59",
                start: "2027-01-10 08:00:00",
                end: "2027-01-10 11:00:00",
                capacity: 50
            },
            {
                name: "Hội thảo Định hướng nghề nghiệp IT",
                category: "Định hướng nghề nghiệp",
                organizer: "organizer02",
                description: "Chia sẻ kinh nghiệm học tập, thực tập và tìm kiếm việc làm trong lĩnh vực CNTT.",
                location: "Hội trường - EPU",
                registrationStart: "2026-12-08 00:00:00",
                registrationEnd: "2027-01-16 23:59:59",
                start: "2027-01-17 14:00:00",
                end: "2027-01-17 17:00:00",
                capacity: 100
            },
            {
                name: "Cuộc thi Sáng tạo sản phẩm công nghệ",
                category: "Cuộc thi",
                organizer: "organizer01",
                description: "Cuộc thi dành cho sinh viên Khoa CNTT phát triển ý tưởng và sản phẩm công nghệ.",
                location: "Phòng hội thảo Khoa CNTT - EPU",
                registrationStart: "2026-12-08 00:00:00",
                registrationEnd: "2027-01-23 23:59:59",
                start: "2027-01-24 08:00:00",
                end: "2027-01-24 16:00:00",
                capacity: 40
            }
        ];

        for (const event of events) {
            // Lấy danh mục
            const [[category]] = await db.execute(
                "SELECT category_id FROM categories WHERE category_name = ?",
                [event.category]
            );

            if (!category) {
                throw new Error(`Không tìm thấy danh mục: ${event.category}`);
            }

            // Lấy Organizer
            const [[organizer]] = await db.execute(
                "SELECT user_id FROM users WHERE username = ? AND role = 'ORGANIZER'",
                [event.organizer]
            );

            if (!organizer) {
                throw new Error(`Không tìm thấy Organizer: ${event.organizer}`);
            }

            // Kiểm tra sự kiện đã tồn tại chưa
            const [existing] = await db.execute(
                `SELECT event_id FROM events
                 WHERE event_name = ? AND organization_id = ?`,
                [event.name, organization.organization_id]
            );

            let eventId;

            if (existing.length > 0) {
                eventId = existing[0].event_id;
            } else {
                const [result] = await db.execute(
                    `INSERT INTO events (
                        organization_id,
                        category_id,
                        created_by,
                        event_name,
                        description,
                        location,
                        start_time,
                        end_time,
                        registration_start,
                        registration_end,
                        capacity,
                        registration_open,
                        status
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, TRUE, 'APPROVED')`,
                    [
                        organization.organization_id,
                        category.category_id,
                        organizer.user_id,
                        event.name,
                        event.description,
                        event.location,
                        event.start,
                        event.end,
                        event.registrationStart,
                        event.registrationEnd,
                        event.capacity
                    ]
                );

                eventId = result.insertId;
            }

            // Gán Organizer phụ trách sự kiện
            const [assigned] = await db.execute(
                `SELECT event_organizer_id
                 FROM event_organizers
                 WHERE event_id = ? AND organizer_id = ?`,
                [eventId, organizer.user_id]
            );

            if (assigned.length === 0) {
                await db.execute(
                    `INSERT INTO event_organizers (event_id, organizer_id)
                     VALUES (?, ?)`,
                    [eventId, organizer.user_id]
                );
            }

            // Ghi nhận Admin phê duyệt
            const [approval] = await db.execute(
                `SELECT approval_id
                 FROM event_approvals
                 WHERE event_id = ? AND admin_id = ?`,
                [eventId, admin.user_id]
            );

            if (approval.length === 0) {
                await db.execute(
                    `INSERT INTO event_approvals
                    (event_id, admin_id, decision, feedback)
                    VALUES (?, ?, 'APPROVED', ?)`,
                    [
                        eventId,
                        admin.user_id,
                        "Sự kiện đáp ứng yêu cầu và được phê duyệt."
                    ]
                );
            }
        }

        await db.commit();

        console.log("Tạo dữ liệu sự kiện thành công!");
        console.log("Đã kiểm tra/tạo 3 sự kiện mẫu.");
        console.log("Đã gán Organizer và ghi nhận phê duyệt.");

    } catch (error) {
        await db.rollback();
        console.error("Có lỗi:", error.message);
    } finally {
        await db.end();
    }
}

main();
