import { useCallback, useEffect, useMemo, useState } from "react";
import api from "../../services/api";
import "./OrganizerEvents.css";

const EMPTY_FORM = {
    event_name: "", category_id: "", description: "", banner_url: "", location: "",
    start_time: "", end_time: "", registration_start: "", registration_end: "", capacity: 50
};
const STATUS = {
    DRAFT: "Bản nháp", PENDING: "Chờ Admin duyệt", APPROVED: "Đã duyệt",
    REJECTED: "Bị từ chối", CANCELLED: "Đã hủy", COMPLETED: "Đã kết thúc"
};
const STATUS_OPTIONS = ["ALL", ...Object.keys(STATUS)];

function toInputDate(value) {
    if (!value) return "";
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "";
    const local = new Date(d.getTime() - d.getTimezoneOffset() * 60000);
    return local.toISOString().slice(0, 16);
}
function formatDate(value) {
    return value ? new Date(value).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" }) : "Chưa cập nhật";
}
function getError(error, fallback) { return error.response?.data?.message || fallback; }

export default function OrganizerEvents() {
    const [events, setEvents] = useState([]);
    const [categories, setCategories] = useState([]);
    const [search, setSearch] = useState("");
    const [status, setStatus] = useState("ALL");
    const [loading, setLoading] = useState(true);
    const [pageError, setPageError] = useState("");
    const [modal, setModal] = useState(null);
    const [form, setForm] = useState(EMPTY_FORM);
    const [saving, setSaving] = useState(false);
    const [uploadingBanner, setUploadingBanner] = useState(false);
    const [formError, setFormError] = useState("");
    const [detail, setDetail] = useState(null);
    const [notice, setNotice] = useState("");

    const fetchEvents = useCallback(async () => {
        try {
            setLoading(true); setPageError("");
            const response = await api.get("/organizer/events", { params: { search, status } });
            setEvents(response.data.data || []);
        } catch (error) { setPageError(getError(error, "Không thể tải danh sách sự kiện.")); }
        finally { setLoading(false); }
    }, [search, status]);

    const fetchCategories = useCallback(async () => {
        try {
            const response = await api.get("/organizer/events/categories");
            setCategories(response.data.data || []);
        } catch (error) { setPageError(getError(error, "Không thể tải danh mục sự kiện.")); }
    }, []);

    useEffect(() => { fetchEvents(); }, [fetchEvents]);
    useEffect(() => { fetchCategories(); }, [fetchCategories]);

    const counts = useMemo(() => ({
        total: events.length,
        draft: events.filter(e => e.status === "DRAFT").length,
        pending: events.filter(e => e.status === "PENDING").length,
        approved: events.filter(e => e.status === "APPROVED").length
    }), [events]);

    const openCreate = () => { setForm({ ...EMPTY_FORM }); setFormError(""); setModal("create"); };
    const openEdit = (event) => {
        setForm({
            event_name: event.event_name || "", category_id: String(event.category_id || ""),
            description: event.description || "", banner_url: event.banner_url || "", location: event.location || "",
            start_time: toInputDate(event.start_time), end_time: toInputDate(event.end_time),
            registration_start: toInputDate(event.registration_start), registration_end: toInputDate(event.registration_end),
            capacity: event.capacity || 50
        });
        setFormError(""); setModal({ type: "edit", event });
    };

    const handleBannerChange = async (event) => {
        const file = event.target.files?.[0];
        // Cho phép chọn lại cùng một ảnh ở lần tiếp theo.
        event.target.value = "";

        if (!file) return;

        const allowedTypes = ["image/jpeg", "image/png", "image/webp"];
        if (!allowedTypes.includes(file.type)) {
            setFormError("Vui lòng chọn ảnh JPG, PNG hoặc WEBP.");
            return;
        }

        const maxSize = 5 * 1024 * 1024;
        if (file.size > maxSize) {
            setFormError("Ảnh không được vượt quá 5 MB.");
            return;
        }

        setUploadingBanner(true);
        setFormError("");

        try {
            // Xin chữ ký upload từ Backend (API tự đính kèm JWT qua Axios).
            const signatureResponse = await api.post("/cloudinary/signature");
            const signatureData = signatureResponse.data.data;

            const uploadData = new FormData();
            uploadData.append("file", file);
            uploadData.append("api_key", signatureData.apiKey);
            uploadData.append("timestamp", String(signatureData.timestamp));
            uploadData.append("folder", signatureData.folder);
            uploadData.append("allowed_formats", signatureData.allowedFormats);
            uploadData.append("transformation", signatureData.transformation);
            uploadData.append("signature", signatureData.signature);

            const uploadResponse = await fetch(
                `https://api.cloudinary.com/v1_1/${signatureData.cloudName}/image/upload`,
                { method: "POST", body: uploadData }
            );

            const uploadResult = await uploadResponse.json();

            if (!uploadResponse.ok || !uploadResult.secure_url) {
                throw new Error(uploadResult.error?.message || "Cloudinary không thể tải ảnh lên.");
            }

            setForm(current => ({ ...current, banner_url: uploadResult.secure_url }));
            setNotice("Tải banner lên Cloudinary thành công.");
        } catch (error) {
            setFormError(
                error.response?.data?.message ||
                error.message ||
                "Không thể tải banner lên. Vui lòng thử lại."
            );
        } finally {
            setUploadingBanner(false);
        }
    };

    const handleSave = async (event) => {
        event.preventDefault(); setSaving(true); setFormError("");
        try {
            const payload = { ...form, category_id: Number(form.category_id), capacity: Number(form.capacity) };
            if (modal === "create") await api.post("/organizer/events", payload);
            else await api.put(`/organizer/events/${modal.event.event_id}`, payload);
            setModal(null); setNotice(modal === "create" ? "Tạo sự kiện thành công." : "Cập nhật sự kiện thành công.");
            await fetchEvents();
        } catch (error) { setFormError(getError(error, "Không thể lưu sự kiện.")); }
        finally { setSaving(false); }
    };

    const showDetail = async (event) => {
        try {
            const response = await api.get(`/organizer/events/${event.event_id}`);
            setDetail(response.data.data);
        } catch (error) { setNotice(getError(error, "Không thể tải chi tiết sự kiện.")); }
    };

    const submitApproval = async (event) => {
        if (!window.confirm(`Gửi sự kiện “${event.event_name}” cho Admin phê duyệt?`)) return;
        try {
            const response = await api.patch(`/organizer/events/${event.event_id}/submit`);
            setNotice(response.data.message || "Đã gửi duyệt sự kiện."); await fetchEvents();
        } catch (error) { setNotice(getError(error, "Không thể gửi duyệt sự kiện.")); }
    };

    const toggleRegistration = async (event) => {
        const open = !Boolean(Number(event.registration_open));
        const action = open ? "mở" : "đóng";
        if (!window.confirm(`Bạn có chắc muốn ${action} đăng ký sự kiện “${event.event_name}”?`)) return;
        setNotice("");
        try {
            const response = await api.patch(`/organizer/events/${event.event_id}/registration`, { open });
            // Backend trả về thông báo thành công hoặc lý do cụ thể nếu không thể mở/đóng.
            setNotice(response.data.message || `Đã ${action} đăng ký.`);
            await fetchEvents();
        } catch (error) {
            // Chỉ hiển thị lý do sau khi người dùng thực sự thao tác.
            setNotice(getError(error, "Không thể thay đổi trạng thái đăng ký."));
            await fetchEvents();
        }
    };

    return <div className="oe-page">
        <div className="oe-heading">
            <div><span className="oe-eyebrow">ORGANIZER WORKSPACE</span><h2>Quản lý sự kiện</h2><p>Tạo, cập nhật và theo dõi các sự kiện được phân công phụ trách.</p></div>
            <button className="oe-primary" onClick={openCreate}>＋ Tạo sự kiện</button>
        </div>

        {notice && <div className="oe-notice"><span>{notice}</span><button onClick={() => setNotice("")}>×</button></div>}
        <div className="oe-stats">
            <div><span>Tổng sự kiện</span><strong>{counts.total}</strong></div>
            <div><span>Bản nháp</span><strong>{counts.draft}</strong></div>
            <div><span>Chờ duyệt</span><strong>{counts.pending}</strong></div>
            <div><span>Đã duyệt</span><strong>{counts.approved}</strong></div>
        </div>

        <section className="oe-panel">
            <div className="oe-filters">
                <label>Tìm kiếm sự kiện<input value={search} onChange={e => setSearch(e.target.value)} placeholder="Tên sự kiện, địa điểm..." /></label>
                <label>Trạng thái<select value={status} onChange={e => setStatus(e.target.value)}>{STATUS_OPTIONS.map(s => <option key={s} value={s}>{s === "ALL" ? "Tất cả trạng thái" : STATUS[s]}</option>)}</select></label>
                <button className="oe-secondary" onClick={() => { setSearch(""); setStatus("ALL"); }}>Đặt lại</button>
            </div>
            {loading ? <div className="oe-empty">Đang tải danh sách sự kiện...</div> : pageError ? <div className="oe-error">{pageError}<button onClick={fetchEvents}>Thử lại</button></div> : events.length === 0 ? <div className="oe-empty">Không tìm thấy sự kiện phù hợp.</div> : <div className="oe-table-wrap">
                <table className="oe-table"><thead><tr><th>Sự kiện</th><th>Thời gian tổ chức</th><th>Địa điểm</th><th>Đăng ký</th><th>Trạng thái</th><th>Thao tác</th></tr></thead>
                    <tbody>{events.map(event => <tr key={event.event_id}>
                        <td><strong>{event.event_name}</strong><small>{event.category_name || "Chưa phân loại"}</small></td>
                        <td>{formatDate(event.start_time)}</td><td>{event.location || "Chưa cập nhật"}</td>
                        <td>{event.registration_count || 0}/{event.capacity}</td>
                        <td>
                            <span className={`oe-badge ${String(event.status).toLowerCase()}`}>{STATUS[event.status] || event.status}</span>
                            <small>{Number(event.registration_open) ? "Đang mở đăng ký" : "Đang đóng đăng ký"}</small>
                        </td>
                        <td><div className="oe-actions"><button onClick={() => showDetail(event)}>Chi tiết</button>
                            {(["DRAFT", "REJECTED", "APPROVED"].includes(event.status)) && <button onClick={() => openEdit(event)}>Sửa</button>}
                            {(["DRAFT", "REJECTED"].includes(event.status)) && <button onClick={() => submitApproval(event)}>Gửi duyệt</button>}
                            {event.status === "APPROVED" && !Number(event.is_locked) && <button onClick={() => toggleRegistration(event)}>{Number(event.registration_open) ? "Đóng ĐK" : "Mở ĐK"}</button>}
                            {Boolean(Number(event.is_locked)) && <small className="oe-locked">Admin đã khóa</small>}
                        </div></td>
                    </tr>)}</tbody>
                </table>
            </div>}
        </section>

        {modal && <div className="oe-overlay" onMouseDown={e => { if (e.target === e.currentTarget && !saving) setModal(null); }}>
            <form className="oe-modal oe-form-modal" onSubmit={handleSave}>
                <div className="oe-modal-head"><div><h3>{modal === "create" ? "Tạo sự kiện" : "Chỉnh sửa sự kiện"}</h3><p>Sau khi lưu, sự kiện sẽ ở trạng thái bản nháp (hoặc giữ trạng thái bị từ chối).</p></div><button type="button" onClick={() => setModal(null)}>×</button></div>
                {formError && <div className="oe-error-inline">{formError}</div>}
                <div className="oe-form-grid">
                    <label className="oe-full">Tên sự kiện *<input required maxLength="200" value={form.event_name} onChange={e => setForm({ ...form, event_name: e.target.value })} /></label>
                    <label>Danh mục *<select required value={form.category_id} onChange={e => setForm({ ...form, category_id: e.target.value })}><option value="">-- Chọn danh mục --</option>{categories.map(c => <option key={c.category_id} value={c.category_id}>{c.category_name}</option>)}</select></label>
                    <label>Số lượng tối đa *<input type="number" min="1" required value={form.capacity} onChange={e => setForm({ ...form, capacity: e.target.value })} /></label>
                    <label className="oe-full">Địa điểm *<input required maxLength="255" value={form.location} onChange={e => setForm({ ...form, location: e.target.value })} /></label>
                    <div className="oe-full oe-banner-upload">
                        <label htmlFor="oe-banner-file">Ảnh banner sự kiện</label>
                        <input
                            id="oe-banner-file"
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            onChange={handleBannerChange}
                            disabled={uploadingBanner || saving}
                        />
                        <small>Chọn ảnh JPG, PNG hoặc WEBP, dung lượng tối đa 5 MB. Ảnh sẽ được lưu trên Cloudinary.</small>
                        {uploadingBanner && <span className="oe-upload-status">Đang tải ảnh lên Cloudinary...</span>}
                        {form.banner_url && (
                            <div className="oe-banner-preview">
                                <img src={form.banner_url} alt="Xem trước banner sự kiện" />
                                <button
                                    type="button"
                                    className="oe-secondary"
                                    disabled={uploadingBanner || saving}
                                    onClick={() => setForm(current => ({ ...current, banner_url: "" }))}
                                >
                                    Xóa ảnh
                                </button>
                            </div>
                        )}
                    </div>
                    <label className="oe-full">Mô tả sự kiện<textarea rows="4" value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} /></label>
                    <label>Thời gian bắt đầu *<input type="datetime-local" required value={form.start_time} onChange={e => setForm({ ...form, start_time: e.target.value })} /></label>
                    <label>Thời gian kết thúc *<input type="datetime-local" required value={form.end_time} onChange={e => setForm({ ...form, end_time: e.target.value })} /></label>
                    <label>Bắt đầu đăng ký *<input type="datetime-local" required value={form.registration_start} onChange={e => setForm({ ...form, registration_start: e.target.value })} /></label>
                    <label>Kết thúc đăng ký *<input type="datetime-local" required value={form.registration_end} onChange={e => setForm({ ...form, registration_end: e.target.value })} /></label>
                </div>
                <div className="oe-form-note">* Thời gian kết thúc đăng ký phải trước hoặc bằng thời gian bắt đầu sự kiện.</div>
                <div className="oe-modal-actions"><button type="button" className="oe-secondary" disabled={saving} onClick={() => setModal(null)}>Hủy</button><button className="oe-primary" disabled={saving || uploadingBanner}>{uploadingBanner ? "Đang tải ảnh..." : saving ? "Đang lưu..." : "Lưu sự kiện"}</button></div>
            </form>
        </div>}

        {detail && <div className="oe-overlay" onMouseDown={e => { if (e.target === e.currentTarget) setDetail(null); }}><div className="oe-modal oe-detail-modal">
            <div className="oe-modal-head"><div><h3>Chi tiết sự kiện</h3><p>Thông tin sự kiện được phân công cho bạn.</p></div><button onClick={() => setDetail(null)}>×</button></div>
            {detail.banner_url && <img className="oe-banner" src={detail.banner_url} alt="Banner sự kiện" onError={e => { e.currentTarget.style.display = "none"; }} />}
            <h2>{detail.event_name}</h2><span className={`oe-badge ${String(detail.status).toLowerCase()}`}>{STATUS[detail.status] || detail.status}</span>
            <div className="oe-detail-grid"><div><small>Danh mục</small><strong>{detail.category_name || "—"}</strong></div><div><small>Địa điểm</small><strong>{detail.location || "—"}</strong></div><div><small>Bắt đầu</small><strong>{formatDate(detail.start_time)}</strong></div><div><small>Kết thúc</small><strong>{formatDate(detail.end_time)}</strong></div><div><small>Thời gian mở đăng ký</small><strong>{formatDate(detail.registration_start)}</strong></div><div><small>Thời gian đóng đăng ký</small><strong>{formatDate(detail.registration_end)}</strong></div><div><small>Số lượng</small><strong>{detail.registration_count || 0}/{detail.capacity}</strong></div><div><small>Trạng thái đăng ký</small><strong>{Number(detail.registration_open) ? "Đang mở" : "Đang đóng"}</strong></div></div>
            <div className="oe-detail-description"><small>Mô tả</small><p>{detail.description || "Chưa có mô tả."}</p></div>
            <div className="oe-modal-actions"><button className="oe-secondary" onClick={() => setDetail(null)}>Đóng</button></div>
        </div></div>}
    </div>;
}
