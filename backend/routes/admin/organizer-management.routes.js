
const express = require("express");
const router = express.Router();

const {
    getOrganizers,
    getOrganizations,
    createOrganizer,
    updateOrganizer,
    updateOrganizerStatus,
    deleteOrganizer
} = require("../../controllers/admin/organizer-management.controller");

const {
    authenticateToken,
    authorizeRoles
} = require("../../middlewares/auth.middleware");

router.use(authenticateToken, authorizeRoles("ADMIN"));

// Danh sách tổ chức
router.get("/organizations", getOrganizations);

// A12 - Danh sách Organizer
router.get("/", getOrganizers);

// A13 - Tạo Organizer
router.post("/", createOrganizer);

// A14 - Sửa thông tin Organizer
router.put("/:id", updateOrganizer);

// A15 - Khóa / mở khóa Organizer
router.patch("/:id/status", updateOrganizerStatus);

// A16 - Xóa Organizer
router.delete("/:id", deleteOrganizer);

module.exports = router;
