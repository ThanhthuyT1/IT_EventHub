const db = require("../../config/database");
const bcrypt = require("bcryptjs");

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phoneRegex = /^[0-9]{10,15}$/;

const sendError = (res, status, message) => {
    return res.status(status).json({
        success: false,
        message
    });
};

// Kiểm tra và chuẩn hóa dữ liệu Organizer
const validateOrganizer = (data, isCreate = false) => {
    const full_name = String(data.full_name || "").trim();
    const username = String(data.username || "").trim();
    const email = String(data.email || "").trim().toLowerCase();
    const phone = String(data.phone || "").trim();
    const password = data.password || "";
    const organization_name = String(data.organization_name || "").trim();

    if (!full_name) {
        return { field: "full_name", message: "Vui lòng nhập họ và tên." };
    }

    if (full_name.length > 100) {
        return { field: "full_name", message: "Họ và tên tối đa 100 ký tự." };
    }

    if (!username) {
        return { field: "username", message: "Vui lòng nhập tên đăng nhập." };
    }

    if (username.length < 3 || username.length > 50) {
        return { field: "username", message: "Tên đăng nhập phải từ 3 đến 50 ký tự." };
    }

    if (!/^[a-zA-Z0-9_.]+$/.test(username)) {
        return {
            field: "username",
            message: "Username chỉ được chứa chữ không dấu, số, dấu chấm và gạch dưới."
        };
    }

    if (!email || email.length > 100 || !emailRegex.test(email)) {
        return { field: "email", message: "Email không đúng định dạng." };
    }

    if (phone && !phoneRegex.test(phone)) {
        return { field: "phone", message: "Số điện thoại phải gồm 10–15 chữ số." };
    }

    if (!organization_name) {
        return {
            field: "organization_name",
            message: "Vui lòng nhập tên CLB, tổ chức."
        };
    }

    if (organization_name.length > 150) {
        return {
            field: "organization_name",
            message: "Tên CLB, tổ chức tối đa 150 ký tự."
        };
    }

    if (isCreate && !password) {
        return { field: "password", message: "Vui lòng nhập mật khẩu." };
    }

    if (password && password.length < 6) {
        return { field: "password", message: "Mật khẩu phải có ít nhất 6 ký tự." };
    }

    return {
        data: {
            full_name,
            username,
            email,
            phone: phone || null,
            password,
            organization_name
        }
    };
};

// Tìm CLB theo tên; nếu chưa có thì tạo mới.
const findOrCreateOrganization = async (connection, organizationName) => {
    const [rows] = await connection.query(
        `SELECT organization_id
         FROM organizations
         WHERE LOWER(TRIM(organization_name)) = LOWER(?)
         LIMIT 1`,
        [organizationName]
    );

    if (rows.length > 0) {
        return rows[0].organization_id;
    }

    const [result] = await connection.query(
        `INSERT INTO organizations (organization_name)
         VALUES (?)`,
        [organizationName]
    );

    return result.insertId;
};

// Danh sách tổ chức
const getOrganizations = async (req, res) => {
    try {
        const [organizations] = await db.query(`
            SELECT organization_id, organization_name
            FROM organizations
            ORDER BY organization_name ASC
        `);

        return res.status(200).json({
            success: true,
            message: "Lấy danh sách tổ chức thành công.",
            data: organizations
        });
    } catch (error) {
        console.error("Lỗi lấy danh sách tổ chức:", error);
        return sendError(res, 500, "Không thể lấy danh sách tổ chức.");
    }
};

// A12 - Danh sách Organizer
const getOrganizers = async (req, res) => {
    try {
        const [organizers] = await db.query(`
            SELECT
                u.user_id,
                u.username,
                u.full_name,
                u.email,
                u.phone,
                u.status,
                u.created_at,
                om.organization_id,
                o.organization_name
            FROM users u
            LEFT JOIN organization_members om
                ON om.user_id = u.user_id
            LEFT JOIN organizations o
                ON o.organization_id = om.organization_id
            WHERE u.role = 'ORGANIZER'
            ORDER BY u.created_at DESC
        `);

        return res.status(200).json({
            success: true,
            message: "Lấy danh sách Organizer thành công.",
            data: organizers
        });
    } catch (error) {
        console.error("Lỗi lấy danh sách Organizer:", error);
        return sendError(res, 500, "Không thể lấy danh sách Organizer.");
    }
};

// A13 - Tạo Organizer và liên kết với CLB
const createOrganizer = async (req, res) => {
    let connection;

    try {
        const validation = validateOrganizer(req.body, true);

        if (validation.message) {
            return res.status(400).json({
                success: false,
                field: validation.field,
                message: validation.message
            });
        }

        const {
            full_name,
            username,
            email,
            phone,
            password,
            organization_name
        } = validation.data;

        connection = await db.getConnection();
        await connection.beginTransaction();

        const [existing] = await connection.query(
            `SELECT username, email
             FROM users
             WHERE username = ? OR email = ?`,
            [username, email]
        );

        if (existing.some(item => item.username === username)) {
            await connection.rollback();

            return res.status(409).json({
                success: false,
                field: "username",
                message: "Tên đăng nhập đã tồn tại."
            });
        }

        if (existing.some(item => item.email?.toLowerCase() === email)) {
            await connection.rollback();

            return res.status(409).json({
                success: false,
                field: "email",
                message: "Email đã được sử dụng."
            });
        }

        const organization_id = await findOrCreateOrganization(
            connection,
            organization_name
        );

        const password_hash = await bcrypt.hash(password, 10);

        const [result] = await connection.query(
            `INSERT INTO users
                (username, password_hash, email, full_name, phone, role, status)
             VALUES (?, ?, ?, ?, ?, 'ORGANIZER', 'ACTIVE')`,
            [username, password_hash, email, full_name, phone]
        );

        const userId = result.insertId;

        await connection.query(
            `INSERT INTO organization_members
                (organization_id, user_id, member_role)
             VALUES (?, ?, 'MEMBER')`,
            [organization_id, userId]
        );

        await connection.commit();

        return res.status(201).json({
            success: true,
            message: "Tạo tài khoản Organizer thành công.",
            data: {
                user_id: userId,
                username,
                full_name,
                email,
                phone,
                organization_id,
                organization_name,
                role: "ORGANIZER",
                status: "ACTIVE"
            }
        });
    } catch (error) {
        if (connection) await connection.rollback();

        console.error("Lỗi tạo Organizer:", error);

        if (error.code === "ER_DUP_ENTRY") {
            return sendError(
                res,
                409,
                "Username, email hoặc thành viên tổ chức đã tồn tại."
            );
        }

        return sendError(res, 500, "Không thể tạo tài khoản Organizer.");
    } finally {
        if (connection) connection.release();
    }
};

// A14 - Cập nhật Organizer và CLB
const updateOrganizer = async (req, res) => {
    let connection;

    try {
        const userId = Number(req.params.id);

        if (!Number.isInteger(userId) || userId <= 0) {
            return sendError(res, 400, "ID Organizer không hợp lệ.");
        }

        const validation = validateOrganizer(req.body, false);

        if (validation.message) {
            return res.status(400).json({
                success: false,
                field: validation.field,
                message: validation.message
            });
        }

        const {
            full_name,
            username,
            email,
            phone,
            password,
            organization_name
        } = validation.data;

        connection = await db.getConnection();
        await connection.beginTransaction();

        const [organizers] = await connection.query(
            `SELECT user_id
             FROM users
             WHERE user_id = ? AND role = 'ORGANIZER'`,
            [userId]
        );

        if (organizers.length === 0) {
            await connection.rollback();
            return sendError(res, 404, "Không tìm thấy Organizer.");
        }

        const [existing] = await connection.query(
            `SELECT user_id, username, email
             FROM users
             WHERE (username = ? OR email = ?) AND user_id <> ?`,
            [username, email, userId]
        );

        if (existing.some(item => item.username === username)) {
            await connection.rollback();

            return res.status(409).json({
                success: false,
                field: "username",
                message: "Tên đăng nhập đã được tài khoản khác sử dụng."
            });
        }

        if (existing.some(item => item.email?.toLowerCase() === email)) {
            await connection.rollback();

            return res.status(409).json({
                success: false,
                field: "email",
                message: "Email đã được tài khoản khác sử dụng."
            });
        }

        const [memberships] = await connection.query(
            `SELECT organization_id, member_role
             FROM organization_members
             WHERE user_id = ?
             FOR UPDATE`,
            [userId]
        );

        const oldMembership = memberships[0];

        const organization_id = await findOrCreateOrganization(
            connection,
            organization_name
        );

        // Không chuyển Organizer sang CLB khác nếu đã có sự kiện liên quan.
        if (
            oldMembership &&
            Number(oldMembership.organization_id) !== Number(organization_id)
        ) {
            const [createdEvents] = await connection.query(
                `SELECT COUNT(*) AS total
                 FROM events
                 WHERE created_by = ?`,
                [userId]
            );

            const [assignedEvents] = await connection.query(
                `SELECT COUNT(*) AS total
                 FROM event_organizers
                 WHERE organizer_id = ?`,
                [userId]
            );

            if (
                Number(createdEvents[0].total) > 0 ||
                Number(assignedEvents[0].total) > 0
            ) {
                await connection.rollback();

                return sendError(
                    res,
                    409,
                    "Organizer đã có sự kiện liên quan. Không thể chuyển sang CLB khác."
                );
            }
        }

        if (password) {
            const password_hash = await bcrypt.hash(password, 10);

            await connection.query(
                `UPDATE users
                 SET full_name = ?, username = ?, email = ?,
                     phone = ?, password_hash = ?
                 WHERE user_id = ? AND role = 'ORGANIZER'`,
                [full_name, username, email, phone, password_hash, userId]
            );
        } else {
            await connection.query(
                `UPDATE users
                 SET full_name = ?, username = ?, email = ?, phone = ?
                 WHERE user_id = ? AND role = 'ORGANIZER'`,
                [full_name, username, email, phone, userId]
            );
        }

        // Cập nhật liên kết Organizer với CLB.
        await connection.query(
            `DELETE FROM organization_members
             WHERE user_id = ?`,
            [userId]
        );

        const memberRole =
            oldMembership &&
            Number(oldMembership.organization_id) === Number(organization_id)
                ? oldMembership.member_role
                : "MEMBER";

        await connection.query(
            `INSERT INTO organization_members
                (organization_id, user_id, member_role)
             VALUES (?, ?, ?)`,
            [organization_id, userId, memberRole]
        );

        await connection.commit();

        return res.status(200).json({
            success: true,
            message: "Cập nhật Organizer thành công."
        });
    } catch (error) {
        if (connection) await connection.rollback();

        console.error("Lỗi cập nhật Organizer:", error);

        if (error.code === "ER_DUP_ENTRY") {
            return sendError(res, 409, "Username hoặc email đã được sử dụng.");
        }

        return sendError(res, 500, "Không thể cập nhật Organizer.");
    } finally {
        if (connection) connection.release();
    }
};

// A15 - Khóa / mở khóa Organizer
const updateOrganizerStatus = async (req, res) => {
    try {
        const userId = Number(req.params.id);
        const { status } = req.body;

        if (!Number.isInteger(userId) || userId <= 0) {
            return sendError(res, 400, "ID Organizer không hợp lệ.");
        }

        if (!["ACTIVE", "LOCKED"].includes(status)) {
            return sendError(res, 400, "Trạng thái không hợp lệ.");
        }

        const [result] = await db.query(
            `UPDATE users
             SET status = ?
             WHERE user_id = ? AND role = 'ORGANIZER'`,
            [status, userId]
        );

        if (result.affectedRows === 0) {
            return sendError(res, 404, "Không tìm thấy Organizer.");
        }

        return res.status(200).json({
            success: true,
            message: status === "LOCKED"
                ? "Đã khóa tài khoản Organizer."
                : "Đã mở khóa tài khoản Organizer."
        });
    } catch (error) {
        console.error("Lỗi thay đổi trạng thái Organizer:", error);
        return sendError(res, 500, "Không thể thay đổi trạng thái Organizer.");
    }
};

// A16 - Xóa Organizer nếu không có dữ liệu liên quan
const deleteOrganizer = async (req, res) => {
    try {
        const userId = Number(req.params.id);

        if (!Number.isInteger(userId) || userId <= 0) {
            return sendError(res, 400, "ID Organizer không hợp lệ.");
        }

        const [users] = await db.query(
            `SELECT user_id
             FROM users
             WHERE user_id = ? AND role = 'ORGANIZER'`,
            [userId]
        );

        if (users.length === 0) {
            return sendError(res, 404, "Không tìm thấy Organizer.");
        }

        const checks = [
            {
                sql: "SELECT COUNT(*) AS total FROM events WHERE created_by = ?",
                message: "Organizer đã tạo sự kiện. Không thể xóa tài khoản này."
            },
            {
                sql: "SELECT COUNT(*) AS total FROM event_organizers WHERE organizer_id = ?",
                message: "Organizer đang được phân công vào sự kiện. Không thể xóa."
            },
            {
                sql: "SELECT COUNT(*) AS total FROM organization_members WHERE user_id = ?",
                message: "Organizer đang thuộc một CLB. Không thể xóa tài khoản này."
            },
            {
                sql: "SELECT COUNT(*) AS total FROM notifications WHERE user_id = ?",
                message: "Organizer đã có dữ liệu thông báo. Không thể xóa tài khoản này."
            }
        ];

        for (const check of checks) {
            const [rows] = await db.query(check.sql, [userId]);

            if (Number(rows[0].total) > 0) {
                return sendError(res, 409, check.message);
            }
        }

        await db.query(
            `DELETE FROM users
             WHERE user_id = ? AND role = 'ORGANIZER'`,
            [userId]
        );

        return res.status(200).json({
            success: true,
            message: "Xóa tài khoản Organizer thành công."
        });
    } catch (error) {
        console.error("Lỗi xóa Organizer:", error);

        if (error.code === "ER_ROW_IS_REFERENCED_2") {
            return sendError(
                res,
                409,
                "Tài khoản đang có dữ liệu liên quan nên không thể xóa."
            );
        }

        return sendError(res, 500, "Không thể xóa tài khoản Organizer.");
    }
};

module.exports = {
    getOrganizations,
    getOrganizers,
    createOrganizer,
    updateOrganizer,
    updateOrganizerStatus,
    deleteOrganizer
};