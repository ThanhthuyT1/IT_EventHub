import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import api from "../../services/api";
import StudentProfile from "./StudentProfile";
import StudentEvents from "./StudentEvents";
import "./StudentDashboard.css";
import StudentNotifications from "./StudentNotifications";
import StudentTickets from "./StudentTickets";
const menuGroups = [
    { id: "notifications", label: "Quản lý thông báo", icon: "♢", children: [
        { id: "notifications-list", label: "Xem danh sách thông báo" }
    ]},
    { id: "events", label: "Quản lý sự kiện", icon: "▦", children: [
        { id: "events-list", label: "Xem danh sách sự kiện" },
        { id: "events-cancel", label: "Lịch sử đăng ký sự kiện" }
    ]},
    { id: "profile", label: "Quản lý thông tin cá nhân", icon: "♙", children: [
        { id: "profile-view", label: "Xem thông tin cá nhân" },
        { id: "profile-edit", label: "Sửa thông tin cá nhân" },
        { id: "profile-password", label: "Đổi mật khẩu" }
    ]},
    { id: "tickets", label: "Quản lý vé điện tử và mã QR", icon: "▣", children: [
        { id: "tickets-registered", label: "Xem sự kiện đã đăng ký" },
        { id: "tickets-qr", label: "Xem vé điện tử và mã QR" },
        { id: "tickets-history", label: "Xem lịch sử tham gia sự kiện" }
    ]}
];

function StudentDashboard() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const [active, setActive] = useState("overview");
    const [expanded, setExpanded] = useState("profile");
    const [dashboard, setDashboard] = useState({ statistics: {}, recentEvents: [] });
    const [profile, setProfile] = useState(null);
    const [loading, setLoading] = useState(true);
    const [pageError, setPageError] = useState("");
    const [passwordForm, setPasswordForm] = useState({ current_password: "", new_password: "", confirm_password: "" });
    const [passwordMessage, setPasswordMessage] = useState("");
    const [passwordError, setPasswordError] = useState("");
    const [savingPassword, setSavingPassword] = useState(false);
    const [mustChangePassword, setMustChangePassword] = useState(false);

    const loadDashboard = useCallback(async () => {
        try {
            setLoading(true);
            setPageError("");
            const response = await api.get("/student/dashboard");
            const data = response.data.data || {};
            setDashboard({ statistics: data.statistics || {}, recentEvents: data.recentEvents || [] });
            setProfile(data.student || null);
            setMustChangePassword(Number(data.student?.must_change_password) === 1);
        } catch (error) {
            setPageError(error.response?.data?.message || "Không thể tải dữ liệu sinh viên.");
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => { loadDashboard(); }, [loadDashboard]);

    const pageTitle = active === "overview"
        ? "Tổng quan"
        : menuGroups.flatMap(group => group.children).find(item => item.id === active)?.label
            || menuGroups.find(group => group.id === active)?.label || "Tổng quan";

    const selectMenu = (id, parent) => {
        setActive(id);
        if (parent) setExpanded(parent);
        setPasswordMessage(""); setPasswordError("");
    };

    const handlePasswordChange = async (event) => {
        event.preventDefault();
        try {
            setSavingPassword(true); setPasswordError(""); setPasswordMessage("");
            const response = await api.put("/student/change-password", passwordForm);
            setPasswordMessage(response.data.message || "Đổi mật khẩu thành công.");
            setPasswordForm({ current_password: "", new_password: "", confirm_password: "" });
            setMustChangePassword(false);
        } catch (error) {
            setPasswordError(error.response?.data?.message || "Không thể đổi mật khẩu.");
        } finally { setSavingPassword(false); }
    };

    const handleLogout = () => {
        if (window.confirm("Bạn có chắc chắn muốn đăng xuất?")) {
            logout();
            navigate("/login", { replace: true });
        }
    };

    const renderOverview = () => {
        const stats = dashboard.statistics || {};
        const cards = [
            { label: "Tổng sự kiện đã đăng ký", value: stats.registeredEvents || 0, icon: "▦", tone: "orange", target: "events-list" },
            { label: "Sự kiện đã tham gia", value: stats.attendedEvents || 0, icon: "✓", tone: "green", target: "tickets-history" },
            { label: "Sự kiện sắp diễn ra", value: stats.upcomingEvents || 0, icon: "◷", tone: "purple", target: "tickets-registered" },
            { label: "Vé điện tử của tôi", value: stats.activeTickets || 0, icon: "▤", tone: "blue", target: "tickets-qr" }
        ];
        return <>
            <div className="student-welcome">
                <div><span className="welcome-tag">✨ Không gian sinh viên EPU</span>
                    <h2>Xin chào, {profile?.full_name || user?.full_name || user?.username}!</h2>
                    <p>Chào mừng bạn đến với IT EventHub. Cùng khám phá và tham gia những sự kiện thú vị nhé!</p>
                </div><div className="welcome-illustration">🎓</div>
            </div>
            <div className="student-section-heading"><div><h3>Tổng quan hoạt động</h3><p>Theo dõi hoạt động sự kiện của bạn</p></div></div>
            {loading ? <div className="student-empty-state"><p>Đang tải dữ liệu...</p></div> : pageError ? <div className="student-alert error">{pageError}<button onClick={loadDashboard}>Thử lại</button></div> :
                <div className="student-stats-grid">{cards.map(card =>
                    <button type="button" className="student-stat-card student-stat-clickable" key={card.label} onClick={() => selectMenu(card.target, card.target.startsWith("tickets") ? "tickets" : "events")}>
                        <div className={`stat-icon ${card.tone}`}>{card.icon}</div><div><span>{card.label}</span><h3>{card.value}</h3></div>
                    </button>
                )}</div>}
            <div className="student-section-heading"><div><h3>Sự kiện gần đây</h3><p>Các sự kiện bạn đã đăng ký gần nhất</p></div></div>
            <div className="student-content-card">
                {dashboard.recentEvents.length === 0 ? <div className="student-empty-inline">Bạn chưa đăng ký sự kiện nào.</div> :
                    <div className="student-table-wrap"><table className="student-table"><thead><tr><th>Sự kiện</th><th>Thời gian</th><th>Địa điểm</th><th>Đăng ký</th><th>Điểm danh</th></tr></thead><tbody>
                        {dashboard.recentEvents.map(item => <tr key={item.event_id}><td>{item.event_name}</td><td>{item.start_time ? new Date(item.start_time).toLocaleString("vi-VN") : "--"}</td><td>{item.location || "--"}</td><td>{item.registration_status}</td><td>{item.checked_in_at ? "Đã điểm danh" : "Chưa điểm danh"}</td></tr>)}
                    </tbody></table></div>}
            </div>
        </>;
    };

    const renderContent = () => {
        if (active === "overview") return renderOverview();
        if (active.startsWith("profile-") || active === "profile") {
            return <StudentProfile
                active={active}
                profile={profile}
                onNavigate={selectMenu}
                onProfileUpdated={setProfile}
                onPasswordChanged={() => setMustChangePassword(false)}
            />;
        }
        if (active.startsWith("events-")) return <StudentEvents active={active} onNavigate={selectMenu} onDashboardRefresh={loadDashboard} />;
        if (active.startsWith("notifications")) return <StudentNotifications active={active} />;
        if (active.startsWith("tickets-")) return <StudentTickets active={active} />;
        const selected = menuGroups.flatMap(g => g.children).find(x => x.id === active);
        return <div className="student-empty-state"><span>{active.startsWith("notifications") ? "♢" : "🎫"}</span><h3>{selected?.label || "Chức năng đang được triển khai"}</h3><p>Nhóm chức năng này sẽ được kết nối trong giai đoạn tiếp theo.</p><span className="student-coming-soon">Đang triển khai</span></div>;
    };

    return <div className="student-dashboard">
        <aside className="student-sidebar">
            <div className="student-brand"><div className="student-brand-logo">E</div><div><h2>IT EventHub</h2><p>Electric Power University</p></div></div>
            <div className="sidebar-label">MENU SINH VIÊN</div>
            <nav className="student-nav">
                <button className={`student-nav-item ${active==="overview"?"active":""}`} onClick={() => selectMenu("overview")}><span className="nav-icon">⌂</span>Tổng quan</button>
                {menuGroups.map(group => <div className="student-nav-group" key={group.id}>
                    <button className={`student-nav-item ${active===group.id || active.startsWith(group.id+"-")?"active":""}`} onClick={() => {setExpanded(expanded===group.id?"":group.id);setActive(group.children[0].id);}}>
                        <span className="nav-icon">{group.icon}</span><span className="student-nav-label-text">{group.label}</span><span className="student-nav-chevron">{expanded===group.id?"−":"+"}</span>
                    </button>
                    {expanded===group.id && <div className="student-subnav">{group.children.map(child => <button key={child.id} className={`student-subnav-item ${active===child.id?"active":""}`} onClick={() => selectMenu(child.id,group.id)}>{child.label}</button>)}</div>}
                </div>)}
            </nav>
            <div className="sidebar-bottom"><div className="sidebar-user"><div className="sidebar-avatar">{(profile?.full_name||user?.full_name||"S").charAt(0).toUpperCase()}</div><div className="sidebar-user-info"><strong>{profile?.full_name||user?.full_name||user?.username}</strong><span>Sinh viên</span></div></div>
                <button className="student-logout" onClick={handleLogout}>↪ Đăng xuất</button>
            </div>
        </aside>
        <main className="student-main">
            <header className="student-topbar"><div><span className="topbar-subtitle">IT EVENTHUB – EPU</span><h1>{pageTitle}</h1></div>
                <div className="topbar-user"><div className="topbar-user-info"><strong>{profile?.full_name||user?.full_name||user?.username}</strong><span>{profile?.student_code || user?.username} · Sinh viên</span></div><div className="topbar-avatar">{(profile?.full_name||user?.full_name||"S").charAt(0).toUpperCase()}</div></div>
            </header>
            <section className="student-content">{renderContent()}</section>
            <footer className="student-footer">© 2026 IT EventHub – EPU. Khoa Công nghệ thông tin.</footer>
        </main>
        {mustChangePassword && <div className="student-modal-backdrop"><div className="student-password-modal"><h2>Đổi mật khẩu lần đầu</h2><p>Vì lý do bảo mật, bạn cần thay mật khẩu được cấp trước khi sử dụng hệ thống.</p>
            {passwordError && <div className="student-alert error">{passwordError}</div>}
            <form onSubmit={handlePasswordChange}>
                <label>Mật khẩu hiện tại<input type="password" autoComplete="current-password" value={passwordForm.current_password} onChange={e=>setPasswordForm({...passwordForm,current_password:e.target.value})} required /></label>
                <label>Mật khẩu mới<input type="password" minLength={8} autoComplete="new-password" value={passwordForm.new_password} onChange={e=>setPasswordForm({...passwordForm,new_password:e.target.value})} required /></label>
                <label>Xác nhận mật khẩu mới<input type="password" minLength={8} autoComplete="new-password" value={passwordForm.confirm_password} onChange={e=>setPasswordForm({...passwordForm,confirm_password:e.target.value})} required /></label>
                <button className="student-primary-button" disabled={savingPassword}>{savingPassword?"Đang cập nhật...":"Xác nhận đổi mật khẩu"}</button>
            </form></div></div>}
    </div>;
}

export default StudentDashboard;
