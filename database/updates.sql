
-- ==========================================
-- IT EventHub - Database Updates
-- Admin Features
-- ==========================================

USE it_eventhub;

-- 1. Thêm các cột quản lý khóa sự kiện
ALTER TABLE events
ADD COLUMN is_locked TINYINT(1) NOT NULL DEFAULT 0,
ADD COLUMN locked_reason VARCHAR(500) DEFAULT NULL,
ADD COLUMN locked_at DATETIME DEFAULT NULL,
ADD COLUMN locked_by BIGINT DEFAULT NULL;

-- 2. Thêm khóa ngoại người thực hiện khóa sự kiện
ALTER TABLE events
ADD CONSTRAINT fk_events_locked_by
FOREIGN KEY (locked_by) REFERENCES users(user_id)
ON DELETE SET NULL
ON UPDATE CASCADE;

-- 3. Thêm người gửi thông báo
ALTER TABLE notifications
ADD COLUMN sender_id BIGINT NULL AFTER user_id;
