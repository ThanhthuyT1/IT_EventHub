
-- Migration: Gán tổ chức cho các Organizer cũ
-- Database: it_eventhub
-- Organization ID: 1 - CLB Công nghệ thông tin EPU

USE it_eventhub;

START TRANSACTION;

-- Gán tổ chức cho Org01 và NiHa nếu chưa có thành viên tổ chức
INSERT INTO organization_members (
    organization_id,
    user_id,
    member_role
)
SELECT
    1,
    u.user_id,
    'MEMBER'
FROM users u
WHERE u.username IN ('Org01', 'NiHa')
  AND u.role = 'ORGANIZER'
  AND NOT EXISTS (
      SELECT 1
      FROM organization_members om
      WHERE om.user_id = u.user_id
  );

COMMIT;

-- Kiểm tra kết quả
SELECT
    u.user_id,
    u.username,
    u.role,
    om.organization_id,
    o.organization_name,
    om.member_role
FROM users u
LEFT JOIN organization_members om
    ON u.user_id = om.user_id
LEFT JOIN organizations o
    ON om.organization_id = o.organization_id
WHERE u.role = 'ORGANIZER'
ORDER BY u.user_id;
