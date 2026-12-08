
require("dotenv").config();

const mysql = require("mysql2/promise");
const bcrypt = require("bcryptjs");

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

        // 1. Tạo tài khoản
        const accounts = [
            {
                username: "admin01",
                password: "Admin@123",
                email: "admin01@iteventhub.local",
                full_name: "Quản trị viên",
                role: "ADMIN"
            },
            {
                username: "organizer01",
                password: "Organizer@123",
                email: "organizer01@iteventhub.local",
                full_name: "Nguyễn Văn An",
                role: "ORGANIZER"
            },
            {
                username: "organizer02",
                password: "Organizer@123",
                email: "organizer02@iteventhub.local",
                full_name: "Trần Thị Bình",
                role: "ORGANIZER"
            },
            ...Array.from({ length: 5 }, (_, i) => ({
                username: `student0${i + 1}`,
                password: "Student@123",
                email: `student0${i + 1}@student.iteventhub.local`,
                full_name: [
                    "Nguyễn Minh Anh",
                    "Trần Hoàng Nam",
                    "Lê Thu Hà",
                    "Phạm Đức Long",
                    "Đỗ Khánh Linh"
                ][i],
                role: "STUDENT"
            }))
        ];

        for (const account of accounts) {
            const [existing] = await db.execute(
                "SELECT user_id FROM users WHERE username = ?",
                [account.username]
            );

            if (existing.length === 0) {
                const passwordHash = await bcrypt.hash(
                    account.password,
                    10
                );

                await db.execute(
                    `INSERT INTO users
                    (username, password_hash, email, full_name, role)
                    VALUES (?, ?, ?, ?, ?)`,
                    [
                        account.username,
                        passwordHash,
                        account.email,
                        account.full_name,
                        account.role
                    ]
                );
            }
        }

        // 2. Tạo thông tin sinh viên
        const studentData = [
            ["student01", "EPU001", "D17CNPM1"],
            ["student02", "EPU002", "D17CNPM1"],
            ["student03", "EPU003", "D17CNTT1"],
            ["student04", "EPU004", "D17CNTT1"],
            ["student05", "EPU005", "D17HTTT1"]
        ];

        for (const [username, code, className] of studentData) {
            const [[user]] = await db.execute(
                "SELECT user_id FROM users WHERE username = ?",
                [username]
            );

            const [existing] = await db.execute(
                "SELECT student_id FROM students WHERE user_id = ?",
                [user.user_id]
            );

            if (existing.length === 0) {
                await db.execute(
                    `INSERT INTO students
                    (user_id, student_code, class_name, major)
                    VALUES (?, ?, ?, ?)`,
                    [user.user_id, code, className, "Công nghệ thông tin"]
                );
            }
        }

        // 3. Tạo tổ chức mẫu
        const [orgRows] = await db.execute(
            "SELECT organization_id FROM organizations WHERE organization_name = ?",
            ["Câu lạc bộ Công nghệ thông tin EPU"]
        );

        let organizationId;

        if (orgRows.length > 0) {
            organizationId = orgRows[0].organization_id;
        } else {
            const [result] = await db.execute(
                `INSERT INTO organizations
                (organization_name, description, contact_email)
                VALUES (?, ?, ?)`,
                [
                    "Câu lạc bộ Công nghệ thông tin EPU",
                    "Tổ chức các hoạt động, hội thảo và sự kiện dành cho sinh viên Khoa CNTT.",
                    "clb.cntt@iteventhub.local"
                ]
            );

            organizationId = result.insertId;
        }

        // 4. Liên kết Organizer với tổ chức
        for (const username of ["organizer01", "organizer02"]) {
            const [[user]] = await db.execute(
                "SELECT user_id FROM users WHERE username = ?",
                [username]
            );

            const [existing] = await db.execute(
                `SELECT organization_member_id
                 FROM organization_members
                 WHERE organization_id = ? AND user_id = ?`,
                [organizationId, user.user_id]
            );

            if (existing.length === 0) {
                await db.execute(
                    `INSERT INTO organization_members
                    (organization_id, user_id, member_role)
                    VALUES (?, ?, ?)`,
                    [
                        organizationId,
                        user.user_id,
                        username === "organizer01" ? "MANAGER" : "MEMBER"
                    ]
                );
            }
        }

        await db.commit();

        console.log("Tạo dữ liệu mẫu thành công!");
        console.log("1 Admin, 2 Organizer, 5 Student, 1 Organization.");

    } catch (error) {
        await db.rollback();
        console.error("Có lỗi:", error);
    } finally {
        await db.end();
    }
}

main();
