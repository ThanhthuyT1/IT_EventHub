import { useCallback, useEffect, useState } from "react";
import api from "../../services/api";
import "./OrganizerStudents.css";

const formatDate = (value) => value ? new Date(value).toLocaleString("vi-VN") : "—";
const registrationLabel = (value) => value === "CONFIRMED" ? "Đã xác nhận" : "Chờ xác nhận";

function OrganizerStudents() {
    const [events, setEvents] = useState([]);
    const [eventId, setEventId] = useState("");
    const [students, setStudents] = useState([]);
    const [summary, setSummary] = useState({ total: 0, checkedIn: 0, notCheckedIn: 0 });
    const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 0 });
    const [keyword, setKeyword] = useState("");
    const [registrationStatus, setRegistrationStatus] = useState("ALL");
    const [attendanceStatus, setAttendanceStatus] = useState("ALL");
    const [loadingEvents, setLoadingEvents] = useState(true);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");
    const [detail, setDetail] = useState(null);
    const [detailLoading, setDetailLoading] = useState(false);
    const [exporting, setExporting] = useState(false);

    useEffect(() => {
        let active = true;
        api.get("/organizer/students/events")
            .then(({ data }) => {
                if (!active) return;
                const list = data.data || [];
                setEvents(list);
                if (list.length) setEventId(String(list[0].event_id));
            })
            .catch((err) => active && setError(err.response?.data?.message || "Không thể tải sự kiện được phân công."))
            .finally(() => active && setLoadingEvents(false));
        return () => { active = false; };
    }, []);

    const fetchStudents = useCallback(async (page = 1) => {
        if (!eventId) { setStudents([]); setSummary({ total: 0, checkedIn: 0, notCheckedIn: 0 }); return; }
        try {
            setLoading(true); setError("");
            const { data } = await api.get("/organizer/students", { params: {
                eventId, keyword, registrationStatus, attendanceStatus, page, limit: pagination.limit
            }});
            setStudents(data.data || []);
            setSummary(data.summary || { total: 0, checkedIn: 0, notCheckedIn: 0 });
            setPagination(data.pagination || { page: 1, limit: 20, total: 0, totalPages: 0 });
        } catch (err) {
            setError(err.response?.data?.message || "Không thể tải danh sách sinh viên.");
        } finally { setLoading(false); }
    }, [eventId, keyword, registrationStatus, attendanceStatus, pagination.limit]);

    useEffect(() => { fetchStudents(1); }, [fetchStudents]);

    const openDetail = async (studentId) => {
        try {
            setDetailLoading(true); setDetail(null);
            const { data } = await api.get(`/organizer/students/${studentId}`, { params: { eventId } });
            setDetail(data.data);
        } catch (err) { window.alert(err.response?.data?.message || "Không thể tải chi tiết sinh viên."); }
        finally { setDetailLoading(false); }
    };

    const exportList = async () => {
        if (!eventId) return;
        try {
            setExporting(true);
            const response = await api.get("/organizer/students/export", {
                params: { eventId, registrationStatus }, responseType: "blob"
            });
            const blob = new Blob([response.data], { type: "text/csv;charset=utf-8;" });
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            const selected = events.find(e => String(e.event_id) === String(eventId));
            link.download = `Danh-sach-diem-danh-${(selected?.event_name || "su-kien").replace(/[^\p{L}\p{N}-]+/gu, "-")}.csv`;
            document.body.appendChild(link); link.click(); link.remove(); window.URL.revokeObjectURL(url);
        } catch (err) { window.alert(err.response?.data?.message || "Xuất danh sách thất bại."); }
        finally { setExporting(false); }
    };

    return <div className="organizer-students-page">
        <div className="os-page-intro"><div><span className="os-eyebrow">ORGANIZER WORKSPACE</span><h2>Quản lý sinh viên</h2><p>Theo dõi sinh viên đăng ký và xuất danh sách phục vụ điểm danh theo từng sự kiện.</p></div>
            <button className="os-export-btn" onClick={exportList} disabled={!eventId || exporting || summary.total === 0}>⇩ {exporting ? "Đang xuất..." : "Xuất danh sách điểm danh"}</button>
        </div>
        <div className="os-filter-card">
            <label className="os-field os-event-field"><span>Chọn sự kiện</span><select value={eventId} onChange={e => setEventId(e.target.value)} disabled={loadingEvents || !events.length}><option value="">{loadingEvents ? "Đang tải sự kiện..." : "Chọn sự kiện"}</option>{events.map(e => <option key={e.event_id} value={e.event_id}>{e.event_name}</option>)}</select></label>
            <label className="os-field os-search-field"><span>Tìm kiếm sinh viên</span><input value={keyword} onChange={e => setKeyword(e.target.value)} placeholder="Mã SV, họ tên, email, lớp..." /></label>
            <label className="os-field"><span>Trạng thái đăng ký</span><select value={registrationStatus} onChange={e => setRegistrationStatus(e.target.value)}><option value="ALL">Tất cả</option><option value="CONFIRMED">Đã xác nhận</option><option value="PENDING">Chờ xác nhận</option></select></label>
            <label className="os-field"><span>Trạng thái điểm danh</span><select value={attendanceStatus} onChange={e => setAttendanceStatus(e.target.value)}><option value="ALL">Tất cả</option><option value="CHECKED_IN">Đã điểm danh</option><option value="NOT_CHECKED_IN">Chưa điểm danh</option></select></label>
        </div>
        <div className="os-summary-grid">
            <div className="os-summary-card"><span>Tổng sinh viên đăng ký</span><strong>{summary.total}</strong></div>
            <div className="os-summary-card"><span>Đã điểm danh</span><strong className="os-green">{summary.checkedIn}</strong></div>
            <div className="os-summary-card"><span>Chưa điểm danh</span><strong className="os-orange">{summary.notCheckedIn}</strong></div>
        </div>
        {error && <div className="os-error">{error} <button onClick={() => fetchStudents(1)}>Thử lại</button></div>}
        <section className="os-table-card"><div className="os-table-heading"><div><h3>Danh sách sinh viên đã đăng ký</h3><p>{events.find(e => String(e.event_id) === String(eventId))?.event_name || "Chưa chọn sự kiện"}</p></div><span>{pagination.total} lượt đăng ký</span></div>
            {loadingEvents ? <div className="os-empty">Đang tải danh sách sự kiện...</div> : !events.length ? <div className="os-empty">Bạn chưa được phân công sự kiện nào.</div> : loading ? <div className="os-empty">Đang tải danh sách sinh viên...</div> : !students.length ? <div className="os-empty">Không tìm thấy sinh viên phù hợp.</div> : <div className="os-table-scroll"><table className="os-table"><thead><tr><th>STT</th><th>Mã sinh viên</th><th>Họ và tên</th><th>Lớp</th><th>Email</th><th>Đăng ký</th><th>Điểm danh</th><th>Thao tác</th></tr></thead><tbody>{students.map((s, index) => <tr key={s.registration_id}><td>{(pagination.page - 1) * pagination.limit + index + 1}</td><td className="os-code">{s.student_code}</td><td><strong>{s.full_name}</strong></td><td>{s.class_name || "—"}</td><td>{s.email || "—"}</td><td><span className={`os-pill ${s.registration_status === "CONFIRMED" ? "confirmed" : "pending"}`}>{registrationLabel(s.registration_status)}</span></td><td><span className={`os-pill ${s.attendance_id ? "checked" : "unchecked"}`}>{s.attendance_id ? "Đã điểm danh" : "Chưa điểm danh"}</span></td><td><button className="os-detail-btn" onClick={() => openDetail(s.student_id)}>Chi tiết</button></td></tr>)}</tbody></table></div>}
            {pagination.totalPages > 1 && <div className="os-pagination"><span>Trang {pagination.page}/{pagination.totalPages}</span><div><button disabled={pagination.page <= 1 || loading} onClick={() => fetchStudents(1)}>Đầu</button><button disabled={pagination.page <= 1 || loading} onClick={() => fetchStudents(pagination.page - 1)}>Trước</button><select value={pagination.limit} onChange={e => setPagination(p => ({ ...p, limit: Number(e.target.value) }))}><option value="10">10 / trang</option><option value="20">20 / trang</option><option value="50">50 / trang</option><option value="100">100 / trang</option></select><button disabled={pagination.page >= pagination.totalPages || loading} onClick={() => fetchStudents(pagination.page + 1)}>Sau</button><button disabled={pagination.page >= pagination.totalPages || loading} onClick={() => fetchStudents(pagination.totalPages)}>Cuối</button></div></div>}
        </section>
        {(detail || detailLoading) && <div className="os-modal-backdrop" onMouseDown={e => { if (e.target === e.currentTarget) setDetail(null); }}><div className="os-detail-modal"><div className="os-modal-head"><div><span>THÔNG TIN SINH VIÊN</span><h3>Chi tiết đăng ký</h3></div><button onClick={() => setDetail(null)}>×</button></div>{detailLoading ? <div className="os-empty">Đang tải...</div> : detail && <><div className="os-detail-name"><div>{detail.full_name?.charAt(0)?.toUpperCase() || "S"}</div><section><strong>{detail.full_name}</strong><span>{detail.student_code}</span></section></div><div className="os-detail-grid">{[["Lớp",detail.class_name],["Khóa",detail.course_year],["Ngành",detail.major],["Email",detail.email],["Số điện thoại",detail.phone],["Tên đăng nhập",detail.username],["Ngày đăng ký",formatDate(detail.registered_at)],["Trạng thái đăng ký",registrationLabel(detail.registration_status)],["Mã vé",detail.ticket_code],["Trạng thái vé",detail.ticket_status],["Trạng thái điểm danh",detail.checked_in_at ? "Đã điểm danh" : "Chưa điểm danh"],["Thời gian điểm danh",formatDate(detail.checked_in_at)],["Người điểm danh",detail.checked_in_by_name],["Hình thức điểm danh",detail.checkin_method]] .map(([label,value]) => <div key={label}><span>{label}</span><strong>{value || "—"}</strong></div>)}</div></>}</div></div>}
    </div>;
}
export default OrganizerStudents;
