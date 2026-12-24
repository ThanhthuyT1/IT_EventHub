
import { useEffect, useMemo, useState } from "react";
import api from "../../services/api";
import "./OrganizerManagement.css";

const EMPTY_FORM = {
    full_name: "",
    username: "",
    email: "",
    phone: "",
    password: "",
    organization_name: ""
};

const validateField = (name, value, isEdit) => {
    const text = String(value ?? "").trim();

    switch (name) {
        case "full_name":
            if (!text) return "Vui lòng nhập họ và tên.";
            if (text.length < 2) return "Họ và tên phải có ít nhất 2 ký tự.";
            if (text.length > 100) return "Họ và tên không được vượt quá 100 ký tự.";
            return "";

        case "username":
            if (!text) return "Vui lòng nhập tên đăng nhập.";
            if (text.length < 3 || text.length > 50) {
                return "Tên đăng nhập phải từ 3 đến 50 ký tự.";
            }
            if (!/^[a-zA-Z0-9_.]+$/.test(text)) {
                return "Chỉ được dùng chữ không dấu, số, dấu chấm và gạch dưới.";
            }
            return "";

        case "email":
            if (!text) return "Vui lòng nhập email.";
            if (text.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(text)) {
                return "Email không đúng định dạng.";
            }
            return "";

        case "phone":
            if (text && !/^[0-9]{10,15}$/.test(text)) {
                return "Số điện thoại phải gồm 10–15 chữ số.";
            }
            return "";

        case "organization_name":
            if (!text) return "Vui lòng nhập tên CLB, tổ chức.";
            if (text.length > 150) {
                return "Tên CLB, tổ chức không được vượt quá 150 ký tự.";
            }
            return "";

        case "password":
            if (!isEdit && !value) return "Vui lòng nhập mật khẩu.";
            if (value && value.length < 6) {
                return "Mật khẩu phải có ít nhất 6 ký tự.";
            }
            return "";

        default:
            return "";
    }
};

function OrganizerManagement() {
    const [organizers, setOrganizers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [pageError, setPageError] = useState("");
    const [successMessage, setSuccessMessage] = useState("");

    const [keyword, setKeyword] = useState("");
    const [statusFilter, setStatusFilter] = useState("ALL");

    const [view, setView] = useState("list");
    const [editingOrganizer, setEditingOrganizer] = useState(null);

    const [form, setForm] = useState(EMPTY_FORM);
    const [errors, setErrors] = useState({});
    const [submitting, setSubmitting] = useState(false);
    const [actionId, setActionId] = useState(null);

    const authConfig = () => ({
        headers: {
            Authorization: `Bearer ${localStorage.getItem("token")}`
        }
    });

    // Lấy danh sách Organizer
    const fetchOrganizers = async () => {
        try {
            setLoading(true);
            setPageError("");

            const response = await api.get(
                "/admin/organizers",
                authConfig()
            );

            if (response.data.success) {
                setOrganizers(response.data.data || []);
            }
        } catch (error) {
            setPageError(
                error.response?.data?.message ||
                "Không thể tải danh sách Organizer."
            );
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchOrganizers();
    }, []);

    // Tìm kiếm và lọc Organizer
    const filteredOrganizers = useMemo(() => {
        const search = keyword.trim().toLowerCase();

        return organizers.filter((item) => {
            const displayName =
                `${item.full_name || ""} ${item.organization_name || ""}`.toLowerCase();

            const matchesKeyword =
                !search ||
                displayName.includes(search) ||
                item.full_name?.toLowerCase().includes(search) ||
                item.username?.toLowerCase().includes(search) ||
                item.email?.toLowerCase().includes(search) ||
                item.phone?.toLowerCase().includes(search) ||
                item.organization_name?.toLowerCase().includes(search);

            const matchesStatus =
                statusFilter === "ALL" ||
                item.status === statusFilter;

            return matchesKeyword && matchesStatus;
        });
    }, [organizers, keyword, statusFilter]);

    // Mở form thêm mới
    const openCreateForm = () => {
        setEditingOrganizer(null);
        setForm(EMPTY_FORM);
        setErrors({});
        setPageError("");
        setSuccessMessage("");
        setView("form");
    };

    // Mở form chỉnh sửa
    const openEditForm = (organizer) => {
        setEditingOrganizer(organizer);

        setForm({
            full_name: organizer.full_name || "",
            username: organizer.username || "",
            email: organizer.email || "",
            phone: organizer.phone || "",
            password: "",
            organization_name: organizer.organization_name || ""
        });

        setErrors({});
        setPageError("");
        setSuccessMessage("");
        setView("form");
    };

    // Quay lại danh sách
    const backToList = () => {
        if (submitting) return;

        setView("list");
        setEditingOrganizer(null);
        setForm(EMPTY_FORM);
        setErrors({});
        setPageError("");
    };

    // Thay đổi dữ liệu form
    const handleChange = (event) => {
        const { name, value } = event.target;

        setForm((previous) => ({
            ...previous,
            [name]: value
        }));

        setErrors((previous) => {
            if (!previous[name]) return previous;

            return {
                ...previous,
                [name]: validateField(
                    name,
                    value,
                    Boolean(editingOrganizer)
                )
            };
        });

        setPageError("");
    };

    // Kiểm tra khi rời khỏi trường nhập
    const handleBlur = (event) => {
        const { name, value } = event.target;

        setErrors((previous) => ({
            ...previous,
            [name]: validateField(
                name,
                value,
                Boolean(editingOrganizer)
            )
        }));
    };

    // Kiểm tra toàn bộ form
    const validateForm = () => {
        const newErrors = {};

        Object.keys(form).forEach((name) => {
            const message = validateField(
                name,
                form[name],
                Boolean(editingOrganizer)
            );

            if (message) newErrors[name] = message;
        });

        setErrors(newErrors);

        return Object.keys(newErrors).length === 0;
    };

    // Tạo mới hoặc cập nhật Organizer
    const handleSubmit = async (event) => {
        event.preventDefault();

        setPageError("");
        setSuccessMessage("");

        if (!validateForm()) return;

        try {
            setSubmitting(true);

            const payload = {
                full_name: form.full_name.trim(),
                username: form.username.trim(),
                email: form.email.trim().toLowerCase(),
                phone: form.phone.trim(),
                organization_name: form.organization_name.trim()
            };

            if (form.password) {
                payload.password = form.password;
            }

            let response;

            if (editingOrganizer) {
                response = await api.put(
                    `/admin/organizers/${editingOrganizer.user_id}`,
                    payload,
                    authConfig()
                );
            } else {
                response = await api.post(
                    "/admin/organizers",
                    payload,
                    authConfig()
                );
            }

            if (response.data.success) {
                setSuccessMessage(
                    editingOrganizer
                        ? "Cập nhật Organizer thành công."
                        : "Tạo tài khoản Organizer thành công."
                );

                setView("list");
                setEditingOrganizer(null);
                setForm(EMPTY_FORM);
                setErrors({});

                await fetchOrganizers();
            }
        } catch (error) {
            const data = error.response?.data;

            if (data?.field) {
                setErrors((previous) => ({
                    ...previous,
                    [data.field]: data.message
                }));
            } else {
                setPageError(
                    data?.message || "Không thể lưu thông tin Organizer."
                );
            }
        } finally {
            setSubmitting(false);
        }
    };

    // Khóa hoặc mở khóa tài khoản
    const handleToggleStatus = async (organizer) => {
        const nextStatus =
            organizer.status === "ACTIVE" ? "LOCKED" : "ACTIVE";

        const action = nextStatus === "LOCKED" ? "khóa" : "mở khóa";

        if (!window.confirm(
            `Bạn có chắc chắn muốn ${action} tài khoản ${organizer.username}?`
        )) return;

        try {
            setActionId(organizer.user_id);
            setPageError("");
            setSuccessMessage("");

            const response = await api.patch(
                `/admin/organizers/${organizer.user_id}/status`,
                { status: nextStatus },
                authConfig()
            );

            if (response.data.success) {
                setSuccessMessage(response.data.message);
                await fetchOrganizers();
            }
        } catch (error) {
            setPageError(
                error.response?.data?.message ||
                `Không thể ${action} tài khoản.`
            );
        } finally {
            setActionId(null);
        }
    };

    // Xóa Organizer
    const handleDelete = async (organizer) => {
        if (!window.confirm(
            `Bạn có chắc chắn muốn xóa tài khoản ${organizer.username}?\n` +
            "Chỉ tài khoản chưa có dữ liệu liên quan mới được phép xóa."
        )) return;

        try {
            setActionId(organizer.user_id);
            setPageError("");
            setSuccessMessage("");

            const response = await api.delete(
                `/admin/organizers/${organizer.user_id}`,
                authConfig()
            );

            if (response.data.success) {
                setSuccessMessage(response.data.message);
                await fetchOrganizers();
            }
        } catch (error) {
            setPageError(
                error.response?.data?.message ||
                "Không thể xóa tài khoản Organizer."
            );
        } finally {
            setActionId(null);
        }
    };

    // Định dạng ngày
    const formatDate = (date) => {
        if (!date) return "Chưa cập nhật";

        const parsed = new Date(date);

        if (Number.isNaN(parsed.getTime())) return "Chưa cập nhật";

        return parsed.toLocaleString("vi-VN");
    };

    // Component trường nhập liệu
    const renderField = (name, label, placeholder, options = {}) => (
        <div className="org-field" key={name}>
            <label htmlFor={`organizer-${name}`}>
                {label}
                {options.required && (
                    <span className="org-required"> *</span>
                )}
            </label>

            <input
                id={`organizer-${name}`}
                name={name}
                type={options.type || "text"}
                value={form[name]}
                onChange={handleChange}
                onBlur={handleBlur}
                placeholder={placeholder}
                maxLength={options.maxLength}
                className={errors[name] ? "has-error" : ""}
                autoComplete="off"
                disabled={submitting}
            />

            {errors[name] ? (
                <small className="org-field-error">
                    {errors[name]}
                </small>
            ) : options.hint ? (
                <small className="org-field-hint">
                    {options.hint}
                </small>
            ) : null}
        </div>
    );

    return (
        <div className="org-content">
            {successMessage && (
                <div className="org-alert success">
                    {successMessage}
                </div>
            )}

            {pageError && (
                <div className="org-alert error">
                    {pageError}
                </div>
            )}

            {view === "list" ? (
                <>
                    <div className="org-heading">
                        <div>
                            <span className="org-eyebrow">
                                QUẢN LÝ TÀI KHOẢN
                            </span>

                            <h2>Quản lý Organizer</h2>

                            <p>
                                Theo dõi, cập nhật và quản lý tài khoản
                                người tổ chức sự kiện.
                            </p>
                        </div>

                        <button
                            className="org-btn primary"
                            onClick={openCreateForm}
                        >
                            + Thêm Organizer
                        </button>
                    </div>

                    <div className="org-stats">
                        <div className="org-stat">
                            <span>Tổng Organizer</span>
                            <strong>{organizers.length}</strong>
                        </div>

                        <div className="org-stat">
                            <span>Đang hoạt động</span>
                            <strong>
                                {organizers.filter(
                                    x => x.status === "ACTIVE"
                                ).length}
                            </strong>
                        </div>

                        <div className="org-stat">
                            <span>Đã khóa</span>
                            <strong>
                                {organizers.filter(
                                    x => x.status === "LOCKED"
                                ).length}
                            </strong>
                        </div>
                    </div>

                    <section className="org-card">
                        <div className="org-card-heading">
                            <div>
                                <h3>Danh sách Organizer</h3>
                                <p>
                                    Có {filteredOrganizers.length} tài khoản phù hợp.
                                </p>
                            </div>

                            <button
                                className="org-btn secondary"
                                onClick={fetchOrganizers}
                                disabled={loading}
                            >
                                ↻ Làm mới
                            </button>
                        </div>

                        <div className="org-toolbar">
                            <input
                                value={keyword}
                                onChange={(e) => setKeyword(e.target.value)}
                                placeholder="Tìm theo họ tên, username, email, CLB..."
                            />

                            <select
                                value={statusFilter}
                                onChange={(e) => setStatusFilter(e.target.value)}
                            >
                                <option value="ALL">Tất cả trạng thái</option>
                                <option value="ACTIVE">Đang hoạt động</option>
                                <option value="LOCKED">Đã khóa</option>
                            </select>
                        </div>

                        {loading ? (
                            <div className="org-empty">
                                Đang tải danh sách...
                            </div>
                        ) : filteredOrganizers.length === 0 ? (
                            <div className="org-empty">
                                Không tìm thấy Organizer phù hợp.
                            </div>
                        ) : (
                            <div className="org-table-wrap">
                                <table className="org-table">
                                    <thead>
                                        <tr>
                                            <th>STT</th>
                                            <th>Người phụ trách – CLB, tổ chức</th>
                                            <th>Username</th>
                                            <th>Email</th>
                                            <th>Số điện thoại</th>
                                            <th>Ngày tạo</th>
                                            <th>Trạng thái</th>
                                            <th>Thao tác</th>
                                        </tr>
                                    </thead>

                                    <tbody>
                                        {filteredOrganizers.map((item, index) => (
                                            <tr key={item.user_id}>
                                                <td>{index + 1}</td>

                                                <td className="org-name">
                                                    <strong>{item.full_name}</strong>
                                                    <br />
                                                    <span>
                                                        {item.organization_name || "Chưa cập nhật CLB"}
                                                    </span>
                                                </td>

                                                <td>{item.username}</td>
                                                <td>{item.email}</td>
                                                <td>{item.phone || "—"}</td>
                                                <td>{formatDate(item.created_at)}</td>

                                                <td>
                                                    <span
                                                        className={`org-status ${item.status?.toLowerCase()}`}
                                                    >
                                                        {item.status === "ACTIVE"
                                                            ? "Đang hoạt động"
                                                            : "Đã khóa"}
                                                    </span>
                                                </td>

                                                <td>
                                                    <div className="org-actions">
                                                        <button
                                                            className="edit"
                                                            onClick={() => openEditForm(item)}
                                                        >
                                                            Sửa
                                                        </button>

                                                        <button
                                                            className="lock"
                                                            onClick={() => handleToggleStatus(item)}
                                                            disabled={actionId === item.user_id}
                                                        >
                                                            {item.status === "ACTIVE"
                                                                ? "Khóa"
                                                                : "Mở khóa"}
                                                        </button>

                                                        <button
                                                            className="delete"
                                                            onClick={() => handleDelete(item)}
                                                            disabled={actionId === item.user_id}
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
                <section className="org-form-screen">
                    <button
                        className="org-back"
                        onClick={backToList}
                        disabled={submitting}
                    >
                        ← Quay lại danh sách
                    </button>

                    <div className="org-form-title">
                        <span className="org-eyebrow">
                            {editingOrganizer
                                ? "CẬP NHẬT TÀI KHOẢN"
                                : "TẠO TÀI KHOẢN MỚI"}
                        </span>

                        <h2>
                            {editingOrganizer
                                ? "Chỉnh sửa Organizer"
                                : "Thêm Organizer mới"}
                        </h2>

                        <p>Nhập thông tin tài khoản bên dưới.</p>
                    </div>

                    <form
                        className="org-form-card"
                        onSubmit={handleSubmit}
                        noValidate
                    >
                        <div className="org-form-grid">
                            {renderField(
                                "full_name",
                                "Họ và tên",
                                "Ví dụ: Nguyễn Văn An",
                                {
                                    required: true,
                                    maxLength: 100
                                }
                            )}

                            {renderField(
                                "username",
                                "Tên đăng nhập",
                                "Ví dụ: organizer04",
                                {
                                    required: true,
                                    maxLength: 50
                                }
                            )}

                            {renderField(
                                "organization_name",
                                "Tên CLB, tổ chức",
                                "Nhập tên CLB, tổ chức",
                                {
                                    required: true,
                                    maxLength: 150,
                                    hint: "Những Organizer có cùng tên CLB sẽ được liên kết với cùng một tổ chức."
                                }
                            )}

                            {renderField(
                                "email",
                                "Email",
                                "example@email.com",
                                {
                                    required: true,
                                    type: "email",
                                    maxLength: 100
                                }
                            )}

                            {renderField(
                                "phone",
                                "Số điện thoại",
                                "Nhập số điện thoại"
                            )}

                            {renderField(
                                "password",
                                editingOrganizer ? "Mật khẩu mới" : "Mật khẩu",
                                editingOrganizer
                                    ? "Để trống nếu không đổi mật khẩu"
                                    : "Ít nhất 6 ký tự",
                                {
                                    required: !editingOrganizer,
                                    type: "password",
                                    hint: editingOrganizer
                                        ? "Chỉ nhập khi muốn đổi mật khẩu."
                                        : "Mật khẩu tối thiểu 6 ký tự."
                                }
                            )}
                        </div>

                        <div className="org-form-note">
                            Các trường có dấu * là bắt buộc.
                        </div>

                        <div className="org-form-actions">
                            <button
                                type="button"
                                className="org-btn secondary"
                                onClick={backToList}
                                disabled={submitting}
                            >
                                Hủy
                            </button>

                            <button
                                type="submit"
                                className="org-btn primary"
                                disabled={submitting}
                            >
                                {submitting
                                    ? "Đang lưu..."
                                    : editingOrganizer
                                        ? "Lưu thay đổi"
                                        : "Tạo tài khoản"}
                            </button>
                        </div>
                    </form>
                </section>
            )}
        </div>
    );
}

export default OrganizerManagement;
