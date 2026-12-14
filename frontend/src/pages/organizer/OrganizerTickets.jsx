import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import QRCode from "qrcode";
import { Html5Qrcode } from "html5-qrcode";
import api from "../../services/api";
import "./OrganizerTickets.css";

const dateTime = value => value ? new Date(value).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" }) : "—";
const escapeCsv = value => `"${String(value ?? "").replace(/"/g, '""')}"`;

export default function OrganizerTickets() {
    const [events, setEvents] = useState([]);
    const [eventId, setEventId] = useState("");
    const [eventInfo, setEventInfo] = useState(null);
    const [tickets, setTickets] = useState([]);
    const [qrImages, setQrImages] = useState({});
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const [scannerOpen, setScannerOpen] = useState(false);
    const [scanResult, setScanResult] = useState(null);
    const [search, setSearch] = useState("");
    const scannerRef = useRef(null);
    const scannerRunningRef = useRef(false);
    const scannerElementId = "organizer-qr-reader";

    const loadEvents = useCallback(async () => {
        try {
            setLoading(true); setError("");
            const response = await api.get("/organizer/tickets/events");
            const list = response.data.data || [];
            setEvents(list);
            if (list.length && !eventId) setEventId(String(list[0].event_id));
        } catch (err) {
            setError(err.response?.data?.message || "Không thể tải danh sách sự kiện.");
        } finally { setLoading(false); }
    }, [eventId]);

    const loadTickets = useCallback(async () => {
        if (!eventId) { setEventInfo(null); setTickets([]); return; }
        try {
            setLoading(true); setError("");
            const response = await api.get(`/organizer/tickets/events/${eventId}`);
            const data = response.data.data || {};
            setEventInfo(data.event || null);
            const rows = data.tickets || [];
            setTickets(rows);
            const images = {};
            await Promise.all(rows.filter(row => row.qr_token).map(async row => {
                try { images[row.ticket_id] = await QRCode.toDataURL(row.qr_token, { width: 180, margin: 2, errorCorrectionLevel: "M" }); }
                catch { /* Keep ticket visible even if QR rendering fails. */ }
            }));
            setQrImages(images);
        } catch (err) {
            setError(err.response?.data?.message || "Không thể tải danh sách vé.");
        } finally { setLoading(false); }
    }, [eventId]);

    useEffect(() => { loadEvents(); }, []); // Load the organizer's assigned events once.
    useEffect(() => { loadTickets(); }, [loadTickets]);

    const stopScanner = useCallback(async () => {
        const scanner = scannerRef.current;
        if (scanner && scannerRunningRef.current) {
            try { await scanner.stop(); } catch { /* Scanner may already be stopped. */ }
            scannerRunningRef.current = false;
        }
        if (scanner) {
            try { await scanner.clear(); } catch { /* Ignore cleanup errors. */ }
        }
        scannerRef.current = null;
    }, []);

    useEffect(() => () => { stopScanner(); }, [stopScanner]);

    const generateTickets = async () => {
        if (!eventId) return;
        if (!window.confirm("Tạo vé điện tử cho tất cả sinh viên đã xác nhận đăng ký nhưng chưa có vé?")) return;
        try {
            setBusy(true); setNotice(""); setError("");
            const response = await api.post(`/organizer/tickets/events/${eventId}/generate`);
            setNotice(response.data.message || "Đã xử lý tạo vé.");
            await Promise.all([loadTickets(), loadEvents()]);
        } catch (err) { setError(err.response?.data?.message || "Không thể tạo vé điện tử."); }
        finally { setBusy(false); }
    };

    const startScanner = async () => {
        if (!eventId) return;
        setScanResult(null); setError(""); setNotice(""); setScannerOpen(true);
        try {
            await new Promise(resolve => setTimeout(resolve, 100));
            const scanner = new Html5Qrcode(scannerElementId);
            scannerRef.current = scanner;
            await scanner.start(
                { facingMode: "environment" },
                { fps: 10, qrbox: { width: 230, height: 230 }, aspectRatio: 1 },
                async decodedText => {
                    if (!scannerRunningRef.current) return;
                    scannerRunningRef.current = false;
                    try { await scanner.stop(); } catch { /* Continue to validate token. */ }
                    try { await scanner.clear(); } catch { /* Ignore scanner cleanup errors. */ }
                    scannerRef.current = null;
                    try {
                        const response = await api.post(`/organizer/tickets/events/${eventId}/check-in`, { qr_token: decodedText.trim() });
                        setScanResult({ type: "success", message: response.data.message, data: response.data.data });
                    } catch (err) {
                        setScanResult({ type: "error", message: err.response?.data?.message || "Không thể xác thực mã QR.", data: err.response?.data?.data });
                    }
                    await loadTickets();
                    await loadEvents();
                },
                () => {}
            );
            scannerRunningRef.current = true;
        } catch (err) {
            setScannerOpen(false);
            setError("Không thể mở camera. Hãy cấp quyền camera và truy cập website bằng HTTPS hoặc localhost.");
            console.error("QR scanner error:", err);
        }
    };

    const closeScanner = async () => { await stopScanner(); setScannerOpen(false); };

    const exportAttendance = () => {
        const headers = ["STT", "Mã sinh viên", "Họ và tên", "Lớp", "Email", "Số điện thoại", "Mã vé", "Trạng thái vé", "Trạng thái điểm danh", "Thời gian điểm danh", "Người điểm danh"];
        const rows = tickets.map((t, index) => [index + 1, t.student_code, t.full_name, t.class_name, t.email, t.phone, t.ticket_code, t.ticket_status || "Chưa cấp vé", t.attendance_id ? "Đã điểm danh" : "Chưa điểm danh", t.checked_in_at ? dateTime(t.checked_in_at) : "", t.checked_in_by_name || ""]);
        const csv = "\uFEFF" + [headers, ...rows].map(row => row.map(escapeCsv).join(",")).join("\r\n");
        const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8;" }));
        const link = document.createElement("a");
        link.href = url; link.download = `diem_danh_su_kien_${eventId}.csv`; link.click();
        URL.revokeObjectURL(url);
    };

    const filteredTickets = useMemo(() => {
        const q = search.trim().toLowerCase();
        if (!q) return tickets;
        return tickets.filter(t => [t.student_code, t.full_name, t.class_name, t.ticket_code, t.email].some(v => String(v || "").toLowerCase().includes(q)));
    }, [tickets, search]);
    const checkedCount = tickets.filter(t => t.attendance_id).length;
    const activeCount = tickets.filter(t => t.ticket_id && t.ticket_status === "ACTIVE").length;

    return <div className="ot-page">
        <div className="ot-heading"><div><span className="ot-eyebrow">ORGANIZER WORKSPACE</span><h2>Quản lý vé điện tử và mã QR</h2><p>Tạo vé cho sinh viên đã xác nhận đăng ký và điểm danh bằng camera.</p></div><div className="ot-heading-actions"><button className="ot-button ot-outline" disabled={!tickets.length} onClick={exportAttendance}>⇩ Xuất danh sách điểm danh</button><button className="ot-button ot-primary" disabled={!eventId || busy} onClick={generateTickets}>{busy ? "Đang tạo..." : "＋ Tạo vé điện tử"}</button></div></div>
        {notice && <div className="ot-alert success"><span>{notice}</span><button onClick={() => setNotice("")}>×</button></div>}
        {error && <div className="ot-alert error"><span>{error}</span><button onClick={() => setError("")}>×</button></div>}
        <section className="ot-toolbar"><label>Chọn sự kiện<select value={eventId} onChange={e => setEventId(e.target.value)}><option value="">-- Chọn sự kiện --</option>{events.map(e => <option key={e.event_id} value={e.event_id}>{e.event_name}</option>)}</select></label><div className="ot-toolbar-buttons"><button className="ot-button ot-primary" disabled={!eventId || !eventInfo || eventInfo.status !== "APPROVED"} onClick={startScanner}>▦ Quét mã QR điểm danh</button><button className="ot-button ot-outline" onClick={() => { loadEvents(); loadTickets(); }}>↻ Làm mới</button></div></section>
        {loading ? <div className="ot-empty">Đang tải dữ liệu...</div> : !eventId ? <div className="ot-empty">Bạn chưa được phân công sự kiện nào.</div> : <>
            <div className="ot-stats"><div><span>Sinh viên đã xác nhận</span><strong>{tickets.length}</strong></div><div><span>Đã cấp vé</span><strong>{tickets.filter(t => t.ticket_id).length}</strong></div><div><span>Đã điểm danh</span><strong className="ot-green">{checkedCount}</strong></div><div><span>Chưa điểm danh</span><strong className="ot-orange">{Math.max(0, tickets.length - checkedCount)}</strong></div></div>
            <section className="ot-panel"><div className="ot-panel-head"><div><h3>{eventInfo?.event_name || "Danh sách vé"}</h3><p>Chỉ hiển thị sinh viên có đăng ký ở trạng thái đã xác nhận.</p></div><input className="ot-search" value={search} onChange={e => setSearch(e.target.value)} placeholder="Tìm mã SV, họ tên, mã vé..." /></div>
                {filteredTickets.length === 0 ? <div className="ot-empty">Chưa có sinh viên xác nhận đăng ký hoặc không tìm thấy kết quả.</div> : <div className="ot-table-wrap"><table className="ot-table"><thead><tr><th>Sinh viên</th><th>Lớp</th><th>Mã vé</th><th>Trạng thái vé</th><th>Điểm danh</th><th>Thời gian</th><th>Mã QR</th></tr></thead><tbody>{filteredTickets.map(t => <tr key={t.registration_id}><td><strong>{t.full_name}</strong><small>{t.student_code}</small></td><td>{t.class_name || "—"}</td><td>{t.ticket_code || "Chưa cấp vé"}</td><td><span className={`ot-badge ${String(t.ticket_status || "none").toLowerCase()}`}>{t.ticket_status === "ACTIVE" ? "Có hiệu lực" : t.ticket_status === "USED" ? "Đã sử dụng" : t.ticket_status === "REVOKED" ? "Đã thu hồi" : "Chưa cấp"}</span></td><td><span className={`ot-badge ${t.attendance_id ? "checked" : "unchecked"}`}>{t.attendance_id ? "Đã điểm danh" : "Chưa điểm danh"}</span></td><td>{dateTime(t.checked_in_at)}</td><td>{qrImages[t.ticket_id] ? <button className="ot-qr-thumb" title="Xem mã QR" onClick={() => window.open(qrImages[t.ticket_id], "_blank", "noopener,noreferrer")}><img src={qrImages[t.ticket_id]} alt={`QR ${t.ticket_code}`} /></button> : "—"}</td></tr>)}</tbody></table></div>}
            </section>
        </>}
        {scannerOpen && <div className="ot-overlay"><div className="ot-scanner-modal"><div className="ot-modal-head"><div><h3>Quét mã QR điểm danh</h3><p>{eventInfo?.event_name}</p></div><button onClick={closeScanner}>×</button></div><div id={scannerElementId} className="ot-camera-box" />{scanResult && <div className={`ot-scan-result ${scanResult.type}`}><strong>{scanResult.message}</strong>{scanResult.data?.student && <p>{scanResult.data.student.full_name} · {scanResult.data.student.student_code}</p>}</div>}<div className="ot-modal-actions"><button className="ot-button ot-outline" onClick={closeScanner}>Đóng camera</button><button className="ot-button ot-primary" onClick={startScanner}>Quét tiếp</button></div></div></div>}
    </div>;
}
