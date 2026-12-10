
import { useEffect, useMemo, useState } from "react";
import api from "../../services/api";
import "./StudentManagement.css";

function StudentManagement() {
    const [students, setStudents] = useState([]);
    const [events, setEvents] = useState([]);

    const [loading, setLoading] = useState(true);
    const [detailLoading, setDetailLoading] = useState(false);
    const [error, setError] = useState("");

    const [keyword, setKeyword] = useState("");
    const [classFilter, setClassFilter] = useState("ALL");
    const [eventFilter, setEventFilter] = useState("ALL");

    const [selectedStudent, setSelectedStudent] = useState(null);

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
                    eventId: filters.eventId ?? ""
                },
                headers: {
                    Authorization: `Bearer ${token}`
                }
            });

            if (response.data.success) {
                setStudents(response.data.data || []);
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

    useEffect(() => {
        fetchStudents();
        fetchEvents();
    }, []);

    // Danh sách lớp
    const classes = useMemo(() => {
        return [
            ...new Set(
                students
                    .map((student) => student.class_name)
                    .filter(Boolean)
            )
        ].sort();
    }, [students]);

    // Tìm kiếm và lọc phía giao diện
    const filteredStudents = useMemo(() => {
        const normalizedKeyword = keyword.trim().toLowerCase();

        return students.filter((student) => {
            const matchesKeyword =
                !normalizedKeyword ||
                student.student_code?.toLowerCase().includes(normalizedKeyword) ||
                student.full_name?.toLowerCase().includes(normalizedKeyword) ||
                student.username?.toLowerCase().includes(normalizedKeyword) ||
                student.email?.toLowerCase().includes(normalizedKeyword);

            const matchesClass =
                classFilter === "ALL" ||
                student.class_name === classFilter;

            return matchesKeyword && matchesClass;
        });
    }, [students, keyword, classFilter]);

    // Thống kê
    const totalStudents = students.length;

    const totalRegistrations = students.reduce(
        (total, student) =>
            total + Number(student.registration_count || 0),
        0
    );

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
            eventId: eventFilter === "ALL" ? "" : eventFilter
        });
    };

    // Xóa bộ lọc
    const resetFilters = () => {
        setKeyword("");
        setClassFilter("ALL");
        setEventFilter("ALL");
        fetchStudents();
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
                            eventId: eventFilter === "ALL" ? "" : eventFilter
                        });
                        fetchEvents();
                    }}
                    disabled={loading}
                >
                    ↻ Làm mới
                </button>
            </div>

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
                            Hiện có {filteredStudents.length} / {totalStudents} sinh viên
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
                                        <td>{index + 1}</td>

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
