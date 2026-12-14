import { useCallback, useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import api from "../../services/api";
import "./StudentTickets.css";

const dateTime = value => value
    ? new Date(value).toLocaleString("vi-VN", { dateStyle: "medium", timeStyle: "short" })
    : "—";

const registrationLabel = status => ({
    PENDING: "Chờ xác nhận",
    CONFIRMED: "Đã xác nhận",
    REJECTED: "Từ chối",
    CANCELLED: "Đã hủy"
}[status] || "Không xác định");

export default function StudentTickets({ active }) {
    const [student, setStudent] = useState(null);
    const [tickets, setTickets] = useState([]);
    const [qrImages, setQrImages] = useState({});
    const [selectedRegistrationId, setSelectedRegistrationId] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");
    const [keyword, setKeyword] = useState("");

    const loadTickets = useCallback(async () => {
        try {
            setLoading(true);
            setError("");
            const response = await api.get("/student/tickets");
            const data = response.data.data || {};
            const rows = data.tickets || [];
            setStudent(data.student || null);
            setTickets(rows);

            const images = {};
            await Promise.all(rows.filter(row => row.qr_token && row.ticket_id).map(async row => {
                try {
                    images[row.ticket_id] = await QRCode.toDataURL(row.qr_token, {
                        width: 280, margin: 2, errorCorrectionLevel: "M"
                    });
                } catch (qrError) {
                    console.error("Không thể tạo ảnh QR:", qrError);
                }
            }));
            setQrImages(images);
        } catch (err) {
            setError(err.response?.data?.message || "Không thể tải thông tin vé.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { loadTickets(); }, [loadTickets]);

    const filtered = useMemo(() => {
        const q = keyword.trim().toLocaleLowerCase("vi");
        if (!q) return tickets;
        return tickets.filter(item =>
            [item.event_name, item.ticket_code, item.category_name, item.location]
                .some(value => String(value || "").toLocaleLowerCase("vi").includes(q))
        );
    }, [tickets, keyword]);

    const activeTickets = filtered.filter(item => item.ticket_id && item.ticket_status === "ACTIVE");
    const checkedIn = filtered.filter(item => item.attendance_id);
    const history = filtered.filter(item => item.attendance_id || item.event_status === "COMPLETED"
        || item.registration_status === "CANCELLED" || item.registration_status === "REJECTED");
    const selected = tickets.find(item => String(item.registration_id) === String(selectedRegistrationId));

    const view = active === "tickets-registered" ? "registered"
        : active === "tickets-history" ? "history" : "tickets";

    const title = view === "registered" ? "Sự kiện đã đăng ký"
        : view === "history" ? "Lịch sử tham gia sự kiện" : "Vé điện tử và mã QR";

    const downloadQr = (item) => {
        const image = qrImages[item.ticket_id];
        if (!image) return;
        const link = document.createElement("a");
        link.href = image;
        link.download = `QR_${item.ticket_code || item.ticket_id}.png`;
        link.click();
    };

    const renderStatus = item => (
        <div className="st-status-stack">
            <span className={`st-pill ${String(item.registration_status || "").toLowerCase()}`}>
                {registrationLabel(item.registration_status)}
            </span>
            {item.ticket_id && <span className={`st-pill ${String(item.ticket_status || "").toLowerCase()}`}>
                {item.ticket_status === "ACTIVE" ? "Vé có hiệu lực"
                    : item.ticket_status === "USED" ? "Vé đã sử dụng" : "Vé đã thu hồi"}
            </span>}
            {item.attendance_id
                ? <span className="st-pill checked">Đã điểm danh</span>
                : item.ticket_id && item.ticket_status === "ACTIVE"
                    ? <span className="st-pill waiting">Chưa điểm danh</span> : null}
        </div>
    );

    const renderRows = (rows, emptyText) => rows.length === 0
        ? <div className="st-empty"><span>🎫</span><strong>{emptyText}</strong><p>Dữ liệu sẽ xuất hiện tại đây khi bạn đăng ký hoặc tham gia sự kiện.</p></div>
        : <div className="st-list">{rows.map(item => (
            <article className="st-event-card" key={item.registration_id}>
                <div className="st-event-main">
                    <div className="st-event-icon">🎟️</div>
                    <div className="st-event-info">
                        <span className="st-category">{item.category_name || "Sự kiện EPU"}</span>
                        <h3>{item.event_name}</h3>
                        <p>◷ {dateTime(item.start_time)} – {dateTime(item.end_time)}</p>
                        <p>⌖ {item.location || "Chưa cập nhật địa điểm"}</p>
                        {item.ticket_code && <p className="st-ticket-code">Mã vé: <strong>{item.ticket_code}</strong></p>}
                    </div>
                </div>
                <div className="st-event-side">
                    {renderStatus(item)}
                    {item.registration_status === "CONFIRMED" && item.ticket_id && item.ticket_status !== "REVOKED" && (
                        <button type="button" className="st-button st-primary"
                            onClick={() => setSelectedRegistrationId(item.registration_id)}>
                            {item.ticket_status === "USED" ? "Xem vé đã sử dụng" : "Xem vé / mã QR"}
                        </button>
                    )}
                    {item.registration_status === "CONFIRMED" && !item.ticket_id && (
                        <span className="st-no-ticket">Chưa được cấp vé</span>
                    )}
                </div>
            </article>
        ))}</div>;

    return <div className="st-page">
        <div className="st-heading">
            <div><span className="st-eyebrow">STUDENT TICKET CENTER</span><h2>{title}</h2>
                <p>Quản lý vé sự kiện, mã QR và theo dõi kết quả điểm danh của bạn.</p></div>
            <button className="st-button st-outline" onClick={loadTickets} disabled={loading}>↻ Làm mới</button>
        </div>

        {error && <div className="st-alert">{error}<button onClick={loadTickets}>Thử lại</button></div>}

        {!loading && !error && <div className="st-summary">
            <div><span>Tổng đăng ký</span><strong>{tickets.length}</strong></div>
            <div><span>Vé có hiệu lực</span><strong>{tickets.filter(item => item.ticket_status === "ACTIVE").length}</strong></div>
            <div><span>Đã điểm danh</span><strong>{tickets.filter(item => item.attendance_id).length}</strong></div>
            <div><span>Chưa điểm danh</span><strong>{tickets.filter(item => item.ticket_id && item.ticket_status === "ACTIVE" && !item.attendance_id).length}</strong></div>
        </div>}

        <div className="st-toolbar">
            <input value={keyword} onChange={event => setKeyword(event.target.value)}
                placeholder="Tìm theo tên sự kiện, mã vé, địa điểm..." aria-label="Tìm kiếm vé và sự kiện" />
            <span>{filtered.length} kết quả</span>
        </div>

        {loading ? <div className="st-loading">Đang tải dữ liệu vé điện tử...</div> : <>
            {view === "registered" && renderRows(filtered, "Bạn chưa đăng ký sự kiện nào.")}
            {view === "tickets" && renderRows(activeTickets, "Bạn chưa có vé điện tử đang có hiệu lực.")}
            {view === "history" && renderRows(history, "Bạn chưa có lịch sử tham gia sự kiện.")}
        </>}

        {selected && <section className="st-detail-panel" aria-label="Chi tiết vé điện tử">
            <div className="st-detail-heading">
                <div>
                    <span className="st-eyebrow">IT EVENTHUB – EPU</span>
                    <h3>Chi tiết vé điện tử</h3>
                </div>
                <button type="button" className="st-button st-outline"
                    onClick={() => setSelectedRegistrationId(null)}>← Quay lại danh sách</button>
            </div>
            <div className="st-ticket-body">
                <div className="st-ticket-brand">🎓</div>
                <h2>{selected.event_name}</h2>
                <p className="st-ticket-student">{student?.full_name || "Sinh viên"} · {student?.student_code || ""}</p>
                <div className="st-ticket-details">
                    <div><span>Thời gian</span><strong>{dateTime(selected.start_time)}</strong></div>
                    <div><span>Địa điểm</span><strong>{selected.location || "Chưa cập nhật"}</strong></div>
                    <div><span>Mã vé</span><strong>{selected.ticket_code || "—"}</strong></div>
                </div>
                {selected.attendance_id
                    ? <div className="st-attended-note">✓ Bạn đã được điểm danh lúc {dateTime(selected.checked_in_at)}.</div>
                    : selected.ticket_status === "ACTIVE" && selected.registration_status === "CONFIRMED"
                        ? <>
                            <div className="st-qr-frame">{qrImages[selected.ticket_id]
                                ? <img src={qrImages[selected.ticket_id]} alt={`Mã QR vé ${selected.ticket_code}`} />
                                : <span>Đang tạo mã QR...</span>}</div>
                            <p className="st-qr-hint">Đưa mã QR này cho Ban tổ chức quét khi check-in sự kiện.</p>
                            <button className="st-button st-primary st-download" onClick={() => downloadQr(selected)}
                                disabled={!qrImages[selected.ticket_id]}>Tải mã QR</button>
                        </>
                        : <div className="st-attended-note muted">
                            {selected.ticket_status === "USED"
                                ? "Vé đã được sử dụng để điểm danh. Mã QR không còn dùng để check-in lần nữa."
                                : "Vé hiện không đủ điều kiện sử dụng mã QR."}
                        </div>}
            </div>
        </section>}
    </div>;
}
