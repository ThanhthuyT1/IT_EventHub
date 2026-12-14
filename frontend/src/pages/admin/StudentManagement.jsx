
import { useEffect, useMemo, useState } from "react";
import api from "../../services/api";
import "./StudentManagement.css";

function StudentManagement() {
    const [students, setStudents] = useState([]);
    const [events, setEvents] = useState([]);
    const [registrationPagination, setRegistrationPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 0 });
    const [registrationSummary, setRegistrationSummary] = useState({ total: 0, totalRegistrations: 0 });
    const [registrationPageSize, setRegistrationPageSize] = useState(20);

    const [loading, setLoading] = useState(true);
    const [detailLoading, setDetailLoading] = useState(false);
    const [error, setError] = useState("");

    const [keyword, setKeyword] = useState("");
    const [classFilter, setClassFilter] = useState("ALL");
    const [eventFilter, setEventFilter] = useState("ALL");

    const [selectedStudent, setSelectedStudent] = useState(null);

    // Nhập danh sách sinh viên từ Excel
    const [importFile, setImportFile] = useState(null);
    const [importPreview, setImportPreview] = useState(null);
    const [importLoading, setImportLoading] = useState(false);
    const [importMessage, setImportMessage] = useState("");
    const [importError, setImportError] = useState("");

    // Danh sách toàn bộ sinh viên và quản lý trạng thái tài khoản
    const [allStudents, setAllStudents] = useState([]);
    const [allPagination, setAllPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 0 });
    const [allPageSize, setAllPageSize] = useState(20);
    const [allSummary, setAllSummary] = useState({ total: 0, active: 0, locked: 0, studying: 0 });
    const [allClassOptions, setAllClassOptions] = useState([]);
    const [allStudentsLoading, setAllStudentsLoading] = useState(false);
    const [allStudentsError, setAllStudentsError] = useState("");
    const [allKeyword, setAllKeyword] = useState("");
    const [allClassFilter, setAllClassFilter] = useState("ALL");
    const [allStudyFilter, setAllStudyFilter] = useState("ALL");
    const [allAccountFilter, setAllAccountFilter] = useState("ALL");
    const [updatingAccountId, setUpdatingAccountId] = useState(null);

    // Lấy danh sách sinh viên có đăng ký sự kiện
    const fetchStudents = async (filters = {}) => {
        try {
            setLoading(true);
            setError("");

            const token = localStorage.getItem("token");

            const response = await api.get("/admin/students", {
                params: {
                    keyword: filters.keyword ?? "",
                    className: filters.className ?? "",
                    eventId: filters.eventId ?? "",
                    page: filters.page ?? 1,
                    limit: filters.limit ?? registrationPageSize
                },
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            if (response.data.success) {
                setStudents(response.data.data || []);
                setRegistrationPagination(response.data.pagination || { page: 1, limit: registrationPageSize, total: 0, totalPages: 0 });
                setRegistrationSummary(response.data.summary || { total: 0, totalRegistrations: 0 });
            } else {
                setStudents([]);
                setError(response.data.message || "Không thể tải danh sách sinh viên.");
            }
        } catch (err) {
            console.error("Lỗi lấy danh sách sinh viên:", err);
            setError(
                err.response?.data?.message ||
                "Không thể tải danh sách sinh viên."
            );
            setStudents([]);
        } finally {
            setLoading(false);
        }
    };

    // Lấy danh sách sự kiện để lọc
    const fetchEvents = async () => {
        try {
            const token = localStorage.getItem("token");

            const response = await api.get("/admin/students/events", {
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            if (response.data.success) {
                setEvents(response.data.data || []);
            }
        } catch (err) {
            console.error("Lỗi lấy danh sách sự kiện:", err);
        }
    };

    // Lấy danh sách toàn bộ sinh viên theo từng trang từ Backend
    const fetchAllStudents = async (filters = {}) => {
        try {
            setAllStudentsLoading(true);
            setAllStudentsError("");

            const response = await api.get("/admin/students/all", {
                params: {
                    keyword: filters.keyword ?? allKeyword,
                    className: filters.className ?? (allClassFilter === "ALL" ? "" : allClassFilter),
                    studyStatus: filters.studyStatus ?? (allStudyFilter === "ALL" ? "" : allStudyFilter),
                    accountStatus: filters.accountStatus ?? (allAccountFilter === "ALL" ? "" : allAccountFilter),
                    page: filters.page ?? 1,
                    limit: filters.limit ?? allPageSize
                }
            });

            if (response.data.success) {
                setAllStudents(response.data.data || []);
                setAllPagination(response.data.pagination || { page: 1, limit: allPageSize, total: 0, totalPages: 0 });
                setAllSummary(response.data.summary || { total: 0, active: 0, locked: 0, studying: 0 });
                if (Array.isArray(response.data.classes)) {
                    setAllClassOptions(response.data.classes);
                }
            } else {
                setAllStudents([]);
                setAllStudentsError(response.data.message || "Không thể tải danh sách sinh viên.");
            }
        } catch (err) {
            console.error("Lỗi lấy toàn bộ sinh viên:", err);
            setAllStudentsError(err.response?.data?.message || "Không thể tải danh sách sinh viên.");
        } finally {
            setAllStudentsLoading(false);
        }
    };

    const getCurrentAllFilters = () => ({
        keyword: allKeyword,
        className: allClassFilter === "ALL" ? "" : allClassFilter,
        studyStatus: allStudyFilter === "ALL" ? "" : allStudyFilter,
        accountStatus: allAccountFilter === "ALL" ? "" : allAccountFilter
    });

    const handleApplyAllStudentFilters = () => {
        fetchAllStudents({ ...getCurrentAllFilters(), page: 1 });
    };

    const handleAllPageChange = (nextPage) => {
        if (nextPage < 1 || nextPage > allPagination.totalPages || nextPage === allPagination.page) return;
        fetchAllStudents({ ...getCurrentAllFilters(), page: nextPage, limit: allPageSize });
    };

    const handleUpdateAccountStatus = async (student) => {
        const nextStatus = student.account_status === "LOCKED" ? "ACTIVE" : "LOCKED";
        const actionLabel = nextStatus === "LOCKED" ? "khóa" : "mở khóa";
        const confirmed = window.confirm(`Bạn có chắc chắn muốn ${actionLabel} tài khoản của ${student.full_name} (${student.student_code})?`);
        if (!confirmed) return;

        try {
            setUpdatingAccountId(student.student_id);
            setAllStudentsError("");
            const response = await api.patch(`/admin/students/${student.student_id}/status`, {
                status: nextStatus
            });
            if (!response.data.success) {
                throw new Error(response.data.message || "Không thể cập nhật trạng thái tài khoản.");
            }
            await fetchAllStudents({
                ...getCurrentAllFilters(),
                page: allPagination.page,
                limit: allPageSize
            });
        } catch (err) {
            setAllStudentsError(err.response?.data?.message || err.message || "Không thể cập nhật trạng thái tài khoản.");
        } finally {
            setUpdatingAccountId(null);
        }
    };

    useEffect(() => {
        fetchStudents();
        fetchEvents();
        fetchAllStudents();
    }, []);

    // Danh sách lớp được Backend trả về đầy đủ, không phụ thuộc trang hiện tại
    const classes = allClassOptions;

    // Dữ liệu đã được tìm kiếm/lọc và phân trang tại Backend
    const filteredStudents = students;

    // Thống kê
    const totalStudents = registrationSummary.total;
    const totalRegistrations = registrationSummary.totalRegistrations;

    // Định dạng ngày giờ
    const formatDate = (date) => {
        if (!date) return "Chưa cập nhật";

        const parsedDate = new Date(date);

        if (Number.isNaN(parsedDate.getTime())) {
            return "Chưa cập nhật";
        }

        return parsedDate.toLocaleString("vi-VN", {
            hour: "2-digit",
            minute: "2-digit",
            day: "2-digit",
            month: "2-digit",
            year: "numeric"
        });
    };

    // Nhãn trạng thái đăng ký
    const getRegistrationStatus = (status) => {
        const statusMap = {
            PENDING: {
                label: "Chờ xác nhận",
                className: "pending"
            },
            CONFIRMED: {
                label: "Đã xác nhận",
                className: "confirmed"
            },
            CANCELLED: {
                label: "Đã hủy",
                className: "cancelled"
            },
            REJECTED: {
                label: "Bị từ chối",
                className: "rejected"
            }
        };

        return statusMap[status] || {
            label: status || "Không xác định",
            className: ""
        };
    };

    // Mở chi tiết và lấy lịch sử đăng ký
    const handleViewDetail = async (student) => {
        try {
            setSelectedStudent({
                ...student,
                registrations: []
            });
            setDetailLoading(true);

            const token = localStorage.getItem("token");

            const response = await api.get(
                `/admin/students/${student.student_id}`,
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            if (response.data.success) {
                setSelectedStudent(response.data.data);
            } else {
                setError(
                    response.data.message ||
                    "Không thể tải thông tin chi tiết sinh viên."
                );
            }
        } catch (err) {
            console.error("Lỗi lấy chi tiết sinh viên:", err);
            setError(
                err.response?.data?.message ||
                "Không thể tải thông tin chi tiết sinh viên."
            );
        } finally {
            setDetailLoading(false);
        }
    };

    // Áp dụng bộ lọc
    const handleApplyFilters = () => {
        fetchStudents({
            keyword,
            className: classFilter === "ALL" ? "" : classFilter,
            eventId: eventFilter === "ALL" ? "" : eventFilter,
            page: 1,
            limit: registrationPageSize
        });
    };

    // Xóa bộ lọc
    const resetFilters = () => {
        setKeyword("");
        setClassFilter("ALL");
        setEventFilter("ALL");
        fetchStudents({ page: 1, limit: registrationPageSize });
    };

    // Tải file Excel mẫu từ backend
    const handleDownloadTemplate = async () => {
        try {
            setImportError("");
            const response = await api.get("/admin/students/import/template", {
                responseType: "blob"
            });
            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement("a");
            link.href = url;
            link.download = "danh_sach_sinh_vien_mau.xlsx";
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);
        } catch (err) {
            setImportError(err.response?.data?.message || "Không thể tải file Excel mẫu.");
        }
    };

    // Kiểm tra file và hiển thị dữ liệu xem trước
    const handlePreviewImport = async () => {
        if (!importFile) {
            setImportError("Vui lòng chọn file Excel trước khi kiểm tra.");
            return;
        }

        try {
            setImportLoading(true);
            setImportError("");
            setImportMessage("");
            setImportPreview(null);

            const formData = new FormData();
            formData.append("file", importFile);

            const response = await api.post("/admin/students/import/preview", formData);

            if (response.data.success) {
                setImportPreview(response.data);
                setImportMessage(response.data.message || "Đã kiểm tra dữ liệu Excel.");
            } else {
                setImportError(response.data.message || "Không thể kiểm tra file Excel.");
            }
        } catch (err) {
            setImportError(err.response?.data?.message || "Không thể đọc file Excel. Vui lòng kiểm tra lại định dạng và nội dung file.");
        } finally {
            setImportLoading(false);
        }
    };

    // Xác nhận nhập những dòng đã được kiểm tra hợp lệ
    const handleConfirmImport = async () => {
        if (!importPreview?.data?.length) return;

        if (importPreview.summary?.invalid > 0) {
            setImportError("File vẫn còn dòng không hợp lệ. Vui lòng sửa file Excel và tải lên kiểm tra lại.");
            return;
        }

        const confirmed = window.confirm(
            `Bạn chắc chắn muốn nhập ${importPreview.summary.valid} sinh viên? Tài khoản mới sẽ được tạo với mật khẩu ban đầu.`
        );
        if (!confirmed) return;

        try {
            setImportLoading(true);
            setImportError("");
            setImportMessage("");

            const response = await api.post("/admin/students/import/confirm", {
                rows: importPreview.data
            });

            if (!response.data.success) {
                setImportError(response.data.message || "Không thể nhập danh sách sinh viên.");
                return;
            }

            const { summary, credentials = [] } = response.data;
            setImportMessage(
                `${response.data.message} Đã tạo ${summary.created} tài khoản mới và cập nhật ${summary.updated} sinh viên.`
            );

            // Chỉ xuất mật khẩu ban đầu của tài khoản vừa tạo; không có mật khẩu cũ
            if (credentials.length > 0) {
                const headers = ["Mã sinh viên", "Họ và tên", "Tên đăng nhập", "Mật khẩu ban đầu"];
                const escapeCsv = (value) => `\"${String(value ?? "").replace(/\"/g, '\"\"')}\"`;
                const csv = [
                    headers.map(escapeCsv).join(","),
                    ...credentials.map((item) => [
                        item.student_code, item.full_name, item.username, item.initial_password
                    ].map(escapeCsv).join(","))
                ].join("\r\n");
                const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8;" });
                const url = window.URL.createObjectURL(blob);
                const link = document.createElement("a");
                link.href = url;
                link.download = "tai_khoan_sinh_vien_moi.csv";
                document.body.appendChild(link);
                link.click();
                link.remove();
                window.URL.revokeObjectURL(url);
            }

            setImportPreview(null);
            setImportFile(null);
            const fileInput = document.getElementById("sm-import-file");
            if (fileInput) fileInput.value = "";
            fetchStudents({
                keyword,
                className: classFilter === "ALL" ? "" : classFilter,
                eventId: eventFilter === "ALL" ? "" : eventFilter,
                page: registrationPagination.page,
                limit: registrationPageSize
            });
            fetchAllStudents({ ...getCurrentAllFilters(), page: allPagination.page, limit: allPageSize });
        } catch (err) {
            setImportError(err.response?.data?.message || "Không thể xác nhận nhập danh sách sinh viên.");
        } finally {
            setImportLoading(false);
        }
    };

    return (
        <div className="student-management">
            {/* Tiêu đề */}
            <div className="sm-heading">
                <div>
                    <span className="sm-eyebrow">QUẢN LÝ NGƯỜI DÙNG</span>
                    <h2>Quản lý sinh viên</h2>
                    <p>
                        Theo dõi sinh viên đã đăng ký tham gia các sự kiện
                        của Khoa Công nghệ thông tin.
                    </p>
                </div>

                <button
                    className="sm-refresh-btn"
                    onClick={() => {
                        fetchStudents({
                            keyword,
                            className: classFilter === "ALL" ? "" : classFilter,
                            eventId: eventFilter === "ALL" ? "" : eventFilter,
                            page: registrationPagination.page,
                            limit: registrationPageSize
                        });
                        fetchEvents();
                    }}
                    disabled={loading}
                >
                    ↻ Làm mới
                </button>
            </div>

            {/* NHẬP DANH SÁCH SINH VIÊN TỪ EXCEL */}
            <section className="sm-import-card">
                <div className="sm-import-heading">
                    <div>
                        <span className="sm-eyebrow">CẬP NHẬT DỮ LIỆU</span>
                        <h3>Nhập danh sách sinh viên</h3>
                        <p>Thêm sinh viên mới hoặc cập nhật thông tin từ danh sách Excel chính thức của Khoa.</p>
                    </div>
                    <button className="sm-template-btn" type="button" onClick={handleDownloadTemplate}>
                        ↓ Tải file Excel mẫu
                    </button>
                </div>

                <div className="sm-import-controls">
                    <label className="sm-file-picker" htmlFor="sm-import-file">
                        <span className="sm-file-icon">⇧</span>
                        <span>
                            <strong>{importFile ? importFile.name : "Chọn file Excel"}</strong>
                            <small>Hỗ trợ .xlsx, .xls · Tối đa 5 MB</small>
                        </span>
                    </label>
                    <input
                        id="sm-import-file"
                        className="sm-hidden-file"
                        type="file"
                        accept=".xlsx,.xls,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                        onChange={(e) => {
                            setImportFile(e.target.files?.[0] || null);
                            setImportPreview(null);
                            setImportError("");
                            setImportMessage("");
                        }}
                    />
                    <button
                        className="sm-preview-btn"
                        type="button"
                        onClick={handlePreviewImport}
                        disabled={!importFile || importLoading}
                    >
                        {importLoading ? "Đang xử lý..." : "Kiểm tra dữ liệu"}
                    </button>
                </div>

                <p className="sm-import-note">
                    Lưu ý: Sinh viên đã tồn tại sẽ được cập nhật thông tin, không bị tạo tài khoản trùng.
                    Sinh viên mới sẽ có tên đăng nhập là mã sinh viên và được cấp mật khẩu ban đầu.
                </p>

                {importError && <div className="sm-alert sm-alert-error sm-import-alert">{importError}</div>}
                {importMessage && <div className="sm-alert sm-alert-success sm-import-alert">{importMessage}</div>}

                {importPreview && (
                    <div className="sm-import-preview">
                        <div className="sm-import-summary">
                            <div><span>Tổng số dòng</span><strong>{importPreview.summary.total}</strong></div>
                            <div><span>Hợp lệ</span><strong className="good">{importPreview.summary.valid}</strong></div>
                            <div><span>Lỗi</span><strong className="bad">{importPreview.summary.invalid}</strong></div>
                            <div><span>Tài khoản mới</span><strong>{importPreview.summary.newStudents}</strong></div>
                            <div><span>Sẽ cập nhật</span><strong>{importPreview.summary.updatedStudents}</strong></div>
                        </div>

                        <div className="sm-import-table-wrap">
                            <table className="sm-import-table">
                                <thead><tr>
                                    <th>Dòng</th><th>Mã sinh viên</th><th>Họ và tên</th><th>Lớp</th><th>Trạng thái</th><th>Kết quả kiểm tra</th>
                                </tr></thead>
                                <tbody>
                                    {importPreview.data.map((row) => (
                                        <tr key={`${row.rowNumber}-${row.student_code}`}>
                                            <td>{row.rowNumber}</td>
                                            <td>{row.student_code || "—"}</td>
                                            <td>{row.full_name || "—"}</td>
                                            <td>{row.class_name || "—"}</td>
                                            <td>{row.study_status_label || "—"}</td>
                                            <td>
                                                {row.errors.length === 0 ? (
                                                    <span className="sm-import-valid">{row.isExisting ? "Sẽ cập nhật" : "Tài khoản mới"}</span>
                                                ) : (
                                                    <span className="sm-import-invalid">{row.errors.join(" ")}</span>
                                                )}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        <div className="sm-import-footer">
                            {importPreview.summary.invalid > 0 && (
                                <span className="sm-import-warning">Còn {importPreview.summary.invalid} dòng lỗi. Hãy sửa file Excel và tải lên lại.</span>
                            )}
                            <button
                                className="sm-import-confirm-btn"
                                type="button"
                                onClick={handleConfirmImport}
                                disabled={importLoading || importPreview.summary.valid === 0 || importPreview.summary.invalid > 0}
                            >
                                {importLoading ? "Đang nhập..." : "Xác nhận nhập danh sách"}
                            </button>
                        </div>
                    </div>
                )}
            </section>

            {/* DANH SÁCH TOÀN BỘ SINH VIÊN VÀ QUẢN LÝ TÀI KHOẢN */}
            <section className="sm-all-students-card">
                <div className="sm-all-students-heading">
                    <div>
                        <span className="sm-eyebrow">QUẢN LÝ TÀI KHOẢN</span>
                        <h3>Danh sách toàn bộ sinh viên</h3>
                        <p>Hiển thị tất cả sinh viên đã được nhập vào hệ thống, kể cả sinh viên chưa đăng ký sự kiện.</p>
                    </div>
                    <button
                        type="button"
                        className="sm-refresh-btn"
                        onClick={() => fetchAllStudents({ ...getCurrentAllFilters(), page: allPagination.page, limit: allPageSize })}
                        disabled={allStudentsLoading}
                    >
                        ↻ Làm mới danh sách
                    </button>
                </div>

                <div className="sm-account-stats">
                    <div><span>Tổng sinh viên</span><strong>{allSummary.total}</strong></div>
                    <div><span>Tài khoản hoạt động</span><strong className="good">{allSummary.active}</strong></div>
                    <div><span>Tài khoản bị khóa</span><strong className="bad">{allSummary.locked}</strong></div>
                    <div><span>Đang học</span><strong>{allSummary.studying}</strong></div>
                </div>

                <div className="sm-all-students-filters">
                    <input
                        type="text"
                        value={allKeyword}
                        placeholder="Tìm mã sinh viên, họ tên, email..."
                        onChange={(e) => setAllKeyword(e.target.value)}
                        onKeyDown={(e) => { if (e.key === "Enter") handleApplyAllStudentFilters(); }}
                    />
                    <select value={allClassFilter} onChange={(e) => setAllClassFilter(e.target.value)}>
                        <option value="ALL">Tất cả lớp</option>
                        {allClassOptions.map((name) => (
                            <option key={name} value={name}>{name}</option>
                        ))}
                    </select>
                    <select value={allStudyFilter} onChange={(e) => setAllStudyFilter(e.target.value)}>
                        <option value="ALL">Tất cả trạng thái học tập</option>
                        <option value="STUDYING">Đang học</option>
                        <option value="SUSPENDED">Bảo lưu</option>
                        <option value="DROPPED_OUT">Thôi học</option>
                        <option value="GRADUATED">Đã tốt nghiệp</option>
                    </select>
                    <select value={allAccountFilter} onChange={(e) => setAllAccountFilter(e.target.value)}>
                        <option value="ALL">Tất cả tài khoản</option>
                        <option value="ACTIVE">Hoạt động</option>
                        <option value="LOCKED">Đã khóa</option>
                    </select>
                    <button type="button" className="sm-reset-btn" onClick={handleApplyAllStudentFilters} disabled={allStudentsLoading}>Lọc</button>
                    <button type="button" className="sm-reset-btn" onClick={() => {
                        setAllKeyword(""); setAllClassFilter("ALL"); setAllStudyFilter("ALL"); setAllAccountFilter("ALL");
                        fetchAllStudents({ keyword: "", className: "", studyStatus: "", accountStatus: "", page: 1, limit: allPageSize });
                    }} disabled={allStudentsLoading}>Xóa lọc</button>
                </div>

                {allStudentsError && <div className="sm-alert sm-alert-error">{allStudentsError}</div>}

                {allStudentsLoading ? (
                    <div className="sm-state"><div className="sm-spinner"></div><p>Đang tải toàn bộ sinh viên...</p></div>
                ) : allStudents.length === 0 ? (
                    <div className="sm-state"><span>🎓</span><h3>Chưa có sinh viên</h3><p>Hãy nhập danh sách sinh viên bằng file Excel ở phía trên.</p></div>
                ) : (
                    <div className="sm-table-wrapper">
                        <table className="sm-table sm-all-students-table">
                            <thead><tr>
                                <th>STT</th><th>Sinh viên</th><th>Mã sinh viên</th><th>Lớp</th>
                                <th>Trạng thái học tập</th><th>Trạng thái tài khoản</th><th>Thao tác</th>
                            </tr></thead>
                            <tbody>
                                {allStudents.map((student, index) => (
                                    <tr key={student.student_id}>
                                        <td>{(allPagination.page - 1) * allPagination.limit + index + 1}</td>
                                        <td>
                                            <div className="sm-student-info">
                                                <div className="sm-avatar">{(student.full_name || "S").charAt(0).toUpperCase()}</div>
                                                <div><strong>{student.full_name}</strong><span>{student.email || "Chưa có email"}</span></div>
                                            </div>
                                        </td>
                                        <td className="sm-code">{student.student_code}</td>
                                        <td>{student.class_name || "—"}</td>
                                        <td><span className={`sm-study-status ${String(student.study_status || "").toLowerCase()}`}>
                                            {{ STUDYING: "Đang học", SUSPENDED: "Bảo lưu", DROPPED_OUT: "Thôi học", GRADUATED: "Đã tốt nghiệp" }[student.study_status] || "Không xác định"}
                                        </span></td>
                                        <td><span className={`sm-status ${student.account_status === "LOCKED" ? "locked" : "active"}`}>
                                            {student.account_status === "LOCKED" ? "Đã khóa" : "Hoạt động"}
                                        </span></td>
                                        <td>
                                            <div className="sm-actions">
                                                <button type="button" className="sm-detail-btn" onClick={() => handleViewDetail(student)}>Chi tiết</button>
                                                <button
                                                    type="button"
                                                    className={student.account_status === "LOCKED" ? "sm-unlock-btn" : "sm-lock-btn"}
                                                    onClick={() => handleUpdateAccountStatus(student)}
                                                    disabled={updatingAccountId === student.student_id}
                                                >
                                                    {updatingAccountId === student.student_id ? "Đang xử lý..." : student.account_status === "LOCKED" ? "Mở khóa" : "Khóa"}
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {!allStudentsLoading && allPagination.total > 0 && (
                    <div className="sm-pagination">
                        <div className="sm-pagination-info">
                            Hiển thị <strong>{(allPagination.page - 1) * allPagination.limit + 1}</strong>
                            {" - "}
                            <strong>{Math.min(allPagination.page * allPagination.limit, allPagination.total)}</strong>
                            {" / "}<strong>{allPagination.total}</strong> sinh viên
                        </div>
                        <div className="sm-pagination-actions">
                            <label>
                                Số dòng:
                                <select value={allPageSize} onChange={(e) => {
                                    const size = Number(e.target.value);
                                    setAllPageSize(size);
                                    fetchAllStudents({ ...getCurrentAllFilters(), page: 1, limit: size });
                                }}>
                                    {[10, 20, 50, 100].map((size) => <option key={size} value={size}>{size}</option>)}
                                </select>
                            </label>
                            <button type="button" onClick={() => handleAllPageChange(1)} disabled={allPagination.page <= 1 || allStudentsLoading}>«</button>
                            <button type="button" onClick={() => handleAllPageChange(allPagination.page - 1)} disabled={allPagination.page <= 1 || allStudentsLoading}>Trước</button>
                            <span className="sm-page-current">Trang {allPagination.page} / {allPagination.totalPages}</span>
                            <button type="button" onClick={() => handleAllPageChange(allPagination.page + 1)} disabled={allPagination.page >= allPagination.totalPages || allStudentsLoading}>Sau</button>
                            <button type="button" onClick={() => handleAllPageChange(allPagination.totalPages)} disabled={allPagination.page >= allPagination.totalPages || allStudentsLoading}>»</button>
                        </div>
                    </div>
                )}
            </section>

            {/* Thông báo lỗi */}
            {error && (
                <div className="sm-alert sm-alert-error">
                    <span>{error}</span>
                    <button onClick={() => setError("")}>×</button>
                </div>
            )}

            {/* Thống kê */}
            <div className="sm-stat-grid">
                <div className="sm-stat-card">
                    <div className="sm-stat-icon orange">🎓</div>
                    <div>
                        <span>Sinh viên đã đăng ký</span>
                        <strong>{totalStudents}</strong>
                    </div>
                </div>

                <div className="sm-stat-card">
                    <div className="sm-stat-icon green">✓</div>
                    <div>
                        <span>Lượt đăng ký đang hoạt động</span>
                        <strong>{totalRegistrations}</strong>
                    </div>
                </div>

                <div className="sm-stat-card">
                    <div className="sm-stat-icon red">▤</div>
                    <div>
                        <span>Sự kiện có đăng ký</span>
                        <strong>{events.length}</strong>
                    </div>
                </div>
            </div>

            {/* Danh sách và bộ lọc */}
            <div className="sm-filter-card">
                <div className="sm-filter-title">
                    <div>
                        <h3>Danh sách sinh viên</h3>
                        <p>
                            Hiện có {totalStudents} sinh viên phù hợp
                        </p>
                    </div>
                </div>

                <div className="sm-filter-controls">
                    <div className="sm-search-box">
                        <span>⌕</span>
                        <input
                            type="text"
                            placeholder="Tìm mã SV, họ tên, username, email..."
                            value={keyword}
                            onChange={(e) => setKeyword(e.target.value)}
                            onKeyDown={(e) => {
                                if (e.key === "Enter") handleApplyFilters();
                            }}
                        />
                    </div>

                    <select
                        value={classFilter}
                        onChange={(e) => setClassFilter(e.target.value)}
                    >
                        <option value="ALL">Tất cả lớp</option>
                        {classes.map((className) => (
                            <option key={className} value={className}>
                                {className}
                            </option>
                        ))}
                    </select>

                    <select
                        value={eventFilter}
                        onChange={(e) => setEventFilter(e.target.value)}
                    >
                        <option value="ALL">Tất cả sự kiện</option>
                        {events.map((event) => (
                            <option key={event.event_id} value={event.event_id}>
                                {event.event_name}
                            </option>
                        ))}
                    </select>

                    <button
                        className="sm-reset-btn"
                        onClick={handleApplyFilters}
                        disabled={loading}
                    >
                        Lọc
                    </button>

                    <button
                        className="sm-reset-btn"
                        onClick={resetFilters}
                        disabled={loading}
                    >
                        Xóa lọc
                    </button>
                </div>

                {/* Bảng sinh viên */}
                {loading ? (
                    <div className="sm-state">
                        <div className="sm-spinner"></div>
                        <p>Đang tải danh sách sinh viên...</p>
                    </div>
                ) : error && students.length === 0 ? (
                    <div className="sm-state">
                        <span>⚠️</span>
                        <h3>Không thể tải dữ liệu</h3>
                        <p>Vui lòng kiểm tra kết nối và thử lại.</p>
                        <button onClick={() => fetchStudents()}>
                            Thử lại
                        </button>
                    </div>
                ) : filteredStudents.length === 0 ? (
                    <div className="sm-state">
                        <span>🔎</span>
                        <h3>Không tìm thấy sinh viên</h3>
                        <p>
                            Sinh viên chưa đăng ký sự kiện hoặc không có kết quả
                            phù hợp với bộ lọc.
                        </p>
                    </div>
                ) : (
                    <div className="sm-table-wrapper">
                        <table className="sm-table">
                            <thead>
                                <tr>
                                    <th>STT</th>
                                    <th>Sinh viên</th>
                                    <th>Mã sinh viên</th>
                                    <th>Lớp</th>
                                    <th>Chuyên ngành</th>
                                    <th>Số lượt đăng ký</th>
                                    <th>Đăng ký gần nhất</th>
                                    <th>Thao tác</th>
                                </tr>
                            </thead>

                            <tbody>
                                {filteredStudents.map((student, index) => (
                                    <tr key={student.student_id}>
                                        <td>{(registrationPagination.page - 1) * registrationPagination.limit + index + 1}</td>

                                        <td>
                                            <div className="sm-student-info">
                                                <div className="sm-avatar">
                                                    {(student.full_name || "S")
                                                        .charAt(0)
                                                        .toUpperCase()}
                                                </div>

                                                <div>
                                                    <strong>{student.full_name}</strong>
                                                    <span>
                                                        {student.email || "Chưa có email"}
                                                    </span>
                                                </div>
                                            </div>
                                        </td>

                                        <td className="sm-code">
                                            {student.student_code}
                                        </td>

                                        <td>{student.class_name || "—"}</td>

                                        <td>{student.major || "—"}</td>

                                        <td>
                                            <span className="sm-registration-count">
                                                {student.registration_count || 0}
                                            </span>
                                        </td>

                                        <td>
                                            {formatDate(student.latest_registered_at)}
                                        </td>

                                        <td>
                                            <div className="sm-actions">
                                                <button
                                                    className="sm-detail-btn"
                                                    onClick={() => handleViewDetail(student)}
                                                >
                                                    Chi tiết
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}

                {!loading && registrationPagination.total > 0 && (
                    <div className="sm-pagination">
                        <div className="sm-pagination-info">
                            Hiển thị <strong>{(registrationPagination.page - 1) * registrationPagination.limit + 1}</strong>
                            {" - "}
                            <strong>{Math.min(registrationPagination.page * registrationPagination.limit, registrationPagination.total)}</strong>
                            {" / "}<strong>{registrationPagination.total}</strong> sinh viên
                        </div>
                        <div className="sm-pagination-actions">
                            <label>
                                Số dòng:
                                <select value={registrationPageSize} onChange={(e) => {
                                    const size = Number(e.target.value);
                                    setRegistrationPageSize(size);
                                    fetchStudents({
                                        keyword,
                                        className: classFilter === "ALL" ? "" : classFilter,
                                        eventId: eventFilter === "ALL" ? "" : eventFilter,
                                        page: 1,
                                        limit: size
                                    });
                                }}>
                                    {[10, 20, 50, 100].map((size) => <option key={size} value={size}>{size}</option>)}
                                </select>
                            </label>
                            <button type="button" onClick={() => fetchStudents({ keyword, className: classFilter === "ALL" ? "" : classFilter, eventId: eventFilter === "ALL" ? "" : eventFilter, page: 1, limit: registrationPageSize })} disabled={registrationPagination.page <= 1 || loading}>«</button>
                            <button type="button" onClick={() => fetchStudents({ keyword, className: classFilter === "ALL" ? "" : classFilter, eventId: eventFilter === "ALL" ? "" : eventFilter, page: registrationPagination.page - 1, limit: registrationPageSize })} disabled={registrationPagination.page <= 1 || loading}>Trước</button>
                            <span className="sm-page-current">Trang {registrationPagination.page} / {registrationPagination.totalPages}</span>
                            <button type="button" onClick={() => fetchStudents({ keyword, className: classFilter === "ALL" ? "" : classFilter, eventId: eventFilter === "ALL" ? "" : eventFilter, page: registrationPagination.page + 1, limit: registrationPageSize })} disabled={registrationPagination.page >= registrationPagination.totalPages || loading}>Sau</button>
                            <button type="button" onClick={() => fetchStudents({ keyword, className: classFilter === "ALL" ? "" : classFilter, eventId: eventFilter === "ALL" ? "" : eventFilter, page: registrationPagination.totalPages, limit: registrationPageSize })} disabled={registrationPagination.page >= registrationPagination.totalPages || loading}>»</button>
                        </div>
                    </div>
                )}
            </div>

            {/* Modal chi tiết sinh viên */}
            {selectedStudent && (
                <div
                    className="sm-modal-overlay"
                    onClick={() => {
                        setSelectedStudent(null);
                        setDetailLoading(false);
                    }}
                >
                    <div
                        className="sm-modal"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="sm-modal-header">
                            <div>
                                <span>THÔNG TIN SINH VIÊN</span>
                                <h3>Chi tiết sinh viên</h3>
                            </div>

                            <button
                                onClick={() => setSelectedStudent(null)}
                            >
                                ×
                            </button>
                        </div>

                        {detailLoading ? (
                            <div className="sm-state">
                                <div className="sm-spinner"></div>
                                <p>Đang tải thông tin sinh viên...</p>
                            </div>
                        ) : (
                            <>
                                <div className="sm-profile">
                                    <div className="sm-profile-avatar">
                                        {(selectedStudent.full_name || "S")
                                            .charAt(0)
                                            .toUpperCase()}
                                    </div>

                                    <h3>{selectedStudent.full_name}</h3>
                                    <p>{selectedStudent.student_code}</p>
                                </div>

                                <div className="sm-detail-grid">
                                    <div>
                                        <span>Mã sinh viên</span>
                                        <strong>{selectedStudent.student_code || "—"}</strong>
                                    </div>

                                    <div>
                                        <span>Tên đăng nhập</span>
                                        <strong>{selectedStudent.username || "—"}</strong>
                                    </div>

                                    <div>
                                        <span>Email</span>
                                        <strong>{selectedStudent.email || "Chưa cập nhật"}</strong>
                                    </div>

                                    <div>
                                        <span>Số điện thoại</span>
                                        <strong>{selectedStudent.phone || "Chưa cập nhật"}</strong>
                                    </div>

                                    <div>
                                        <span>Lớp</span>
                                        <strong>{selectedStudent.class_name || "Chưa cập nhật"}</strong>
                                    </div>

                                    <div>
                                        <span>Khóa</span>
                                        <strong>{selectedStudent.course_year || "Chưa cập nhật"}</strong>
                                    </div>

                                    <div>
                                        <span>Chuyên ngành</span>
                                        <strong>{selectedStudent.major || "Chưa cập nhật"}</strong>
                                    </div>

                                    <div>
                                        <span>Ngày tạo tài khoản</span>
                                        <strong>{formatDate(selectedStudent.created_at)}</strong>
                                    </div>
                                </div>

                                {/* Lịch sử đăng ký */}
                                <div className="sm-history">
                                    <div className="sm-history-heading">
                                        <h4>Lịch sử đăng ký sự kiện</h4>
                                        <span>
                                            {selectedStudent.registrations?.length || 0} lượt
                                        </span>
                                    </div>

                                    {!selectedStudent.registrations?.length ? (
                                        <div className="sm-history-empty">
                                            Chưa có lịch sử đăng ký sự kiện.
                                        </div>
                                    ) : (
                                        <div className="sm-history-list">
                                            {selectedStudent.registrations.map((registration) => {
                                                const status = getRegistrationStatus(
                                                    registration.registration_status ||
                                                    registration.status
                                                );

                                                return (
                                                    <div
                                                        className="sm-history-item"
                                                        key={registration.registration_id}
                                                    >
                                                        <div className="sm-history-info">
                                                            <strong>
                                                                {registration.event_name}
                                                            </strong>
                                                            <span>
                                                                Đăng ký: {formatDate(registration.registered_at)}
                                                            </span>
                                                            {registration.start_time && (
                                                                <span>
                                                                    Thời gian sự kiện: {formatDate(registration.start_time)}
                                                                </span>
                                                            )}
                                                            {registration.location && (
                                                                <span>
                                                                    Địa điểm: {registration.location}
                                                                </span>
                                                            )}
                                                        </div>

                                                        <span className={`sm-registration-status ${status.className}`}>
                                                            {status.label}
                                                        </span>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            </>
                        )}

                        <div className="sm-modal-footer">
                            <button
                                className="sm-close-btn"
                                onClick={() => setSelectedStudent(null)}
                            >
                                Đóng
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export default StudentManagement;
