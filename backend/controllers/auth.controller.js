
const pool = require("../config/database");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");

// ======================================
// ĐĂNG KÝ TÀI KHOẢN SINH VIÊN
// ======================================
const register = async (req, res) => {
    const {
        username,
        password,
        email,
        full_name,
        phone,
        student_code,
        class_name,
        course_year,
        major
    } = req.body;

    // 1. Kiểm tra dữ liệu bắt buộc
    if (!username || !password || !email || !full_name || !student_code) {
        return res.status(400).json({
            success: false,
            message: "Vui lòng nhập đầy đủ các thông tin bắt buộc."
        });
    }

    // 2. Kiểm tra định dạng dữ liệu
    if (username.trim().length < 4) {
        return res.status(400).json({
            success: false,
            message: "Tên đăng nhập phải có ít nhất 4 ký tự."
        });
    }

    if (password.length < 8) {
        return res.status(400).json({
            success: false,
            message: "Mật khẩu phải có ít nhất 8 ký tự."
        });
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!emailRegex.test(email.trim())) {
        return res.status(400).json({
            success: false,
            message: "Email không đúng định dạng."
        });
    }

    let connection;
    let transactionStarted = false;

    try {
        connection = await pool.getConnection();

        // 3. Kiểm tra tài khoản đã tồn tại
        const [existingUser] = await connection.execute(
            `SELECT user_id
             FROM users
             WHERE username = ? OR email = ?
             LIMIT 1`,
            [username.trim(), email.trim()]
        );

        if (existingUser.length > 0) {
            return res.status(409).json({
                success: false,
                message: "Tên đăng nhập hoặc email đã được sử dụng."
            });
        }

        // 4. Kiểm tra mã sinh viên đã tồn tại
        const [existingStudent] = await connection.execute(
            `SELECT student_id
             FROM students
             WHERE student_code = ?
             LIMIT 1`,
            [student_code.trim()]
        );

        if (existingStudent.length > 0) {
            return res.status(409).json({
                success: false,
                message: "Mã sinh viên đã được đăng ký."
            });
        }

        // 5. Mã hóa mật khẩu
        const passwordHash = await bcrypt.hash(password, 10);

        // 6. Bắt đầu transaction
        await connection.beginTransaction();
        transactionStarted = true;

        // 7. Thêm tài khoản vào bảng users
        const [userResult] = await connection.execute(
            `INSERT INTO users
            (
                username,
                password_hash,
                email,
                full_name,
                phone,
                role,
                status
            )
            VALUES (?, ?, ?, ?, ?, 'STUDENT', 'ACTIVE')`,
            [
                username.trim(),
                passwordHash,
                email.trim(),
                full_name.trim(),
                phone ? phone.trim() : null
            ]
        );

        const userId = userResult.insertId;

        // 8. Thêm thông tin vào bảng students
        await connection.execute(
            `INSERT INTO students
            (
                user_id,
                student_code,
                class_name,
                course_year,
                major
            )
            VALUES (?, ?, ?, ?, ?)`,
            [
                userId,
                student_code.trim(),
                class_name ? class_name.trim() : null,
                course_year ? course_year.trim() : null,
                major ? major.trim() : null
            ]
        );

        // 9. Hoàn tất transaction
        await connection.commit();
        transactionStarted = false;

        return res.status(201).json({
            success: true,
            message: "Đăng ký tài khoản thành công!",
            data: {
                user_id: userId,
                username: username.trim(),
                full_name: full_name.trim(),
                email: email.trim(),
                student_code: student_code.trim(),
                role: "STUDENT"
            }
        });

    } catch (error) {
        if (connection && transactionStarted) {
            await connection.rollback();
        }

        console.error("Lỗi đăng ký:", error);

        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                success: false,
                message: "Tên đăng nhập, email hoặc mã sinh viên đã tồn tại."
            });
        }

        return res.status(500).json({
            success: false,
            message: "Đăng ký thất bại. Vui lòng thử lại."
        });

    } finally {
        if (connection) {
            connection.release();
        }
    }
};

// ======================================
// ĐĂNG NHẬP TÀI KHOẢN
// ======================================
const login = async (req, res) => {
    const { username, password } = req.body;

    // 1. Kiểm tra dữ liệu đầu vào
    if (!username || !password) {
        return res.status(400).json({
            success: false,
            message: "Vui lòng nhập tên đăng nhập và mật khẩu."
        });
    }

    // 2. Kiểm tra JWT_SECRET
    if (!process.env.JWT_SECRET) {
        console.error("Chưa cấu hình JWT_SECRET trong file .env");

        return res.status(500).json({
            success: false,
            message: "Máy chủ chưa được cấu hình xác thực."
        });
    }

    try {
        // 3. Tìm tài khoản bằng username hoặc email
        const [users] = await pool.execute(
            `SELECT
                user_id,
                username,
                password_hash,
                email,
                full_name,
                role,
                status
             FROM users
             WHERE username = ? OR email = ?
             LIMIT 1`,
            [username.trim(), username.trim()]
        );

        if (users.length === 0) {
            return res.status(401).json({
                success: false,
                message: "Tên đăng nhập hoặc mật khẩu không chính xác."
            });
        }

        const user = users[0];

        // 4. Kiểm tra trạng thái tài khoản
        if (user.status !== "ACTIVE") {
            return res.status(403).json({
                success: false,
                message: "Tài khoản của bạn hiện đang bị khóa."
            });
        }

        // 5. Kiểm tra mật khẩu bằng bcrypt
        const isPasswordValid = await bcrypt.compare(
            password,
            user.password_hash
        );

        if (!isPasswordValid) {
            return res.status(401).json({
                success: false,
                message: "Tên đăng nhập hoặc mật khẩu không chính xác."
            });
        }

        // 6. Tạo JWT
        const token = jwt.sign(
            {
                user_id: user.user_id,
                username: user.username,
                role: user.role
            },
            process.env.JWT_SECRET,
            {
                expiresIn: "1d"
            }
        );

        // 7. Trả kết quả đăng nhập
        return res.status(200).json({
            success: true,
            message: "Đăng nhập thành công!",
            data: {
                token,
                user: {
                    user_id: user.user_id,
                    username: user.username,
                    full_name: user.full_name,
                    email: user.email,
                    role: user.role
                }
            }
        });

    } catch (error) {
        console.error("Lỗi đăng nhập:", error);

        return res.status(500).json({
            success: false,
            message: "Đăng nhập thất bại. Vui lòng thử lại."
        });
    }
};


// ======================================
// LẤY THÔNG TIN NGƯỜI DÙNG HIỆN TẠI
// ======================================
const getCurrentUser = async (req, res) => {
    try {
        const [users] = await pool.execute(
            `SELECT
                user_id,
                username,
                email,
                full_name,
                phone,
                role,
                status
             FROM users
             WHERE user_id = ?
             LIMIT 1`,
            [req.user.user_id]
        );

        if (users.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Không tìm thấy tài khoản."
            });
        }

        const user = users[0];

        if (user.status !== "ACTIVE") {
            return res.status(403).json({
                success: false,
                message: "Tài khoản hiện không hoạt động."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Lấy thông tin tài khoản thành công.",
            data: user
        });

    } catch (error) {
        console.error("Lỗi lấy thông tin người dùng:", error);

        return res.status(500).json({
            success: false,
            message: "Không thể lấy thông tin tài khoản."
        });
    }
};

module.exports = {
    register,
    login,
    getCurrentUser
};