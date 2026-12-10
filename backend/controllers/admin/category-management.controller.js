const db = require("../../config/database");

// A04 - Quản lý danh mục sự kiện

const getAllCategories = async (req, res) => {
    try {
        const [categories] = await db.query(`
            SELECT
                c.category_id,
                c.category_name,
                c.description,
                c.created_at,
                COUNT(e.event_id) AS event_count
            FROM categories c
            LEFT JOIN events e ON e.category_id = c.category_id
            GROUP BY
                c.category_id,
                c.category_name,
                c.description,
                c.created_at
            ORDER BY c.category_name ASC
        `);

        return res.status(200).json({
            success: true,
            message: "Lấy danh sách danh mục thành công.",
            data: categories
        });
    } catch (error) {
        console.error("Lỗi lấy danh sách danh mục:", error);
        return res.status(500).json({
            success: false,
            message: "Không thể lấy danh sách danh mục."
        });
    }
};

const createCategory = async (req, res) => {
    try {
        const categoryName = String(req.body.category_name || "").trim();
        const description = String(req.body.description || "").trim();

        if (!categoryName) {
            return res.status(400).json({
                success: false,
                field: "category_name",
                message: "Vui lòng nhập tên danh mục."
            });
        }

        if (categoryName.length > 100) {
            return res.status(400).json({
                success: false,
                field: "category_name",
                message: "Tên danh mục không được vượt quá 100 ký tự."
            });
        }

        const [result] = await db.query(
            `INSERT INTO categories (category_name, description)
             VALUES (?, ?)`,
            [categoryName, description || null]
        );

        return res.status(201).json({
            success: true,
            message: "Thêm danh mục thành công.",
            data: { category_id: result.insertId }
        });
    } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                success: false,
                field: "category_name",
                message: "Tên danh mục đã tồn tại."
            });
        }

        console.error("Lỗi tạo danh mục:", error);
        return res.status(500).json({
            success: false,
            message: "Không thể tạo danh mục."
        });
    }
};

const updateCategory = async (req, res) => {
    try {
        const { categoryId } = req.params;
        const categoryName = String(req.body.category_name || "").trim();
        const description = String(req.body.description || "").trim();

        if (!categoryName) {
            return res.status(400).json({
                success: false,
                field: "category_name",
                message: "Vui lòng nhập tên danh mục."
            });
        }

        if (categoryName.length > 100) {
            return res.status(400).json({
                success: false,
                field: "category_name",
                message: "Tên danh mục không được vượt quá 100 ký tự."
            });
        }

        const [result] = await db.query(
            `UPDATE categories
             SET category_name = ?, description = ?
             WHERE category_id = ?`,
            [categoryName, description || null, categoryId]
        );

        if (result.affectedRows === 0) {
            const [rows] = await db.query(
                "SELECT category_id FROM categories WHERE category_id = ?",
                [categoryId]
            );

            if (rows.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: "Không tìm thấy danh mục."
                });
            }
        }

        return res.status(200).json({
            success: true,
            message: "Cập nhật danh mục thành công."
        });
    } catch (error) {
        if (error.code === "ER_DUP_ENTRY") {
            return res.status(409).json({
                success: false,
                field: "category_name",
                message: "Tên danh mục đã tồn tại."
            });
        }

        console.error("Lỗi cập nhật danh mục:", error);
        return res.status(500).json({
            success: false,
            message: "Không thể cập nhật danh mục."
        });
    }
};

const deleteCategory = async (req, res) => {
    try {
        const { categoryId } = req.params;

        const [categories] = await db.query(
            "SELECT category_id FROM categories WHERE category_id = ?",
            [categoryId]
        );

        if (categories.length === 0) {
            return res.status(404).json({
                success: false,
                message: "Không tìm thấy danh mục."
            });
        }

        const [usedRows] = await db.query(
            "SELECT COUNT(*) AS event_count FROM events WHERE category_id = ?",
            [categoryId]
        );

        const eventCount = Number(usedRows[0].event_count || 0);

        if (eventCount > 0) {
            return res.status(409).json({
                success: false,
                message: `Không thể xóa danh mục vì đang được sử dụng bởi ${eventCount} sự kiện.`
            });
        }

        await db.query(
            "DELETE FROM categories WHERE category_id = ?",
            [categoryId]
        );

        return res.status(200).json({
            success: true,
            message: "Xóa danh mục thành công."
        });
    } catch (error) {
        console.error("Lỗi xóa danh mục:", error);
        return res.status(500).json({
            success: false,
            message: "Không thể xóa danh mục."
        });
    }
};

module.exports = {
    getAllCategories,
    createCategory,
    updateCategory,
    deleteCategory
};
