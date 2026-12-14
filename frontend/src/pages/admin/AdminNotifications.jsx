import { useCallback, useEffect, useState } from "react";
import api from "../../services/api";
import "./AdminNotifications.css";

const config = () => ({ headers: { Authorization: `Bearer ${localStorage.getItem("token")}` } });
const dateText = value => value ? new Date(value).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" }) : "—";

function AdminNotifications() {
    const [tab, setTab] = useState("received");
    const [filter, setFilter] = useState("ALL");
    const [received, setReceived] = useState([]);
    const [sent, setSent] = useState([]);
    const [organizers, setOrganizers] = useState([]);
    const [summary, setSummary] = useState({ total: 0, unread: 0, read: 0 });
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [selected, setSelected] = useState(null);
    const [title, setTitle] = useState("");
    const [content, setContent] = useState("");
    const [recipientType, setRecipientType] = useState("ALL");
    const [recipientIds, setRecipientIds] = useState([]);
    const [sending, setSending] = useState(false);

    const loadReceived = useCallback(async () => {
        setLoading(true); setError("");
        try {
            const { data } = await api.get("/admin/notifications", { ...config(), params: { status: filter } });
            setReceived(data.data.notifications || []);
            setSummary(data.data.summary || { total: 0, unread: 0, read: 0 });
        } catch (e) { setError(e.response?.data?.message || "Không tải được thông báo nhận."); }
        finally { setLoading(false); }
    }, [filter]);

    const loadSent = useCallback(async () => {
        setLoading(true); setError("");
        try {
            const { data } = await api.get("/admin/notifications/sent", config());
            setSent(data.data.notifications || []);
            setSummary(data.data.summary || { total: 0, unread: 0, read: 0 });
        } catch (e) { setError(e.response?.data?.message || "Không tải được lịch sử gửi."); }
        finally { setLoading(false); }
    }, []);

    const loadOrganizers = useCallback(async () => {
        try {
            const { data } = await api.get("/admin/notifications/organizers", config());
            setOrganizers(data.data || []);
        } catch (e) { setError(e.response?.data?.message || "Không tải được danh sách Organizer."); }
    }, []);

    useEffect(() => {
        setSelected(null);
        if (tab === "received") loadReceived();
        if (tab === "sent") loadSent();
        if (tab === "compose") loadOrganizers();
    }, [tab, loadReceived, loadSent, loadOrganizers]);

    const markRead = async id => {
        try {
            await api.patch(`/admin/notifications/${id}/read`, {}, config());
            setReceived(items => items.map(n => n.notification_id === id ? { ...n, is_read: 1, read_at: n.read_at || new Date().toISOString() } : n));
            setSummary(s => ({ ...s, unread: Math.max(0, s.unread - 1), read: s.read + 1 }));
            setSelected(current => current?.notification_id === id ? { ...current, is_read: 1 } : current);
        } catch (e) { setError(e.response?.data?.message || "Không thể đánh dấu đã đọc."); }
    };

    const openDetail = async item => {
        setSelected(item);
        if (!Number(item.is_read)) await markRead(item.notification_id);
    };

    const markAll = async () => {
        try {
            await api.patch("/admin/notifications/read-all", {}, config());
            setReceived(items => items.map(n => ({ ...n, is_read: 1 })));
            setSummary(s => ({ ...s, read: s.read + s.unread, unread: 0 }));
            setSelected(current => current ? { ...current, is_read: 1 } : current);
            setMessage("Đã đánh dấu tất cả thông báo là đã đọc.");
        } catch (e) { setError(e.response?.data?.message || "Không thể cập nhật."); }
    };

    const toggleRecipient = id => setRecipientIds(current => current.includes(id) ? current.filter(x => x !== id) : [...current, id]);

    const send = async event => {
        event.preventDefault(); setSending(true); setError(""); setMessage("");
        try {
            const { data } = await api.post("/admin/notifications/send", {
                title, content, recipientType, recipientIds: recipientType === "SELECTED" ? recipientIds : []
            }, config());
            setMessage(data.message || "Đã gửi thông báo.");
            setTitle(""); setContent(""); setRecipientIds([]); setTab("sent");
        } catch (e) { setError(e.response?.data?.message || "Gửi thông báo thất bại."); }
        finally { setSending(false); }
    };

    const list = tab === "received" ? received : sent;

    return <div className="admin-notifications">
        <div className="an-heading"><div><span className="an-eyebrow">A05 · NOTIFICATION CENTER</span><h2>Quản lý thông báo</h2><p>Tiếp nhận thông báo từ Organizer và gửi thông báo đến Organizer.</p></div></div>
        {error && <div className="an-alert error">{error}</div>}
        {message && <div className="an-alert success">{message}</div>}
        <div className="an-tabs">
            <button className={tab === "received" ? "active" : ""} onClick={() => { setMessage(""); setTab("received"); }}>Thông báo nhận được</button>
            <button className={tab === "compose" ? "active" : ""} onClick={() => { setError(""); setMessage(""); setTab("compose"); }}>Gửi thông báo</button>
            <button className={tab === "sent" ? "active" : ""} onClick={() => { setMessage(""); setTab("sent"); }}>Lịch sử gửi</button>
        </div>

        {tab === "compose" ? <form className="an-panel an-form" onSubmit={send}>
            <h3>Soạn thông báo cho Organizer</h3>
            <label>Tiêu đề<input maxLength={200} value={title} onChange={e => setTitle(e.target.value)} required placeholder="Nhập tiêu đề thông báo" /></label>
            <label>Nội dung<textarea rows={5} value={content} onChange={e => setContent(e.target.value)} required placeholder="Nhập nội dung thông báo..." /></label>
            <fieldset><legend>Người nhận</legend>
                <label className="an-radio"><input type="radio" checked={recipientType === "ALL"} onChange={() => setRecipientType("ALL")} /> Tất cả Organizer đang hoạt động</label>
                <label className="an-radio"><input type="radio" checked={recipientType === "SELECTED"} onChange={() => setRecipientType("SELECTED")} /> Chọn Organizer cụ thể</label>
            </fieldset>
            {recipientType === "SELECTED" && <div className="an-recipient-list">
                {organizers.length === 0 ? <p>Chưa có Organizer đang hoạt động.</p> : organizers.map(org => <label className="an-recipient" key={org.user_id}>
                    <input type="checkbox" checked={recipientIds.includes(org.user_id)} onChange={() => toggleRecipient(org.user_id)} />
                    <span><strong>{org.full_name}</strong><small>{org.username} · {org.email || "Chưa có email"}</small></span>
                </label>)}
            </div>}
            <button className="an-primary" type="submit" disabled={sending || (recipientType === "SELECTED" && recipientIds.length === 0)}>{sending ? "Đang gửi..." : "Gửi thông báo"}</button>
        </form> : selected ? <section className="an-panel an-detail">
            <button type="button" className="an-back" onClick={() => setSelected(null)}>← Quay lại danh sách</button>
            <div className="an-detail-meta"><span className="an-detail-type">{tab === "received" ? "Thông báo nhận được" : "Thông báo đã gửi"}</span><span>{dateText(selected.created_at)}</span></div>
            <h2>{selected.title}</h2>
            {selected.event_name && <div className="an-detail-related">Sự kiện liên quan: <strong>{selected.event_name}</strong></div>}
            <p className="an-detail-content">{selected.content}</p>
            <div className="an-detail-footer">
                <span>{tab === "received" ? `Người gửi: ${selected.sender_name || "Hệ thống"}` : `Người nhận: ${selected.recipient_name || selected.recipient_username || "Organizer"}`}</span>
                <span className={`an-status ${Number(selected.is_read) ? "read" : ""}`}>{Number(selected.is_read) ? "Đã đọc" : "Chưa đọc"}</span>
            </div>
        </section> : <div className="an-panel">
            <div className="an-panel-head"><div><h3>{tab === "received" ? "Thông báo Admin nhận được" : "Lịch sử thông báo đã gửi"}</h3><p>{tab === "received" ? `${summary.unread} thông báo chưa đọc` : `${summary.total} lượt gửi`}</p></div>
                {tab === "received" && <button className="an-secondary" onClick={markAll} disabled={!summary.unread}>Đánh dấu tất cả đã đọc</button>}
            </div>
            {tab === "received" && <div className="an-filters">{["ALL", "UNREAD", "READ"].map(v => <button key={v} className={filter === v ? "active" : ""} onClick={() => setFilter(v)}>{v === "ALL" ? `Tất cả (${summary.total})` : v === "UNREAD" ? `Chưa đọc (${summary.unread})` : `Đã đọc (${summary.read})`}</button>)}</div>}
            {loading ? <div className="an-empty">Đang tải...</div> : list.length === 0 ? <div className="an-empty">Chưa có thông báo.</div> :
                <div className="an-list">{list.map(n => <button type="button" className={`an-item ${tab === "received" && !Number(n.is_read) ? "unread" : ""}`} key={n.notification_id} onClick={() => openDetail(n)}>
                    <span className="an-item-body"><span className="an-item-title"><strong>{n.title}</strong>{tab === "received" && !Number(n.is_read) && <span className="an-new">CHƯA ĐỌC</span>}</span>
                        <span className="an-item-content">{n.content}</span><small>{tab === "received" ? `Người gửi: ${n.sender_name || "Hệ thống"}` : `Người nhận: ${n.recipient_name || n.recipient_username || "Organizer"}`} · {dateText(n.created_at)}</small>
                    </span><span className="an-open-label">Xem chi tiết →</span>
                </button>)}</div>}
        </div>}
    </div>;
}
export default AdminNotifications;
