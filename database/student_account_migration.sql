
USE it_eventhub;

-- =========================================
-- 1. BỔ SUNG TRẠNG THÁI HỌC TẬP
-- =========================================

ALTER TABLE students
ADD COLUMN study_status
ENUM(
    'STUDYING',
    'SUSPENDED',
    'DROPPED_OUT',
    'GRADUATED'
)
NOT NULL DEFAULT 'STUDYING';


-- =========================================
-- 2. BỔ SUNG YÊU CẦU ĐỔI MẬT KHẨU
-- =========================================

ALTER TABLE users
ADD COLUMN must_change_password
TINYINT(1)
NOT NULL DEFAULT 0;


-- =========================================
-- 3. KIỂM TRA KẾT QUẢ
-- =========================================

DESCRIBE users;

DESCRIBE students;

SELECT
    student_id,
    user_id,
    student_code,
    class_name,
    course_year,
    major,
    study_status
FROM students;
