import { useCallback, useEffect, useMemo, useState } from "react";
import api from "../../services/api";
import "./StudentNotifications.css";

const typeLabels = {
    REGISTRATION: "Đăng ký sự kiện",
    EVENT_UPDATE: "Cập nhật sự kiện",
    EVENT_REMINDER: "Nhắc nhở sự kiện",
    GENERAL: "Thông báo chung"
};

const formatDate = value => value
    ? new Date(value).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" })
    : "--";

function StudentNotifications({ active = "notifications-list" }) {
    const [items, setItems] = useState([]);
    const [summary, setSummary] = useState({ total: 0, unread: 0 });
    const [selected, setSelected] = useState(null);
    const [filter, setFilter] = useState(active === "notifications-read" ? "unread" : "all");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [busy, setBusy] = useState(false);

    const loadNotifications = useCallback(async () => {
        try {
            setLoading(true);
            setError("");
            const response = await api.get("/student/notifications", {
                params: { limit: 100, unread: filter === "unread" ? 1 : undefined }
            });
            setItems(response.data.data || []);
            setSummary(response.data.summary || { total: 0, unread: 0 });
        } catch (err) {
            setError(err.response?.data?.message || "Không thể tải danh sách thông báo.");
        } finally {
            setLoading(false);
        }
    }, [filter]);

    useEffect(() => { loadNotifications(); }, [loadNotifications]);
    useEffect(() => {
        if (active === "notifications-read") setFilter("unread");
        else if (active === "notifications-list") setFilter("all");
    }, [active]);

    const openDetail = async item => {
        try {
            setBusy(true);
            setError("");
            const response = await api.get(`/student/notifications/${item.notification_id}`);
            setSelected(response.data.data);
            setItems(current => current.map(row => row.notification_id === item.notification_id
                ? { ...row, is_read: 1, read_at: row.read_at || new Date().toISOString() }
                : row));
            setSummary(current => ({ ...current, unread: Math.max(0, current.unread - (Number(item.is_read) === 0 ? 1 : 0)) }));
        } catch (err) {
            setError(err.response?.data?.message || "Không thể tải chi tiết thông báo.");
        } finally {
            setBusy(false);
        }
    };

    const markRead = async item => {
        try {
            setBusy(true);
            await api.patch(`/student/notifications/${item.notification_id}/read`);
            setItems(current => current.map(row => row.notification_id === item.notification_id ? { ...row, is_read: 1 } : row));
            setSummary(current => ({ ...current, unread: Math.max(0, current.unread - (Number(item.is_read) === 0 ? 1 : 0)) }));
            setMessage("Đã đánh dấu thông báo đã đọc.");
        } catch (err) {
            setError(err.response?.data?.message || "Không thể cập nhật thông báo.");
        } finally { setBusy(false); }
    };

    const markAllRead = async () => {
        try {
            setBusy(true);
            const response = await api.patch("/student/notifications/read-all");
            setItems(current => current.map(row => ({ ...row, is_read: 1 })));
            setSummary(current => ({ ...current, unread: 0 }));
            setMessage(response.data.message || "Đã đánh dấu tất cả thông báo đã đọc.");
        } catch (err) {
            setError(err.response?.data?.message || "Không thể cập nhật danh sách thông báo.");
        } finally { setBusy(false); }
    };

    const visibleItems = useMemo(() => filter === "unread"
        ? items.filter(item => Number(item.is_read) === 0)
        : items, [items, filter]);

    return <div className="student-notifications-page">
        {selected ? <section className="student-notification-detail-card">
            <button type="button" className="sn-back-button" onClick={() => setSelected(null)}>← Quay lại danh sách</button>
            <div className="sn-detail-meta">
                <span className="sn-type">{typeLabels[selected.notification_type] || "Thông báo"}</span>
                <span>{formatDate(selected.created_at)}</span>
            </div>
            <h2>{selected.title}</h2>
            {selected.event_name && <div className="sn-related-event">Sự kiện liên quan: <strong>{selected.event_name}</strong></div>}
            <p className="sn-detail-content">{selected.content}</p>
            {selected.location && <div className="sn-related-event">Địa điểm: <strong>{selected.location}</strong></div>}
            {selected.start_time && <div className="sn-related-event">Thời gian: <strong>{formatDate(selected.start_time)}</strong></div>}
            <div className="sn-detail-footer"><span className="sn-read-status read">Đã đọc</span><span>Ngày nhận: {formatDate(selected.created_at)}</span></div>
        </section> : <section className="student-notifications-card">
            <div className="sn-heading-row">
                <div><h2>Danh sách thông báo</h2><p>Theo dõi các thông báo liên quan đến tài khoản và sự kiện của bạn.</p></div>
                <button type="button" className="sn-refresh-button" onClick={loadNotifications} disabled={loading}>↻ Làm mới</button>
            </div>
            <div className="sn-summary-row">
                <div className="sn-summary-item"><span>Tổng thông báo</span><strong>{summary.total}</strong></div>
                <div className="sn-summary-item"><span>Chưa đọc</span><strong className="sn-unread-number">{summary.unread}</strong></div>
                <button type="button" className="sn-mark-all-button" onClick={markAllRead} disabled={busy || summary.unread === 0}>Đánh dấu tất cả đã đọc</button>
            </div>
            <div className="sn-filter-row">
                <div className="sn-tabs">
                    <button type="button" className={filter === "all" ? "active" : ""} onClick={() => setFilter("all")}>Tất cả ({summary.total})</button>
                    <button type="button" className={filter === "unread" ? "active" : ""} onClick={() => setFilter("unread")}>Chưa đọc ({summary.unread})</button>
                </div>
            </div>
            {message && <div className="sn-alert success">{message}</div>}
            {error && <div className="sn-alert error">{error}<button type="button" onClick={loadNotifications}>Thử lại</button></div>}
            {loading ? <div className="sn-empty">Đang tải thông báo...</div>
                : visibleItems.length === 0 ? <div className="sn-empty">{filter === "unread" ? "Bạn không có thông báo chưa đọc." : "Bạn chưa có thông báo nào."}</div>
                : <div className="sn-list">{visibleItems.map(item => <article key={item.notification_id} className={`sn-item ${Number(item.is_read) === 0 ? "unread" : ""}`}>
                    <button type="button" className="sn-item-main" onClick={() => openDetail(item)} disabled={busy}>
                        <span className="sn-unread-dot" />
                        <span className="sn-item-body"><span className="sn-item-topline"><strong>{item.title}</strong><span className="sn-item-date">{formatDate(item.created_at)}</span></span>
                            <span className="sn-item-content">{item.content}</span>
                            <span className="sn-item-bottom"><span className="sn-type">{typeLabels[item.notification_type] || "Thông báo"}</span>{item.event_name && <span>Sự kiện: {item.event_name}</span>}</span>
                        </span>
                    </button>
                    {Number(item.is_read) === 0 && <button type="button" className="sn-mark-read-button" onClick={() => markRead(item)} disabled={busy}>Đánh dấu đã đọc</button>}
                </article>)}</div>}
        </section>}
    </div>;
}

export default StudentNotifications;
