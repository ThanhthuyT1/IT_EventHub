import { useCallback, useEffect, useMemo, useState } from "react";
import api from "../../services/api";
import "./EventManagement.css";

const STATUS_LABELS = {
    DRAFT: "Bản nháp",
    PENDING: "Chờ duyệt",
    APPROVED: "Đã duyệt",
    REJECTED: "Bị từ chối",
    CANCELLED: "Đã hủy",
    COMPLETED: "Đã kết thúc"
};

const formatDate = (value) => {
    if (!value) return "Chưa cập nhật";
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return "Chưa cập nhật";
    return date.toLocaleString("vi-VN", {
        day: "2-digit", month: "2-digit", year: "numeric",
        hour: "2-digit", minute: "2-digit"
    });
};

function EventManagement() {
    const [events, setEvents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [pageError, setPageError] = useState("");
    const [successMessage, setSuccessMessage] = useState("");
    const [keyword, setKeyword] = useState("");
    const [statusFilter, setStatusFilter] = useState("ALL");
    const [lockFilter, setLockFilter] = useState("ALL");
    const [selectedEvent, setSelectedEvent] = useState(null);
    const [approvalHistory, setApprovalHistory] = useState([]);
    const [detailLoading, setDetailLoading] = useState(false);
    const [modal, setModal] = useState(null);
    const [feedback, setFeedback] = useState("");
    const [reason, setReason] = useState("");
    const [actionLoading, setActionLoading] = useState(false);

    const authConfig = () => ({
        headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
    });

    const fetchEvents = useCallback(async () => {
        try {
            setLoading(true);
            setPageError("");
            const response = await api.get("/admin/events", {
                ...authConfig(),
                params: {
                    search: keyword.trim(),
                    status: statusFilter,
                    locked: lockFilter
                }
            });
            if (response.data.success) setEvents(response.data.data || []);
            else setPageError(response.data.message || "Không thể tải danh sách sự kiện.");
        } catch (error) {
            setPageError(error.response?.data?.message || "Không thể tải danh sách sự kiện.");
        } finally {
            setLoading(false);
        }
    }, [keyword, statusFilter, lockFilter]);

    useEffect(() => {
        const timer = setTimeout(fetchEvents, 250);
        return () => clearTimeout(timer);
    }, [fetchEvents]);

    const stats = useMemo(() => ({
        total: events.length,
        pending: events.filter((item) => item.status === "PENDING").length,
        approved: events.filter((item) => item.status === "APPROVED").length,
        locked: events.filter((item) => Number(item.is_locked) === 1).length
    }), [events]);

    const openDetail = async (eventId) => {
        try {
            setDetailLoading(true);
            setPageError("");
            const response = await api.get(`/admin/events/${eventId}`, authConfig());
            if (response.data.success) {
                setSelectedEvent(response.data.data.event);
                setApprovalHistory(response.data.data.approvalHistory || []);
            } else {
                setPageError(response.data.message || "Không thể tải chi tiết sự kiện.");
            }
        } catch (error) {
            setPageError(error.response?.data?.message || "Không thể tải chi tiết sự kiện.");
        } finally {
            setDetailLoading(false);
        }
    };

    const closeModal = () => {
        if (actionLoading) return;
        setModal(null);
        setFeedback("");
        setReason("");
    };

    const runAction = async () => {
        if (!modal || actionLoading) return;
        const { type, event } = modal;
        if (type === "reject" && !feedback.trim()) {
            setPageError("Vui lòng nhập lý do từ chối sự kiện.");
            return;
        }
        if (type === "lock" && !reason.trim()) {
            setPageError("Vui lòng nhập lý do khóa sự kiện.");
            return;
        }

        const endpoints = {
            approve: `/admin/events/${event.event_id}/approve`,
            reject: `/admin/events/${event.event_id}/reject`,
            lock: `/admin/events/${event.event_id}/lock`,
            unlock: `/admin/events/${event.event_id}/unlock`
        };
        const payload = type === "reject" ? { feedback: feedback.trim() }
            : type === "lock" ? { reason: reason.trim() } : {};

        try {
            setActionLoading(true);
            setPageError("");
            setSuccessMessage("");
            const response = await api.patch(endpoints[type], payload, authConfig());
            if (response.data.success) {
                setSuccessMessage(response.data.message || "Cập nhật sự kiện thành công.");
                setModal(null);
                setFeedback("");
                setReason("");
                await fetchEvents();
                if (selectedEvent?.event_id === event.event_id) await openDetail(event.event_id);
            }
        } catch (error) {
            setPageError(error.response?.data?.message || "Không thể thực hiện thao tác.");
        } finally {
            setActionLoading(false);
        }
    };

    const renderStatus = (status) => (
        <span className={`evt-status ${String(status || "").toLowerCase()}`}>
            {STATUS_LABELS[status] || status || "Không xác định"}
        </span>
    );

    return (
        <div className="evt-content">
            {successMessage && <div className="evt-alert success">{successMessage}</div>}
            {pageError && <div className="evt-alert error">{pageError}</div>}

            <div className="evt-heading">
                <div>
                    <span className="evt-eyebrow">KIỂM DUYỆT VÀ THEO DÕI</span>
                    <h2>Quản lý sự kiện</h2>
                    <p>Theo dõi, kiểm duyệt và quản lý trạng thái các sự kiện trong hệ thống.</p>
                </div>
                <button className="evt-btn secondary" onClick={fetchEvents} disabled={loading}>
                    ↻ Làm mới
                </button>
            </div>

            <div className="evt-stats">
                <div className="evt-stat"><span>Sự kiện phù hợp</span><strong>{stats.total}</strong></div>
                <div className="evt-stat"><span>Chờ duyệt</span><strong>{stats.pending}</strong></div>
                <div className="evt-stat"><span>Đã duyệt</span><strong>{stats.approved}</strong></div>
                <div className="evt-stat"><span>Đang bị khóa</span><strong>{stats.locked}</strong></div>
            </div>

            <section className="evt-card">
                <div className="evt-card-heading">
                    <div>
                        <h3>Danh sách sự kiện</h3>
                        <p>{events.length} sự kiện phù hợp với điều kiện tìm kiếm.</p>
                    </div>
                </div>
                <div className="evt-toolbar">
                    <input
                        value={keyword}
                        onChange={(event) => setKeyword(event.target.value)}
                        placeholder="Tìm theo tên sự kiện..."
                        aria-label="Tìm theo tên sự kiện"
                    />
                    <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Lọc trạng thái">
                        <option value="ALL">Tất cả trạng thái</option>
                        <option value="DRAFT">Bản nháp</option>
                        <option value="PENDING">Chờ duyệt</option>
                        <option value="APPROVED">Đã duyệt</option>
                        <option value="REJECTED">Bị từ chối</option>
                        <option value="CANCELLED">Đã hủy</option>
                        <option value="COMPLETED">Đã kết thúc</option>
                    </select>
                    <select value={lockFilter} onChange={(event) => setLockFilter(event.target.value)} aria-label="Lọc trạng thái khóa">
                        <option value="ALL">Khóa và chưa khóa</option>
                        <option value="LOCKED">Đang bị khóa</option>
                        <option value="UNLOCKED">Chưa bị khóa</option>
                    </select>
                </div>

                {loading ? <div className="evt-empty">Đang tải danh sách sự kiện...</div>
                    : events.length === 0 ? <div className="evt-empty">Không tìm thấy sự kiện phù hợp.</div>
                    : <div className="evt-table-wrap">
                        <table className="evt-table">
                            <thead><tr>
                                <th>STT</th><th>Tên sự kiện</th><th>Danh mục</th><th>Organizer</th>
                                <th>Thời gian</th><th>Lượt đăng ký</th><th>Trạng thái</th><th>Khóa</th><th>Thao tác</th>
                            </tr></thead>
                            <tbody>
                                {events.map((event, index) => (
                                    <tr key={event.event_id}>
                                        <td>{index + 1}</td>
                                        <td className="evt-name">{event.event_name}</td>
                                        <td>{event.category_name || "Chưa phân loại"}</td>
                                        <td>{event.organizer_name || event.organizer_username || "Chưa phân công"}</td>
                                        <td>{formatDate(event.start_time)}</td>
                                        <td>{event.registration_count ?? 0}{event.capacity ? ` / ${event.capacity}` : ""}</td>
                                        <td>{renderStatus(event.status)}</td>
                                        <td>
                                            {Number(event.is_locked) === 1
                                                ? <span className="evt-lock locked">Đã khóa</span>
                                                : <span className="evt-lock unlocked">Chưa khóa</span>}
                                        </td>
                                        <td><div className="evt-actions">
                                            <button className="view" onClick={() => openDetail(event.event_id)}>Chi tiết</button>
                                            {event.status === "PENDING" && <>
                                                <button className="approve" onClick={() => setModal({ type: "approve", event })}>Duyệt</button>
                                                <button className="reject" onClick={() => setModal({ type: "reject", event })}>Từ chối</button>
                                            </>}
                                            {event.status === "APPROVED" && (Number(event.is_locked) === 1
                                                ? <button className="unlock" onClick={() => setModal({ type: "unlock", event })}>Mở khóa</button>
                                                : <button className="lock" onClick={() => setModal({ type: "lock", event })}>Khóa</button>)}
                                        </div></td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>}
            </section>

            {(detailLoading || selectedEvent) && (
                <div className="evt-overlay" onMouseDown={(event) => {
                    if (event.target === event.currentTarget && !detailLoading) setSelectedEvent(null);
                }}>
                    <section className="evt-modal evt-detail-modal">
                        <div className="evt-modal-heading">
                            <div><span className="evt-eyebrow">THÔNG TIN SỰ KIỆN</span><h3>Chi tiết sự kiện</h3></div>
                            <button className="evt-modal-close" onClick={() => setSelectedEvent(null)} aria-label="Đóng">×</button>
                        </div>
                        {detailLoading ? <div className="evt-empty">Đang tải chi tiết...</div> : selectedEvent && <>
                            <div className="evt-detail-title">
                                <h4>{selectedEvent.event_name}</h4>
                                {renderStatus(selectedEvent.status)}
                                {Number(selectedEvent.is_locked) === 1 && <span className="evt-lock locked">Đã khóa</span>}
                            </div>
                            <div className="evt-detail-grid">
                                <div><span>Danh mục</span><strong>{selectedEvent.category_name || "Chưa phân loại"}</strong></div>
                                <div><span>Đơn vị tổ chức</span><strong>{selectedEvent.organization_name || "Chưa cập nhật"}</strong></div>
                                <div><span>Organizer phụ trách</span><strong>{selectedEvent.organizer_name || selectedEvent.organizer_username || "Chưa phân công"}</strong></div>
                                <div><span>Email Organizer</span><strong>{selectedEvent.organizer_email || "Chưa cập nhật"}</strong></div>
                                <div><span>Địa điểm</span><strong>{selectedEvent.location || "Chưa cập nhật"}</strong></div>
                                <div><span>Số lượt đăng ký</span><strong>{selectedEvent.registration_count ?? 0}{selectedEvent.capacity ? ` / ${selectedEvent.capacity}` : ""}</strong></div>
                                <div><span>Bắt đầu</span><strong>{formatDate(selectedEvent.start_time)}</strong></div>
                                <div><span>Kết thúc</span><strong>{formatDate(selectedEvent.end_time)}</strong></div>
                                <div><span>Mở đăng ký</span><strong>{formatDate(selectedEvent.registration_start)}</strong></div>
                                <div><span>Đóng đăng ký</span><strong>{formatDate(selectedEvent.registration_end)}</strong></div>
                                <div><span>Người tạo</span><strong>{selectedEvent.created_by_name || selectedEvent.created_by_username || "Chưa cập nhật"}</strong></div>
                                <div><span>Trạng thái đăng ký</span><strong>{Number(selectedEvent.registration_open) === 1 ? "Đang mở" : "Đang đóng"}</strong></div>
                            </div>
                            {selectedEvent.description && <div className="evt-description"><span>Mô tả</span><p>{selectedEvent.description}</p></div>}
                            {Number(selectedEvent.is_locked) === 1 && selectedEvent.locked_reason && <div className="evt-reason"><strong>Lý do khóa:</strong> {selectedEvent.locked_reason}<small>{formatDate(selectedEvent.locked_at)}</small></div>}
                            <div className="evt-history">
                                <h4>Lịch sử kiểm duyệt</h4>
                                {approvalHistory.length === 0 ? <p>Chưa có lịch sử kiểm duyệt.</p> : approvalHistory.map((item) => (
                                    <div className="evt-history-item" key={item.approval_id}>
                                        <div><strong>{item.decision === "APPROVED" ? "Đã duyệt" : "Đã từ chối"}</strong><span>{item.admin_name || item.admin_username || "Admin"} · {formatDate(item.reviewed_at)}</span></div>
                                        {item.feedback && <p>{item.feedback}</p>}
                                    </div>
                                ))}
                            </div>
                            <div className="evt-modal-footer"><button className="evt-btn secondary" onClick={() => setSelectedEvent(null)}>Đóng</button></div>
                        </>}
                    </section>
                </div>
            )}

            {modal && <div className="evt-overlay" onMouseDown={(event) => {
                if (event.target === event.currentTarget) closeModal();
            }}>
                <section className="evt-modal evt-action-modal">
                    <div className="evt-modal-heading">
                        <div><span className="evt-eyebrow">XÁC NHẬN THAO TÁC</span>
                            <h3>{modal.type === "approve" ? "Duyệt sự kiện" : modal.type === "reject" ? "Từ chối sự kiện" : modal.type === "lock" ? "Khóa sự kiện" : "Mở khóa sự kiện"}</h3>
                        </div>
                        <button className="evt-modal-close" onClick={closeModal} aria-label="Đóng">×</button>
                    </div>
                    <p className="evt-confirm-text">Bạn đang thao tác với sự kiện <strong>{modal.event.event_name}</strong>.</p>
                    {modal.type === "reject" && <label className="evt-modal-field">Lý do từ chối <span>*</span>
                        <textarea value={feedback} onChange={(event) => setFeedback(event.target.value)} rows="4" placeholder="Nhập lý do từ chối để Organizer biết và chỉnh sửa..." />
                    </label>}
                    {modal.type === "lock" && <label className="evt-modal-field">Lý do khóa sự kiện <span>*</span>
                        <textarea value={reason} onChange={(event) => setReason(event.target.value)} rows="4" placeholder="Nhập lý do khóa sự kiện..." />
                    </label>}
                    {modal.type === "approve" && <p>Sự kiện sẽ chuyển sang trạng thái <strong>Đã duyệt</strong>.</p>}
                    {modal.type === "unlock" && <p>Sự kiện sẽ được mở khóa. Việc đăng ký còn phụ thuộc vào thời hạn đăng ký của sự kiện.</p>}
                    <div className="evt-modal-footer">
                        <button className="evt-btn secondary" onClick={closeModal} disabled={actionLoading}>Hủy</button>
                        <button className={`evt-btn ${modal.type === "reject" ? "danger" : modal.type === "lock" ? "warning" : "primary"}`} onClick={runAction} disabled={actionLoading}>
                            {actionLoading ? "Đang xử lý..." : modal.type === "approve" ? "Xác nhận duyệt" : modal.type === "reject" ? "Xác nhận từ chối" : modal.type === "lock" ? "Xác nhận khóa" : "Xác nhận mở khóa"}
                        </button>
                    </div>
                </section>
            </div>}
        </div>
    );
}

export default EventManagement;
