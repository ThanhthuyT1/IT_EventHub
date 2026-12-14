const pool = require("../../config/database");
const bcrypt = require("bcryptjs");

const getStudentContext = async (userId) => {
    const [rows] = await pool.execute(
        `SELECT
            u.user_id, u.username, u.email, u.full_name, u.phone,
            u.role, u.status, u.must_change_password,
            s.student_id, s.student_code, s.class_name, s.course_year,
            s.major, s.study_status
         FROM users u
         INNER JOIN students s ON s.user_id = u.user_id
         WHERE u.user_id = ? AND u.role = 'STUDENT'
         LIMIT 1`,
        [userId]
    );
    return rows[0] || null;
};

const getProfile = async (req, res) => {
    try {
        const student = await getStudentContext(req.user.user_id);
        if (!student) {
            return res.status(404).json({ success: false, message: "Không tìm thấy hồ sơ sinh viên." });
        }
        return res.json({ success: true, data: student });
    } catch (error) {
        console.error("getProfile student:", error);
        return res.status(500).json({ success: false, message: "Không thể tải thông tin cá nhân." });
    }
};

const updateProfile = async (req, res) => {
    const { full_name, email, phone } = req.body;
    if (!full_name || !String(full_name).trim()) {
        return res.status(400).json({ success: false, message: "Họ và tên không được để trống." });
    }

    const normalizedEmail = email ? String(email).trim() : null;
    if (normalizedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
        return res.status(400).json({ success: false, message: "Email không đúng định dạng." });
    }

    try {
        const [existing] = normalizedEmail
            ? await pool.execute(
                "SELECT user_id FROM users WHERE email = ? AND user_id <> ? LIMIT 1",
                [normalizedEmail, req.user.user_id]
            )
            : [[]];

        if (existing.length) {
            return res.status(409).json({ success: false, message: "Email đã được tài khoản khác sử dụng." });
        }

        await pool.execute(
            `UPDATE users
             SET full_name = ?, email = ?, phone = ?
             WHERE user_id = ? AND role = 'STUDENT'`,
            [String(full_name).trim(), normalizedEmail, phone ? String(phone).trim() : null, req.user.user_id]
        );

        const student = await getStudentContext(req.user.user_id);
        return res.json({ success: true, message: "Cập nhật thông tin cá nhân thành công.", data: student });
    } catch (error) {
        console.error("updateProfile student:", error);
        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({ success: false, message: "Email đã được sử dụng." });
        }
        return res.status(500).json({ success: false, message: "Không thể cập nhật thông tin cá nhân." });
    }
};

const changePassword = async (req, res) => {
    const { current_password, new_password, confirm_password } = req.body;

    if (!current_password || !new_password || !confirm_password) {
        return res.status(400).json({ success: false, message: "Vui lòng nhập đầy đủ các trường mật khẩu." });
    }
    if (String(new_password).length < 8) {
        return res.status(400).json({ success: false, message: "Mật khẩu mới phải có ít nhất 8 ký tự." });
    }
    if (new_password !== confirm_password) {
        return res.status(400).json({ success: false, message: "Mật khẩu xác nhận không khớp." });
    }
    if (current_password === new_password) {
        return res.status(400).json({ success: false, message: "Mật khẩu mới phải khác mật khẩu hiện tại." });
    }

    try {
        const [rows] = await pool.execute(
            "SELECT password_hash FROM users WHERE user_id = ? AND role = 'STUDENT' LIMIT 1",
            [req.user.user_id]
        );
        if (!rows.length) {
            return res.status(404).json({ success: false, message: "Không tìm thấy tài khoản sinh viên." });
        }

        const valid = await bcrypt.compare(current_password, rows[0].password_hash);
        if (!valid) {
            return res.status(400).json({ success: false, message: "Mật khẩu hiện tại không chính xác." });
        }

        const passwordHash = await bcrypt.hash(new_password, 10);
        await pool.execute(
            `UPDATE users
             SET password_hash = ?, must_change_password = 0
             WHERE user_id = ? AND role = 'STUDENT'`,
            [passwordHash, req.user.user_id]
        );

        return res.json({ success: true, message: "Đổi mật khẩu thành công." });
    } catch (error) {
        console.error("changePassword student:", error);
        return res.status(500).json({ success: false, message: "Không thể đổi mật khẩu." });
    }
};

module.exports = { getProfile, updateProfile, changePassword };
