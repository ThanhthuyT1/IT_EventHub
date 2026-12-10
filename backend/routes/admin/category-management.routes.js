const express = require("express");
const router = express.Router();

const {
    getAllCategories,
    createCategory,
    updateCategory,
    deleteCategory
} = require("../../controllers/admin/category-management.controller");

const {
    authenticateToken,
    authorizeRoles
} = require("../../middlewares/auth.middleware");

// Tất cả API quản lý danh mục chỉ dành cho Admin
router.use(authenticateToken, authorizeRoles("ADMIN"));

router.get("/", getAllCategories);
router.post("/", createCategory);
router.put("/:categoryId", updateCategory);
router.delete("/:categoryId", deleteCategory);

module.exports = router;
