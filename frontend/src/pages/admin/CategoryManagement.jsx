import { useEffect, useMemo, useState } from "react";
import api from "../../services/api";
import "./CategoryManagement.css";

const EMPTY_FORM = {
    category_name: "",
    description: ""
};

function CategoryManagement() {
    const [categories, setCategories] = useState([]);
    const [keyword, setKeyword] = useState("");
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [actionId, setActionId] = useState(null);
    const [pageError, setPageError] = useState("");
    const [successMessage, setSuccessMessage] = useState("");
    const [view, setView] = useState("list");
    const [editingCategory, setEditingCategory] = useState(null);
    const [form, setForm] = useState(EMPTY_FORM);
    const [fieldError, setFieldError] = useState("");

    const authConfig = () => ({
        headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`
        }
    });

    const fetchCategories = async () => {
        try {
            setLoading(true);
            setPageError("");

            const response = await api.get(
                "/admin/categories",
                authConfig()
            );

            if (response.data.success) {
                setCategories(response.data.data || []);
            }
        } catch (error) {
            setPageError(
                error.response?.data?.message ||
                "Không thể tải danh sách danh mục."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchCategories();
    }, []);

    const filteredCategories = useMemo(() => {
        const search = keyword.trim().toLowerCase();

        if (!search) return categories;

        return categories.filter((item) =>
            item.category_name?.toLowerCase().includes(search) ||
            item.description?.toLowerCase().includes(search)
        );
    }, [categories, keyword]);

    const totalEvents = categories.reduce(
        (sum, item) => sum + Number(item.event_count || 0),
        0
    );

    const openCreate = () => {
        setEditingCategory(null);
        setForm(EMPTY_FORM);
        setFieldError("");
        setPageError("");
        setSuccessMessage("");
        setView("form");
    };

    const openEdit = (category) => {
        setEditingCategory(category);
        setForm({
            category_name: category.category_name || "",
            description: category.description || ""
        });
        setFieldError("");
        setPageError("");
        setSuccessMessage("");
        setView("form");
    };

    const backToList = () => {
        if (submitting) return;
        setView("list");
        setEditingCategory(null);
        setForm(EMPTY_FORM);
        setFieldError("");
    };

    const handleSubmit = async (event) => {
        event.preventDefault();
        setPageError("");
        setSuccessMessage("");
        setFieldError("");

        const categoryName = form.category_name.trim();

        if (!categoryName) {
            setFieldError("Vui lòng nhập tên danh mục.");
            return;
        }

        if (categoryName.length > 100) {
            setFieldError("Tên danh mục không được vượt quá 100 ký tự.");
            return;
        }

        try {
            setSubmitting(true);

            const payload = {
                category_name: categoryName,
                description: form.description.trim()
            };

            const response = editingCategory
                ? await api.put(
                    `/admin/categories/${editingCategory.category_id}`,
                    payload,
                    authConfig()
                )
                : await api.post(
                    "/admin/categories",
                    payload,
                    authConfig()
                );

            if (response.data.success) {
                setSuccessMessage(response.data.message);
                setView("list");
                setEditingCategory(null);
                setForm(EMPTY_FORM);
                await fetchCategories();
                setSuccessMessage(response.data.message);
            }
        } catch (error) {
            const data = error.response?.data;

            if (data?.field === "category_name") {
                setFieldError(data.message);
            } else {
                setPageError(data?.message || "Không thể lưu danh mục.");
            }
        } finally {
            setSubmitting(false);
        }
    };

    const handleDelete = async (category) => {
        if (Number(category.event_count) > 0) {
            window.alert(
                `Danh mục này đang được sử dụng bởi ${category.event_count} sự kiện nên không thể xóa.`
            );
            return;
        }

        if (!window.confirm(
            `Bạn có chắc chắn muốn xóa danh mục "${category.category_name}"?`
        )) return;

        try {
            setActionId(category.category_id);
            setPageError("");
            setSuccessMessage("");

            const response = await api.delete(
                `/admin/categories/${category.category_id}`,
                authConfig()
            );

            if (response.data.success) {
                setSuccessMessage(response.data.message);
                await fetchCategories();
            }
        } catch (error) {
            setPageError(
                error.response?.data?.message ||
                "Không thể xóa danh mục."
            );
        } finally {
            setActionId(null);
        }
    };

    return (
        <div className="cat-content">
            {successMessage && (
                <div className="cat-alert success">{successMessage}</div>
            )}

            {pageError && (
                <div className="cat-alert error">{pageError}</div>
            )}

            {view === "list" ? (
                <>
                    <div className="cat-heading">
                        <div>
                            <span className="cat-eyebrow">QUẢN LÝ HỆ THỐNG</span>
                            <h2>Quản lý danh mục</h2>
                            <p>
                                Quản lý các nhóm sự kiện được sử dụng trên
                                IT EventHub – EPU.
                            </p>
                        </div>

                        <button className="cat-btn primary" onClick={openCreate}>
                            + Thêm danh mục
                        </button>
                    </div>

                    <div className="cat-stats">
                        <div className="cat-stat">
                            <span>Tổng danh mục</span>
                            <strong>{categories.length}</strong>
                        </div>
                        <div className="cat-stat">
                            <span>Sự kiện đã phân loại</span>
                            <strong>{totalEvents}</strong>
                        </div>
                        <div className="cat-stat">
                            <span>Đang hiển thị</span>
                            <strong>{filteredCategories.length}</strong>
                        </div>
                    </div>

                    <section className="cat-card">
                        <div className="cat-card-heading">
                            <div>
                                <h3>Danh sách danh mục</h3>
                                <p>
                                    Có {filteredCategories.length} danh mục phù hợp.
                                </p>
                            </div>
                            <button
                                className="cat-btn secondary"
                                onClick={fetchCategories}
                                disabled={loading}
                            >
                                ↻ Làm mới
                            </button>
                        </div>

                        <div className="cat-toolbar">
                            <input
                                value={keyword}
                                onChange={(event) => setKeyword(event.target.value)}
                                placeholder="Tìm theo tên hoặc mô tả danh mục..."
                            />
                        </div>

                        {loading ? (
                            <div className="cat-empty">Đang tải danh sách...</div>
                        ) : filteredCategories.length === 0 ? (
                            <div className="cat-empty">
                                {categories.length === 0
                                    ? "Chưa có danh mục nào."
                                    : "Không tìm thấy danh mục phù hợp."}
                            </div>
                        ) : (
                            <div className="cat-table-wrap">
                                <table className="cat-table">
                                    <thead>
                                        <tr>
                                            <th>STT</th>
                                            <th>Tên danh mục</th>
                                            <th>Mô tả</th>
                                            <th>Số sự kiện</th>
                                            <th>Ngày tạo</th>
                                            <th>Thao tác</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredCategories.map((item, index) => (
                                            <tr key={item.category_id}>
                                                <td>{index + 1}</td>
                                                <td className="cat-name">
                                                    {item.category_name}
                                                </td>
                                                <td className="cat-description">
                                                    {item.description || "Chưa có mô tả"}
                                                </td>
                                                <td>
                                                    <span className="cat-count">
                                                        {Number(item.event_count || 0)}
                                                    </span>
                                                </td>
                                                <td>
                                                    {item.created_at
                                                        ? new Date(item.created_at).toLocaleDateString("vi-VN")
                                                        : "—"}
                                                </td>
                                                <td>
                                                    <div className="cat-actions">
                                                        <button
                                                            className="edit"
                                                            onClick={() => openEdit(item)}
                                                        >
                                                            Sửa
                                                        </button>
                                                        <button
                                                            className="delete"
                                                            onClick={() => handleDelete(item)}
                                                            disabled={
                                                                actionId === item.category_id ||
                                                                Number(item.event_count) > 0
                                                            }
                                                            title={
                                                                Number(item.event_count) > 0
                                                                    ? "Không thể xóa danh mục đang được sử dụng"
                                                                    : "Xóa danh mục"
                                                            }
                                                        >
                                                            Xóa
                                                        </button>
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>
                </>
            ) : (
                <section className="cat-form-screen">
                    <button
                        className="cat-back"
                        onClick={backToList}
                        disabled={submitting}
                    >
                        ← Quay lại danh sách
                    </button>

                    <div className="cat-form-title">
                        <span className="cat-eyebrow">
                            {editingCategory ? "CẬP NHẬT DANH MỤC" : "TẠO DANH MỤC MỚI"}
                        </span>
                        <h2>
                            {editingCategory ? "Chỉnh sửa danh mục" : "Thêm danh mục mới"}
                        </h2>
                        <p>Nhập tên và mô tả cho danh mục sự kiện.</p>
                    </div>

                    <form className="cat-form-card" onSubmit={handleSubmit}>
                        <div className="cat-field">
                            <label htmlFor="category-name">
                                Tên danh mục <span>*</span>
                            </label>
                            <input
                                id="category-name"
                                value={form.category_name}
                                onChange={(event) => {
                                    setForm((prev) => ({
                                        ...prev,
                                        category_name: event.target.value
                                    }));
                                    setFieldError("");
                                }}
                                placeholder="Ví dụ: Công nghệ"
                                maxLength={100}
                                className={fieldError ? "has-error" : ""}
                                autoFocus
                            />
                            {fieldError && (
                                <small className="cat-field-error">{fieldError}</small>
                            )}
                            <small className="cat-field-hint">
                                Tên danh mục không quá 100 ký tự và không được trùng.
                            </small>
                        </div>

                        <div className="cat-field">
                            <label htmlFor="category-description">Mô tả</label>
                            <textarea
                                id="category-description"
                                rows={5}
                                value={form.description}
                                onChange={(event) => setForm((prev) => ({
                                    ...prev,
                                    description: event.target.value
                                }))}
                                placeholder="Mô tả ngắn về nhóm sự kiện thuộc danh mục này..."
                            />
                        </div>

                        <div className="cat-form-note">
                            Danh mục đang được sự kiện sử dụng vẫn có thể chỉnh sửa,
                            nhưng không thể xóa.
                        </div>

                        <div className="cat-form-actions">
                            <button
                                type="button"
                                className="cat-btn secondary"
                                onClick={backToList}
                                disabled={submitting}
                            >
                                Hủy
                            </button>
                            <button
                                type="submit"
                                className="cat-btn primary"
                                disabled={submitting}
                            >
                                {submitting
                                    ? "Đang lưu..."
                                    : editingCategory
                                        ? "Lưu thay đổi"
                                        : "Tạo danh mục"}
                            </button>
                        </div>
                    </form>
                </section>
            )}
        </div>
    );
}

export default CategoryManagement;
