import { useCallback, useEffect, useState } from "react";
import api from "../../services/api";
import "./OrganizerNotifications.css";

const formatDate = value => value ? new Date(value).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" }) : "—";

function OrganizerNotifications() {
    const [tab, setTab] = useState("received");
    const [filter, setFilter] = useState("ALL");
    const [received, setReceived] = useState([]);
    const [sent, setSent] = useState([]);
    const [events, setEvents] = useState([]);
    const [students, setStudents] = useState([]);
    const [summary, setSummary] = useState({ total: 0, unread: 0, read: 0 });
    const [loading, setLoading] = useState(false);
    const [sending, setSending] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");
    const [selected, setSelected] = useState(null);
    const [eventId, setEventId] = useState("");
    const [recipientType, setRecipientType] = useState("ALL");
    const [recipientIds, setRecipientIds] = useState([]);
    const [title, setTitle] = useState("");
    const [content, setContent] = useState("");

    const loadReceived = useCallback(async () => {
        setLoading(true); setError("");
        try {
            const { data } = await api.get("/organizer/notifications", { params: { status: filter } });
            setReceived(data.data.notifications || []);
            setSummary(data.data.summary || { total: 0, unread: 0, read: 0 });
        } catch (e) { setError(e.response?.data?.message || "Không thể tải thông báo nhận được."); }
        finally { setLoading(false); }
    }, [filter]);

    const loadSent = useCallback(async () => {
        setLoading(true); setError("");
        try {
            const { data } = await api.get("/organizer/notifications/sent");
            setSent(data.data.notifications || []);
            setSummary(data.data.summary || { total: 0, unread: 0, read: 0 });
        } catch (e) { setError(e.response?.data?.message || "Không thể tải lịch sử gửi."); }
        finally { setLoading(false); }
    }, []);

    const loadEvents = useCallback(async () => {
        try { const { data } = await api.get("/organizer/notifications/events"); setEvents(data.data || []); }
        catch (e) { setError(e.response?.data?.message || "Không thể tải sự kiện được phân công."); }
    }, []);

    const loadStudents = useCallback(async id => {
        if (!id) { setStudents([]); return; }
        try { const { data } = await api.get(`/organizer/notifications/events/${id}/recipients`); setStudents(data.data || []); setRecipientIds([]); }
        catch (e) { setStudents([]); setError(e.response?.data?.message || "Không thể tải danh sách sinh viên đăng ký."); }
    }, []);

    useEffect(() => {
        setSelected(null);
        if (tab === "received") loadReceived();
        if (tab === "sent") loadSent();
        if (tab === "compose") loadEvents();
    }, [tab, loadReceived, loadSent, loadEvents]);

    useEffect(() => { if (tab === "compose" && eventId) loadStudents(eventId); }, [tab, eventId, loadStudents]);

    const markRead = async id => {
        try {
            await api.patch(`/organizer/notifications/${id}/read`);
            setReceived(items => items.map(n => n.notification_id === id ? { ...n, is_read: 1, read_at: n.read_at || new Date().toISOString() } : n));
            setSummary(s => ({ ...s, unread: Math.max(0, s.unread - 1), read: s.read + 1 }));
            setSelected(current => current?.notification_id === id ? { ...current, is_read: 1 } : current);
        } catch (e) { setError(e.response?.data?.message || "Không thể cập nhật thông báo."); }
    };

    const openDetail = async item => {
        setSelected(item);
        if (!Number(item.is_read)) await markRead(item.notification_id);
    };

    const markAll = async () => {
        try {
            await api.patch("/organizer/notifications/read-all");
            setReceived(items => items.map(n => ({ ...n, is_read: 1 })));
            setSummary(s => ({ ...s, read: s.read + s.unread, unread: 0 }));
            setSelected(current => current ? { ...current, is_read: 1 } : current);
            setSuccess("Đã đánh dấu tất cả thông báo là đã đọc.");
        } catch (e) { setError(e.response?.data?.message || "Không thể cập nhật thông báo."); }
    };

    const toggleStudent = id => setRecipientIds(old => old.includes(id) ? old.filter(x => x !== id) : [...old, id]);

    const send = async event => {
        event.preventDefault(); setSending(true); setError(""); setSuccess("");
        try {
            const { data } = await api.post("/organizer/notifications/send", {
                eventId: Number(eventId), title, content, recipientType,
                recipientIds: recipientType === "SELECTED" ? recipientIds : []
            });
            setSuccess(data.message || "Đã gửi thông báo.");
            setTitle(""); setContent(""); setRecipientIds([]); setTab("sent");
        } catch (e) { setError(e.response?.data?.message || "Gửi thông báo thất bại."); }
        finally { setSending(false); }
    };

    const currentList = tab === "received" ? received : sent;

    return <div className="org-notifications">
        <div className="orgn-heading"><div><span className="orgn-eyebrow">ORGANIZER · NOTIFICATION CENTER</span><h2>Quản lý thông báo</h2><p>Tiếp nhận thông báo từ Admin và gửi thông báo đến sinh viên đăng ký sự kiện của bạn.</p></div></div>
        {error && <div className="orgn-alert error">{error}</div>}
        {success && <div className="orgn-alert success">{success}</div>}
        <div className="orgn-tabs">
            <button className={tab === "received" ? "active" : ""} onClick={() => { setSuccess(""); setTab("received"); }}>Thông báo nhận được</button>
            <button className={tab === "compose" ? "active" : ""} onClick={() => { setError(""); setSuccess(""); setTab("compose"); }}>Gửi thông báo</button>
            <button className={tab === "sent" ? "active" : ""} onClick={() => { setSuccess(""); setTab("sent"); }}>Lịch sử gửi</button>
        </div>

        {tab === "compose" ? <form className="orgn-panel orgn-form" onSubmit={send}>
            <div><h3>Soạn thông báo cho sinh viên</h3><p>Chỉ sinh viên đã đăng ký sự kiện được chọn mới xuất hiện trong danh sách người nhận.</p></div>
            <label>Sự kiện<select value={eventId} onChange={e => setEventId(e.target.value)} required><option value="">-- Chọn sự kiện --</option>{events.map(event => <option key={event.event_id} value={event.event_id}>{event.event_name} ({event.registered_count} sinh viên)</option>)}</select></label>
            <label>Tiêu đề<input value={title} maxLength={200} onChange={e => setTitle(e.target.value)} required placeholder="Nhập tiêu đề thông báo" /></label>
            <label>Nội dung<textarea rows={5} value={content} onChange={e => setContent(e.target.value)} required placeholder="Nhập nội dung thông báo..." /></label>
            <fieldset><legend>Người nhận</legend>
                <label className="orgn-radio"><input type="radio" checked={recipientType === "ALL"} onChange={() => setRecipientType("ALL")} /> Tất cả sinh viên đã đăng ký sự kiện</label>
                <label className="orgn-radio"><input type="radio" checked={recipientType === "SELECTED"} onChange={() => setRecipientType("SELECTED")} /> Chọn sinh viên cụ thể</label>
            </fieldset>
            {recipientType === "SELECTED" && <div className="orgn-student-list">
                {!eventId ? <p>Vui lòng chọn sự kiện trước.</p> : students.length === 0 ? <p>Chưa có sinh viên đăng ký phù hợp.</p> :
                    students.map(student => <label key={student.user_id} className="orgn-student"><input type="checkbox" checked={recipientIds.includes(student.user_id)} onChange={() => toggleStudent(student.user_id)} /><span><strong>{student.full_name}</strong><small>{student.student_code} · {student.class_name || "Chưa có lớp"} · {student.email || "Chưa có email"}</small></span></label>)}
            </div>}
            <button className="orgn-primary" type="submit" disabled={sending || !eventId || (recipientType === "SELECTED" && !recipientIds.length)}>{sending ? "Đang gửi..." : "Gửi thông báo"}</button>
        </form> : selected ? <section className="orgn-panel orgn-detail">
            <button type="button" className="orgn-back" onClick={() => setSelected(null)}>← Quay lại danh sách</button>
            <div className="orgn-detail-meta"><span className="orgn-detail-type">{tab === "received" ? "Thông báo nhận được" : "Thông báo đã gửi"}</span><span>{formatDate(selected.created_at)}</span></div>
            <h2>{selected.title}</h2>
            {selected.event_name && <div className="orgn-detail-related">Sự kiện liên quan: <strong>{selected.event_name}</strong></div>}
            <p className="orgn-detail-content">{selected.content}</p>
            <div className="orgn-detail-footer"><span>{tab === "received" ? `Người gửi: ${selected.sender_name || "Hệ thống"}` : `Người nhận: ${selected.recipient_name || selected.recipient_username || "Sinh viên"}`}</span><span className={`orgn-status ${Number(selected.is_read) ? "read" : ""}`}>{Number(selected.is_read) ? "Đã đọc" : "Chưa đọc"}</span></div>
        </section> : <section className="orgn-panel">
            <div className="orgn-panel-head"><div><h3>{tab === "received" ? "Thông báo nhận được" : "Lịch sử thông báo đã gửi"}</h3><p>{tab === "received" ? `${summary.unread} thông báo chưa đọc` : `${summary.total} lượt gửi`}</p></div>
                {tab === "received" && <button className="orgn-secondary" onClick={markAll} disabled={!summary.unread}>Đánh dấu tất cả đã đọc</button>}
            </div>
            {tab === "received" && <div className="orgn-filters">{["ALL", "UNREAD", "READ"].map(v => <button key={v} className={filter === v ? "active" : ""} onClick={() => setFilter(v)}>{v === "ALL" ? `Tất cả (${summary.total})` : v === "UNREAD" ? `Chưa đọc (${summary.unread})` : `Đã đọc (${summary.read})`}</button>)}</div>}
            {loading ? <div className="orgn-empty">Đang tải dữ liệu...</div> : currentList.length === 0 ? <div className="orgn-empty">Chưa có thông báo nào.</div> :
                <div className="orgn-list">{currentList.map(n => <button type="button" className={`orgn-item ${tab === "received" && !Number(n.is_read) ? "unread" : ""}`} key={n.notification_id} onClick={() => openDetail(n)}>
                    <span className="orgn-item-body"><span className="orgn-item-title"><strong>{n.title}</strong>{tab === "received" && !Number(n.is_read) && <span className="orgn-new">CHƯA ĐỌC</span>}</span>
                        {n.event_name && <span className="orgn-event-name">Sự kiện: {n.event_name}</span>}<span className="orgn-item-content">{n.content}</span>
                        <small>{tab === "received" ? `Người gửi: ${n.sender_name || "Hệ thống"}` : `Người nhận: ${n.recipient_name || n.recipient_username || "Sinh viên"}`} · {formatDate(n.created_at)}</small>
                    </span><span className="orgn-open-label">Xem chi tiết →</span>
                </button>)}</div>}
        </section>}
    </div>;
}
export default OrganizerNotifications;
