
const db = require("../../config/database");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const XLSX = require("xlsx");

const MAX_ROWS = 5000;

const STATUS_MAP = {
    "đang học": "STUDYING",
    "bảo lưu": "SUSPENDED",
    "thôi học": "DROPPED_OUT",
    "đã tốt nghiệp": "GRADUATED"
};

const STATUS_LABELS = {
    STUDYING: "Đang học",
    SUSPENDED: "Bảo lưu",
    DROPPED_OUT: "Thôi học",
    GRADUATED: "Đã tốt nghiệp"
};

const sendError = (res, status, message) =>
    res.status(status).json({ success: false, message });

const normalize = (value) =>
    String(value ?? "").trim();

const normalizeEmail = (value) =>
    normalize(value).toLowerCase();

const generatePassword = () =>
    crypto.randomBytes(9).toString("base64url");

// Chuẩn hóa và kiểm tra một dòng Excel
const validateRow = (row, rowNumber) => {
    const student = {
        student_code: normalize(row["Mã sinh viên"]),
        full_name: normalize(row["Họ và tên"]),
        class_name: normalize(row["Lớp"]),
        course_year: normalize(row["Năm nhập học"]),
        major: normalize(row["Ngành"]),
        email: normalizeEmail(row["Email"]),
        phone: normalize(row["Số điện thoại"]),
        study_status: STATUS_MAP[
            normalize(row["Trạng thái học tập"]).toLowerCase()
        ]
    };

    const errors = [];

    if (!student.student_code) {
        errors.push("Thiếu mã sinh viên.");
    } else if (student.student_code.length > 20) {
        errors.push("Mã sinh viên tối đa 20 ký tự.");
    }

    if (!student.full_name) {
        errors.push("Thiếu họ và tên.");
    } else if (student.full_name.length > 100) {
        errors.push("Họ và tên tối đa 100 ký tự.");
    }

    if (!student.class_name) {
        errors.push("Thiếu lớp.");
    } else if (student.class_name.length > 50) {
        errors.push("Tên lớp tối đa 50 ký tự.");
    }

    if (!/^\d{4}$/.test(student.course_year)) {
        errors.push("Năm nhập học phải có 4 chữ số, ví dụ 2023.");
    } else {
        const year = Number(student.course_year);
        if (year < 2000 || year > new Date().getFullYear() + 1) {
            errors.push("Năm nhập học không hợp lệ.");
        }
    }

    if (!student.major) {
        errors.push("Thiếu ngành.");
    } else if (student.major.length > 100) {
        errors.push("Tên ngành tối đa 100 ký tự.");
    }

    if (
        student.email &&
        (
            student.email.length > 100 ||
            !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(student.email)
        )
    ) {
        errors.push("Email không đúng định dạng.");
    }

    if (
        student.phone &&
        !/^\d{10,15}$/.test(student.phone)
    ) {
        errors.push("Số điện thoại phải gồm 10–15 chữ số.");
    }

    if (!student.study_status) {
        errors.push(
            "Trạng thái phải là: Đang học, Bảo lưu, Thôi học hoặc Đã tốt nghiệp."
        );
    }

    return {
        rowNumber,
        student,
        errors
    };
};

// Đọc và chuẩn hóa file Excel
const parseExcel = (buffer) => {
    const workbook = XLSX.read(buffer, {
        type: "buffer",
        cellDates: false
    });

    const sheet = workbook.Sheets[workbook.SheetNames[0]];

    if (!sheet) {
        throw new Error("File Excel không có trang tính.");
    }

    const rawRows = XLSX.utils.sheet_to_json(sheet, {
        defval: "",
        raw: false
    });

    if (rawRows.length === 0) {
        throw new Error("File Excel không có dữ liệu.");
    }

    if (rawRows.length > MAX_ROWS) {
        throw new Error(`File chỉ được chứa tối đa ${MAX_ROWS} sinh viên.`);
    }

    return rawRows.map((row, index) =>
        validateRow(row, index + 2)
    );
};

// Kiểm tra trùng trong file
const checkFileDuplicates = (rows) => {
    const codes = new Map();
    const emails = new Map();

    for (const item of rows) {
        const { student, rowNumber, errors } = item;

        if (student.student_code) {
            if (codes.has(student.student_code)) {
                errors.push(
                    `Mã sinh viên bị trùng với dòng ${codes.get(student.student_code)}.`
                );
            } else {
                codes.set(student.student_code, rowNumber);
            }
        }

        if (student.email) {
            if (emails.has(student.email)) {
                errors.push(
                    `Email bị trùng với dòng ${emails.get(student.email)}.`
                );
            } else {
                emails.set(student.email, rowNumber);
            }
        }
    }
};

// Kiểm tra xung đột với database
const checkDatabaseConflicts = async (connection, rows) => {
    for (const item of rows) {
        const { student, errors } = item;

        if (!student.student_code) continue;

        const [existingStudents] = await connection.execute(
            `
            SELECT
                s.student_id,
                s.user_id,
                u.username,
                u.role,
                u.email
            FROM students s
            INNER JOIN users u ON u.user_id = s.user_id
            WHERE s.student_code = ?
            LIMIT 1
            `,
            [student.student_code]
        );

        const existing = existingStudents[0];

        const [usernameUsers] = await connection.execute(
            `
            SELECT user_id, role
            FROM users
            WHERE username = ?
            LIMIT 1
            `,
            [student.student_code]
        );

        if (
            usernameUsers.length &&
            (
                !existing ||
                Number(usernameUsers[0].user_id) !== Number(existing.user_id)
            )
        ) {
            errors.push(
                "Mã sinh viên đang được sử dụng làm tên đăng nhập của tài khoản khác."
            );
        }

        if (existing && existing.role !== "STUDENT") {
            errors.push("Tài khoản liên kết không phải tài khoản sinh viên.");
        }

        if (student.email) {
            const [emailUsers] = await connection.execute(
                `
                SELECT user_id
                FROM users
                WHERE email = ?
                LIMIT 1
                `,
                [student.email]
            );

            if (
                emailUsers.length &&
                (!existing ||
                    Number(emailUsers[0].user_id) !== Number(existing.user_id))
            ) {
                errors.push("Email đã được sử dụng bởi tài khoản khác.");
            }
        }

        item.isExisting = Boolean(existing);
    }
};

// GET /api/admin/students/import/template
const downloadTemplate = (req, res) => {
    try {
        const data = [
            [
                "Mã sinh viên",
                "Họ và tên",
                "Lớp",
                "Năm nhập học",
                "Ngành",
                "Email",
                "Số điện thoại",
                "Trạng thái học tập"
            ],
            [
                "23810310205",
                "Nguyễn Văn An",
                "CNTT1",
                "2023",
                "Công nghệ thông tin",
                "an@example.com",
                "0987654321",
                "Đang học"
            ]
        ];

        const worksheet = XLSX.utils.aoa_to_sheet(data);

        worksheet["!cols"] = [
            { wch: 20 },
            { wch: 25 },
            { wch: 15 },
            { wch: 18 },
            { wch: 28 },
            { wch: 28 },
            { wch: 18 },
            { wch: 22 }
        ];

        const workbook = XLSX.utils.book_new();

        XLSX.utils.book_append_sheet(
            workbook,
            worksheet,
            "Danh sach sinh vien"
        );

        const guide = [
            ["HƯỚNG DẪN NHẬP DANH SÁCH SINH VIÊN"],
            ["Các cột bắt buộc: Mã sinh viên, Họ và tên, Lớp, Năm nhập học, Ngành, Trạng thái học tập."],
            ["Email và Số điện thoại không bắt buộc."],
            ["Năm nhập học nhập theo năm 4 chữ số, ví dụ 2023."],
            ["Trạng thái: Đang học, Bảo lưu, Thôi học, Đã tốt nghiệp."]
        ];

        XLSX.utils.book_append_sheet(
            workbook,
            XLSX.utils.aoa_to_sheet(guide),
            "Huong dan"
        );

        const buffer = XLSX.write(workbook, {
            type: "buffer",
            bookType: "xlsx"
        });

        res.setHeader(
            "Content-Disposition",
            "attachment; filename=danh_sach_sinh_vien_mau.xlsx"
        );
        res.setHeader(
            "Content-Type",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        );

        return res.send(buffer);
    } catch (error) {
        console.error("Lỗi tạo file mẫu:", error);
        return sendError(res, 500, "Không thể tạo file Excel mẫu.");
    }
};

// POST /api/admin/students/import/preview
const previewImport = async (req, res) => {
    if (!req.file) {
        return sendError(res, 400, "Vui lòng chọn file Excel.");
    }

    const extension = req.file.originalname
        .split(".")
        .pop()
        .toLowerCase();

    if (!["xlsx", "xls"].includes(extension)) {
        return sendError(res, 400, "Chỉ chấp nhận file Excel .xlsx hoặc .xls.");
    }

    let connection;

    try {
        const rows = parseExcel(req.file.buffer);

        checkFileDuplicates(rows);

        connection = await db.getConnection();

        await checkDatabaseConflicts(connection, rows);

        const validCount = rows.filter(
            (item) => item.errors.length === 0
        ).length;

        const newCount = rows.filter(
            (item) => item.errors.length === 0 && !item.isExisting
        ).length;

        const updateCount = rows.filter(
            (item) => item.errors.length === 0 && item.isExisting
        ).length;

        return res.status(200).json({
            success: true,
            message: "Đã kiểm tra dữ liệu Excel.",
            summary: {
                total: rows.length,
                valid: validCount,
                invalid: rows.length - validCount,
                newStudents: newCount,
                updatedStudents: updateCount
            },
            data: rows.map((item) => ({
                rowNumber: item.rowNumber,
                ...item.student,
                study_status_label: STATUS_LABELS[item.student.study_status],
                isExisting: item.isExisting || false,
                errors: item.errors
            }))
        });
    } catch (error) {
        console.error("Lỗi xem trước Excel:", error);
        return sendError(
            res,
            400,
            error.message || "Không thể đọc file Excel."
        );
    } finally {
        if (connection) connection.release();
    }
};

// POST /api/admin/students/import/confirm
const confirmImport = async (req, res) => {
    const { rows } = req.body;

    if (!Array.isArray(rows) || rows.length === 0) {
        return sendError(res, 400, "Không có dữ liệu để nhập.");
    }

    if (rows.length > MAX_ROWS) {
        return sendError(res, 400, "Số lượng sinh viên vượt giới hạn.");
    }

    let connection;
    let transactionStarted = false;

    try {
        // Kiểm tra lại toàn bộ dữ liệu do client gửi lên
        const checkedRows = rows.map((row, index) => {
            const source = {
                "Mã sinh viên": row.student_code,
                "Họ và tên": row.full_name,
                "Lớp": row.class_name,
                "Năm nhập học": row.course_year,
                "Ngành": row.major,
                "Email": row.email,
                "Số điện thoại": row.phone,
                "Trạng thái học tập":
                    STATUS_LABELS[row.study_status] || row.study_status
            };

            return validateRow(source, index + 2);
        });

        checkFileDuplicates(checkedRows);

        const invalidRows = checkedRows.filter(
            (item) => item.errors.length > 0
        );

        if (invalidRows.length) {
            return res.status(400).json({
                success: false,
                message: "Dữ liệu không hợp lệ. Vui lòng xem lại file.",
                data: invalidRows.map((item) => ({
                    rowNumber: item.rowNumber,
                    errors: item.errors
                }))
            });
        }

        connection = await db.getConnection();
        await connection.beginTransaction();
        transactionStarted = true;

        // Khóa và kiểm tra lại các mã sinh viên trước khi ghi
        await checkDatabaseConflicts(connection, checkedRows);

        const conflicts = checkedRows.filter(
            (item) => item.errors.length > 0
        );

        if (conflicts.length) {
            throw new Error(
                `Dữ liệu phát sinh xung đột tại dòng ${conflicts[0].rowNumber}: ${conflicts[0].errors.join(" ")}`
            );
        }

        const credentials = [];
        let createdCount = 0;
        let updatedCount = 0;

        for (const item of checkedRows) {
            const student = item.student;

            const [existingRows] = await connection.execute(
                `
                SELECT
                    s.student_id,
                    s.user_id,
                    u.role
                FROM students s
                INNER JOIN users u ON u.user_id = s.user_id
                WHERE s.student_code = ?
                LIMIT 1
                FOR UPDATE
                `,
                [student.student_code]
            );

            if (existingRows.length) {
                const existing = existingRows[0];

                if (existing.role !== "STUDENT") {
                    throw new Error(
                        `Tài khoản của mã ${student.student_code} không hợp lệ.`
                    );
                }

                await connection.execute(
                    `
                    UPDATE users
                    SET
                        full_name = ?,
                        email = COALESCE(NULLIF(?, ''), email),
                        phone = COALESCE(NULLIF(?, ''), phone)
                    WHERE user_id = ?
                    `,
                    [
                        student.full_name,
                        student.email,
                        student.phone,
                        existing.user_id
                    ]
                );

                await connection.execute(
                    `
                    UPDATE students
                    SET
                        class_name = ?,
                        course_year = ?,
                        major = ?,
                        study_status = ?
                    WHERE student_id = ?
                    `,
                    [
                        student.class_name,
                        student.course_year,
                        student.major,
                        student.study_status,
                        existing.student_id
                    ]
                );

                updatedCount++;
                continue;
            }

            // Sinh viên mới: username chính là mã sinh viên
            const initialPassword = generatePassword();
            const passwordHash = await bcrypt.hash(initialPassword, 10);

            const [userResult] = await connection.execute(
                `
                INSERT INTO users (
                    username,
                    password_hash,
                    email,
                    full_name,
                    phone,
                    role,
                    status,
                    must_change_password
                )
                VALUES (?, ?, ?, ?, ?, 'STUDENT', 'ACTIVE', 1)
                `,
                [
                    student.student_code,
                    passwordHash,
                    student.email || null,
                    student.full_name,
                    student.phone || null
                ]
            );

            const [studentResult] = await connection.execute(
                `
                INSERT INTO students (
                    user_id,
                    student_code,
                    class_name,
                    course_year,
                    major,
                    study_status
                )
                VALUES (?, ?, ?, ?, ?, ?)
                `,
                [
                    userResult.insertId,
                    student.student_code,
                    student.class_name,
                    student.course_year,
                    student.major,
                    student.study_status
                ]
            );

            credentials.push({
                student_code: student.student_code,
                full_name: student.full_name,
                username: student.student_code,
                initial_password: initialPassword,
                student_id: studentResult.insertId
            });

            createdCount++;
        }

        await connection.commit();
        transactionStarted = false;

        return res.status(200).json({
            success: true,
            message: "Nhập danh sách sinh viên thành công.",
            summary: {
                total: checkedRows.length,
                created: createdCount,
                updated: updatedCount
            },
            credentials
        });
    } catch (error) {
        if (connection && transactionStarted) {
            await connection.rollback();
        }

        console.error("Lỗi xác nhận nhập sinh viên:", error);

        return sendError(
            res,
            400,
            error.message || "Không thể nhập danh sách sinh viên."
        );
    } finally {
        if (connection) connection.release();
    }
};

module.exports = {
    downloadTemplate,
    previewImport,
    confirmImport
};
