import { useCallback, useEffect, useState } from "react";
import api from "../../services/api";
import "./StudentEvents.css";

const EMPTY_FILTERS = { keyword: "", category_id: "", date_from: "", date_to: "" };
const formatDate = value => value ? new Date(value).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" }) : "--";

function StudentEvents({ active, onNavigate, onDashboardRefresh }) {
    const [events, setEvents] = useState([]);
    const [categories, setCategories] = useState([]);
    const [filters, setFilters] = useState(EMPTY_FILTERS);
    const [loading, setLoading] = useState(false);
    const [registrationsLoading, setRegistrationsLoading] = useState(false);
    const [actionLoading, setActionLoading] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [selectedEvent, setSelectedEvent] = useState(null);
    const [myRegistrations, setMyRegistrations] = useState([]);
    // Chi tiết và đăng ký là các màn hình con mở từ danh sách, không tạo mục menu riêng.
    const [eventView, setEventView] = useState("list");

    const loadEvents = useCallback(async (currentFilters = EMPTY_FILTERS) => {
        try {
            setLoading(true);
            setError("");
            const params = Object.fromEntries(Object.entries(currentFilters).filter(([, value]) => value !== ""));
            const response = await api.get("/student/events", { params });
            setEvents(response.data.data || []);
            setCategories(response.data.categories || []);
        } catch (err) {
            setError(err.response?.data?.message || "Không thể tải danh sách sự kiện.");
        } finally {
            setLoading(false);
        }
    }, []);

    const loadMyRegistrations = useCallback(async () => {
        try {
            setRegistrationsLoading(true);
            setError("");
            const response = await api.get("/student/events/my-registrations");
            setMyRegistrations(response.data.data || []);
        } catch (err) {
            setError(err.response?.data?.message || "Không thể tải danh sách đăng ký.");
        } finally {
            setRegistrationsLoading(false);
        }
    }, []);

    const openEventDetail = async eventId => {
        try {
            setActionLoading(true);
            setError("");
            setMessage("");
            const response = await api.get(`/student/events/${eventId}`);
            setSelectedEvent(response.data.data);
            setEventView("detail");
        } catch (err) {
            setError(err.response?.data?.message || "Không thể tải chi tiết sự kiện.");
        } finally {
            setActionLoading(false);
        }
    };

    const openRegistration = async eventId => {
        try {
            setActionLoading(true);
            setError("");
            setMessage("");
            const response = await api.get(`/student/events/${eventId}`);
            setSelectedEvent(response.data.data);
            setEventView("register");
        } catch (err) {
            setError(err.response?.data?.message || "Không thể tải thông tin đăng ký sự kiện.");
        } finally {
            setActionLoading(false);
        }
    };

    const registerEvent = async eventId => {
        if (!window.confirm("Bạn xác nhận đăng ký tham gia sự kiện này?")) return;
        try {
            setActionLoading(true);
            setError("");
            setMessage("");
            const response = await api.post(`/student/events/${eventId}/register`);
            setMessage(response.data.message || "Đăng ký sự kiện thành công.");
            setEventView("detail");
            await loadEvents(filters);
            if (selectedEvent?.event_id === eventId) {
                const detail = await api.get(`/student/events/${eventId}`);
                setSelectedEvent(detail.data.data);
            }
            onDashboardRefresh?.();
        } catch (err) {
            setError(err.response?.data?.message || "Không thể đăng ký sự kiện.");
        } finally {
            setActionLoading(false);
        }
    };

    const cancelRegistration = async eventId => {
        if (!window.confirm("Bạn chắc chắn muốn hủy đăng ký sự kiện này?")) return;
        try {
            setActionLoading(true);
            setError("");
            setMessage("");
            const response = await api.delete(`/student/events/${eventId}/register`);
            setMessage(response.data.message || "Đã hủy đăng ký sự kiện.");
            await loadMyRegistrations();
            await loadEvents(filters);
            if (selectedEvent?.event_id === eventId) {
                const detail = await api.get(`/student/events/${eventId}`);
                setSelectedEvent(detail.data.data);
            }
            onDashboardRefresh?.();
        } catch (err) {
            setError(err.response?.data?.message || "Không thể hủy đăng ký.");
        } finally {
            setActionLoading(false);
        }
    };

    useEffect(() => {
        setError("");
        setMessage("");
        if (active === "events-list") {
            setEventView("list");
            loadEvents(filters);
        }
        if (active === "events-cancel") {
            setEventView("list");
            loadMyRegistrations();
        }
    }, [active]); // intentionally load when the selected menu changes

    const submitSearch = event => {
        event.preventDefault();
        loadEvents(filters);
    };

    if (active === "events-list" && eventView === "detail") {
        if (!selectedEvent) return <div className="student-empty-state"><p>Vui lòng chọn một sự kiện để xem chi tiết.</p><button className="student-secondary-button" onClick={() => setEventView("list")}>Quay lại danh sách</button></div>;
        const e = selectedEvent;
        return <div className="student-event-module">
            {error && <div className="student-alert error">{error}</div>}
            {message && <div className="student-alert success">{message}</div>}
            <div className="student-event-detail-card">
                {e.banner_url && <img className="student-event-banner" src={e.banner_url} alt={e.event_name} />}
                <div className="student-event-detail-head"><span className="student-event-category">{e.category_name || "Sự kiện"}</span><span className={`student-event-status ${e.registration_available ? "open" : "closed"}`}>{e.registration_available ? "Đang mở đăng ký" : "Chưa mở / Đã đóng đăng ký"}</span></div>
                <h2>{e.event_name}</h2><p className="student-event-description">{e.description || "Chưa có mô tả."}</p>
                <div className="student-event-info-grid">
                    <div><span>Thời gian</span><strong>{formatDate(e.start_time)} – {formatDate(e.end_time)}</strong></div>
                    <div><span>Địa điểm</span><strong>{e.location || "Chưa cập nhật"}</strong></div>
                    <div><span>Đơn vị tổ chức</span><strong>{e.organization_name || "--"}</strong></div>
                    <div><span>Thời gian đăng ký</span><strong>{formatDate(e.registration_start)} – {formatDate(e.registration_end)}</strong></div>
                    <div><span>Sức chứa</span><strong>{e.registered_count || 0}/{e.capacity}</strong></div>
                    <div><span>Trạng thái đăng ký của bạn</span><strong>{e.my_registration_status_label || "Chưa đăng ký"}</strong></div>
                </div>
                <div className="student-event-actions">
                    <button className="student-secondary-button" onClick={() => setEventView("list")}>← Quay lại danh sách</button>
                    {e.can_register && <button className="student-primary-button" disabled={actionLoading} onClick={() => setEventView("register")}>Đăng ký tham gia</button>}
                    {e.can_cancel && <button className="student-danger-button" disabled={actionLoading} onClick={() => cancelRegistration(e.event_id)}>Hủy đăng ký</button>}
                    {!e.can_cancel && e.cancel_note && <span className="student-event-muted">{e.cancel_note}</span>}
                </div>
            </div>
        </div>;
    }

    if (active === "events-list" && eventView === "register" && selectedEvent) {
        const e = selectedEvent;
        return <div className="student-event-module">
            {error && <div className="student-alert error">{error}</div>}
            <div className="student-event-detail-card student-event-registration-card">
                <span className="student-event-category">XÁC NHẬN ĐĂNG KÝ</span>
                <h2>Đăng ký tham gia sự kiện</h2>
                <p className="student-event-description">Vui lòng kiểm tra thông tin trước khi xác nhận đăng ký.</p>
                <div className="student-event-info-grid">
                    <div><span>Tên sự kiện</span><strong>{e.event_name}</strong></div>
                    <div><span>Thời gian</span><strong>{formatDate(e.start_time)} – {formatDate(e.end_time)}</strong></div>
                    <div><span>Địa điểm</span><strong>{e.location || "Chưa cập nhật"}</strong></div>
                    <div><span>Sức chứa</span><strong>{e.registered_count || 0}/{e.capacity}</strong></div>
                </div>
                <div className="student-alert warning">Sau khi đăng ký, trạng thái sẽ là “Chờ xác nhận”. Khi Ban tổ chức đóng đăng ký, các đăng ký hợp lệ sẽ được chốt thành “Đã xác nhận tham gia”. Bạn chỉ có thể hủy khi Ban tổ chức vẫn đang mở đăng ký.</div>
                <div className="student-event-actions">
                    <button className="student-secondary-button" disabled={actionLoading} onClick={() => setEventView("detail")}>← Quay lại chi tiết</button>
                    <button className="student-primary-button" disabled={actionLoading || !e.can_register} onClick={() => registerEvent(e.event_id)}>{actionLoading ? "Đang xử lý..." : "Xác nhận đăng ký"}</button>
                </div>
            </div>
        </div>;
    }

    if (active === "events-cancel") return <div className="student-event-module"><div className="student-content-card">
        <div className="student-event-list-heading"><div><h3>Sự kiện đã đăng ký</h3><p>Theo dõi trạng thái đăng ký. Bạn chỉ có thể hủy khi Ban tổ chức chưa đóng đăng ký.</p></div><button className="student-secondary-button" onClick={loadMyRegistrations}>↻ Làm mới</button></div>
        {error && <div className="student-alert error">{error}</div>}{message && <div className="student-alert success">{message}</div>}
        {registrationsLoading ? <div className="student-empty-inline">Đang tải...</div> : myRegistrations.length === 0 ? <div className="student-empty-inline">Bạn chưa có đăng ký nào cần xử lý.</div> : <div className="student-table-wrap"><table className="student-table"><thead><tr><th>Sự kiện</th><th>Thời gian</th><th>Địa điểm</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>{myRegistrations.map(item => <tr key={item.registration_id}><td>{item.event_name}</td><td>{formatDate(item.start_time)}</td><td>{item.location || "--"}</td><td><span className={`student-registration-badge ${item.status.toLowerCase()}`}>{item.status_label}</span></td><td>{item.can_cancel ? <button className="student-danger-button" disabled={actionLoading} onClick={() => cancelRegistration(item.event_id)}>Hủy đăng ký</button> : <span className="student-event-muted">{item.cancel_note || "Không thể hủy"}</span>}</td></tr>)}</tbody></table></div>}
    </div></div>;

    return <div className="student-event-module"><div className="student-content-card">
        <div className="student-event-list-heading"><div><h3>Danh sách sự kiện</h3><p>Các sự kiện đã được duyệt và được phép hiển thị cho sinh viên.</p></div><button className="student-secondary-button" onClick={() => loadEvents(filters)}>↻ Làm mới</button></div>
        <form className="student-event-filters" onSubmit={submitSearch}>
            <input placeholder="Tìm theo tên sự kiện..." value={filters.keyword} onChange={e => setFilters({ ...filters, keyword: e.target.value })} />
            <select value={filters.category_id} onChange={e => setFilters({ ...filters, category_id: e.target.value })}><option value="">Tất cả danh mục</option>{categories.map(c => <option key={c.category_id} value={c.category_id}>{c.category_name}</option>)}</select>
            <label>Từ ngày<input type="date" value={filters.date_from} onChange={e => setFilters({ ...filters, date_from: e.target.value })} /></label>
            <label>Đến ngày<input type="date" value={filters.date_to} onChange={e => setFilters({ ...filters, date_to: e.target.value })} /></label>
            <button className="student-primary-button">Tìm kiếm</button>
            <button type="button" className="student-secondary-button" onClick={() => { setFilters(EMPTY_FILTERS); loadEvents(EMPTY_FILTERS); }}>Xóa lọc</button>
        </form>
        {error && <div className="student-alert error">{error}</div>}{message && <div className="student-alert success">{message}</div>}
        {loading ? <div className="student-empty-inline">Đang tải danh sách sự kiện...</div> : events.length === 0 ? <div className="student-empty-inline">Không tìm thấy sự kiện phù hợp.</div> : <div className="student-event-grid">{events.map(e => <article className="student-event-card" key={e.event_id}>
            {e.banner_url ? <img src={e.banner_url} alt={e.event_name} /> : <div className="student-event-placeholder">📅</div>}
            <div className="student-event-card-body"><span className="student-event-category">{e.category_name}</span><h3>{e.event_name}</h3><p>◷ {formatDate(e.start_time)}</p><p>⌖ {e.location || "Chưa cập nhật địa điểm"}</p><p>♧ Còn {Math.max(0, Number(e.capacity) - Number(e.registered_count))} chỗ / {e.capacity}</p>
                <div className="student-event-card-actions"><button className="student-secondary-button" disabled={actionLoading} onClick={() => openEventDetail(e.event_id)}>Chi tiết</button>{e.can_register ? <button className="student-primary-button" disabled={actionLoading} onClick={() => openRegistration(e.event_id)}>Đăng ký</button> : <span className="student-event-muted">{e.my_registration_status_label || e.registration_note || "Đã đóng đăng ký"}</span>}</div>
            </div>
        </article>)}</div>}
    </div></div>;
}

export default StudentEvents;
