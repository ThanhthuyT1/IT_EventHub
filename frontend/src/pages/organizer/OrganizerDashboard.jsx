import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import api from "../../services/api";
import OrganizerNotifications from "./OrganizerNotifications";
import OrganizerStudents from "./OrganizerStudents";
import OrganizerEvents from "./OrganizerEvents";
import OrganizerTickets from "./OrganizerTickets";
import "./OrganizerDashboard.css";

const menuItems = [
    { id: "overview", icon: "⌂", label: "Tổng quan", path: "/organizer/dashboard" },
    { id: "notifications", icon: "♢", label: "Quản lý thông báo", path: "/organizer/notifications" },
    { id: "students", icon: "♙", label: "Quản lý sinh viên", path: "/organizer/students" },
    { id: "events", icon: "▦", label: "Quản lý sự kiện", path: "/organizer/events" },
    { id: "tickets", icon: "▣", label: "Quản lý vé điện tử và mã QR", path: "/organizer/tickets" }
];

function OrganizerDashboard() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const activeItem = menuItems.find(item => item.path === location.pathname) || menuItems[0];
    const [stats, setStats] = useState({ totalEvents: 0, upcomingEvents: 0, totalRegistrations: 0, unreadNotifications: 0 });
    const [recentEvents, setRecentEvents] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    const fetchDashboard = async () => {
        try {
            setLoading(true); setError("");
            const response = await api.get("/organizer/dashboard");
            setStats(response.data.data.statistics || {});
            setRecentEvents(response.data.data.recentEvents || []);
        } catch (err) {
            setError(err.response?.data?.message || "Không thể tải dữ liệu tổng quan.");
        } finally { setLoading(false); }
    };
    useEffect(() => {
        if (location.pathname === "/organizer" || location.pathname === "/organizer/") {
            navigate("/organizer/dashboard", { replace: true });
        }
    }, [location.pathname, navigate]);
    useEffect(() => { if (location.pathname === "/organizer/dashboard") fetchDashboard(); }, [location.pathname]);

    const handleLogout = () => {
        if (window.confirm("Bạn có chắc chắn muốn đăng xuất?")) {
            logout(); navigate("/login", { replace: true });
        }
    };
    const formatDate = value => value ? new Date(value).toLocaleString("vi-VN", { dateStyle: "short", timeStyle: "short" }) : "Chưa cập nhật";
    const statusLabel = status => ({ DRAFT: "Bản nháp", PENDING: "Chờ duyệt", APPROVED: "Đã duyệt", REJECTED: "Bị từ chối", CANCELLED: "Đã hủy", COMPLETED: "Đã kết thúc" }[status] || status || "Chưa xác định");

    const renderOverview = () => <>
        <section className="organizer-welcome">
            <div>
                <span className="organizer-welcome-tag">ORGANIZER PANEL</span>
                <h2>Xin chào, {user?.full_name || "Ban tổ chức"}!</h2>
                <p>Chào mừng bạn đến với IT EventHub – EPU. Theo dõi các sự kiện được phân công và hoạt động đăng ký của sinh viên tại đây.</p>
            </div>
            <div className="organizer-welcome-illustration">🎪</div>
        </section>
        <div className="organizer-section-heading"><h3>Tổng quan hoạt động</h3><p>Thống kê các sự kiện bạn được phân công phụ trách.</p></div>
        {loading ? <div className="organizer-message">Đang tải dữ liệu...</div> : error ? <div className="organizer-error">{error}<button onClick={fetchDashboard}>Thử lại</button></div> : <>
            <section className="organizer-stats-grid">
                <button type="button" className="organizer-stat-card organizer-stat-card-clickable"
                    onClick={() => navigate("/organizer/events")} aria-label="Mở quản lý sự kiện">
                    <div className="organizer-stat-icon orange">▦</div><div><span>Sự kiện được phân công</span><h3>{stats.totalEvents || 0}</h3></div>
                </button>
                <button type="button" className="organizer-stat-card organizer-stat-card-clickable"
                    onClick={() => navigate("/organizer/events")} aria-label="Mở danh sách sự kiện sắp diễn ra">
                    <div className="organizer-stat-icon green">◷</div><div><span>Sự kiện sắp diễn ra</span><h3>{stats.upcomingEvents || 0}</h3></div>
                </button>
                <button type="button" className="organizer-stat-card organizer-stat-card-clickable"
                    onClick={() => navigate("/organizer/students")} aria-label="Mở quản lý sinh viên và lượt đăng ký">
                    <div className="organizer-stat-icon purple">♙</div><div><span>Lượt đăng ký</span><h3>{stats.totalRegistrations || 0}</h3></div>
                </button>
                <button type="button" className="organizer-stat-card organizer-stat-card-clickable"
                    onClick={() => navigate("/organizer/notifications")} aria-label="Mở quản lý thông báo">
                    <div className="organizer-stat-icon blue">♢</div><div><span>Thông báo chưa đọc</span><h3>{stats.unreadNotifications || 0}</h3></div>
                </button>
            </section>
            <div className="organizer-section-heading"><h3>Sự kiện gần đây</h3><p>Các sự kiện bạn được phân công phụ trách.</p></div>
            <section className="organizer-content-card"><div className="organizer-card-header"><div><h3>Danh sách sự kiện</h3><p>Thông tin các sự kiện mới nhất.</p></div><span className="organizer-count">{recentEvents.length} sự kiện</span></div>
                {recentEvents.length === 0 ? <div className="organizer-empty">Bạn chưa được phân công sự kiện nào.</div> : <div className="organizer-table-wrapper"><table className="organizer-table"><thead><tr><th>Tên sự kiện</th><th>Thời gian</th><th>Địa điểm</th><th>Trạng thái</th></tr></thead><tbody>{recentEvents.map(event => <tr key={event.event_id}><td className="organizer-event-name">{event.event_name}</td><td>{formatDate(event.start_time)}</td><td>{event.location || "Chưa cập nhật"}</td><td><span className={`organizer-status ${(event.status || "").toLowerCase()}`}>{statusLabel(event.status)}</span></td></tr>)}</tbody></table></div>}
            </section>
        </>}
    </>;

    const renderComingSoon = item => <div className="organizer-empty-state"><span>{item.icon}</span><h3>{item.label}</h3><p>Chức năng này sẽ được triển khai ở giai đoạn tiếp theo.</p><span className="organizer-coming-soon">Đang phát triển</span></div>;
    const renderContent = () => {
        if (activeItem.id === "overview") return renderOverview();
        if (activeItem.id === "notifications") return <OrganizerNotifications />;
        if (activeItem.id === "students") return <OrganizerStudents />;
        if (activeItem.id === "events") return <OrganizerEvents />;
        if (activeItem.id === "tickets") return <OrganizerTickets />;
        return renderComingSoon(activeItem);
    };

    return <div className="organizer-dashboard">
        <aside className="organizer-sidebar">
            <div className="organizer-brand"><div className="organizer-brand-logo">E</div><div><h2>IT EventHub</h2><p>ORGANIZER PANEL</p></div></div>
            <div className="organizer-nav-label">QUẢN LÝ HOẠT ĐỘNG</div>
            <nav className="organizer-nav">{menuItems.map(item => <button key={item.id} type="button" className={`organizer-nav-item ${activeItem.id === item.id ? "active" : ""}`} onClick={() => navigate(item.path)}><span className="organizer-nav-icon">{item.icon}</span>{item.label}{item.soon && <small className="organizer-menu-soon">Sắp có</small>}</button>)}</nav>
            <div className="organizer-sidebar-user"><div className="organizer-user-avatar">{user?.full_name?.charAt(0)?.toUpperCase() || "O"}</div><div className="organizer-user-info"><strong>{user?.full_name || "Ban tổ chức"}</strong><span>Ban tổ chức</span></div></div>
            <button className="organizer-logout" onClick={handleLogout}>↪ Đăng xuất</button>
        </aside>
        <main className="organizer-main"><header className="organizer-topbar"><div><span>IT EVENTHUB – EPU</span><h1>{activeItem.label}</h1></div><div className="organizer-topbar-user"><strong>{user?.full_name || "Ban tổ chức"}</strong><span>ORGANIZER</span></div></header><section className="organizer-content">{renderContent()}</section><footer className="organizer-footer">© 2026 IT EventHub – EPU. Khoa Công nghệ thông tin.</footer></main>
    </div>;
}
export default OrganizerDashboard;
