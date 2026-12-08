
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../contexts/AuthContext";
import "./StudentDashboard.css";

const menuItems = [
    { id: "overview", icon: "⌂", label: "Tổng quan" },
    { id: "events", icon: "▦", label: "Khám phá sự kiện" },
    { id: "my-events", icon: "▣", label: "Sự kiện của tôi" },
    { id: "tickets", icon: "▤", label: "Vé điện tử" },
    { id: "history", icon: "◷", label: "Lịch sử tham gia" },
    { id: "profile", icon: "♙", label: "Thông tin cá nhân" }
];

function StudentDashboard() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();

    const [activeMenu, setActiveMenu] = useState("overview");

    const handleLogout = () => {
        const confirmed = window.confirm("Bạn có chắc chắn muốn đăng xuất?");

        if (confirmed) {
            logout();
            navigate("/login", { replace: true });
        }
    };

    const getPageTitle = () => {
        const currentItem = menuItems.find(
            (item) => item.id === activeMenu
        );

        return currentItem ? currentItem.label : "Tổng quan";
    };

    const renderContent = () => {
        switch (activeMenu) {
            case "overview":
                return (
                    <>
                        <div className="student-welcome">
                            <div>
                                <span className="welcome-tag">
                                    ✨ Không gian sinh viên EPU
                                </span>

                                <h2>
                                    Xin chào, {user?.full_name || user?.username}!
                                </h2>

                                <p>
                                    Chào mừng bạn đến với IT EventHub.
                                    Cùng khám phá và tham gia những sự kiện thú vị nhé!
                                </p>
                            </div>

                            <div className="welcome-illustration">
                                🎓
                            </div>
                        </div>

                        <div className="student-section-heading">
                            <div>
                                <h3>Tổng quan hoạt động</h3>
                                <p>Theo dõi hoạt động sự kiện của bạn</p>
                            </div>
                        </div>

                        <div className="student-stats-grid">
                            <div className="student-stat-card">
                                <div className="stat-icon orange">▦</div>
                                <div>
                                    <span>Tổng sự kiện đã đăng ký</span>
                                    <h3>--</h3>
                                </div>
                            </div>

                            <div className="student-stat-card">
                                <div className="stat-icon green">✓</div>
                                <div>
                                    <span>Sự kiện đã tham gia</span>
                                    <h3>--</h3>
                                </div>
                            </div>

                            <div className="student-stat-card">
                                <div className="stat-icon purple">◷</div>
                                <div>
                                    <span>Sự kiện sắp diễn ra</span>
                                    <h3>--</h3>
                                </div>
                            </div>

                            <div className="student-stat-card">
                                <div className="stat-icon blue">▤</div>
                                <div>
                                    <span>Vé điện tử của tôi</span>
                                    <h3>--</h3>
                                </div>
                            </div>
                        </div>

                        <div className="student-section-heading">
                            <div>
                                <h3>Khám phá IT EventHub</h3>
                                <p>Các tiện ích dành cho sinh viên</p>
                            </div>
                        </div>

                        <div className="student-quick-grid">
                            <button
                                className="student-quick-card"
                                onClick={() => setActiveMenu("events")}
                            >
                                <span>📅</span>
                                <h4>Khám phá sự kiện</h4>
                                <p>Tìm kiếm các sự kiện phù hợp với bạn.</p>
                                <strong>Khám phá ngay →</strong>
                            </button>

                            <button
                                className="student-quick-card"
                                onClick={() => setActiveMenu("my-events")}
                            >
                                <span>🎫</span>
                                <h4>Sự kiện của tôi</h4>
                                <p>Theo dõi các sự kiện bạn đã đăng ký.</p>
                                <strong>Xem sự kiện →</strong>
                            </button>

                            <button
                                className="student-quick-card"
                                onClick={() => setActiveMenu("tickets")}
                            >
                                <span>📱</span>
                                <h4>Vé điện tử</h4>
                                <p>Quản lý vé và mã QR tham gia sự kiện.</p>
                                <strong>Xem vé →</strong>
                            </button>
                        </div>
                    </>
                );

            case "events":
                return (
                    <div className="student-empty-state">
                        <span>📅</span>
                        <h3>Khám phá sự kiện</h3>
                        <p>
                            Khu vực danh sách, tìm kiếm và lọc sự kiện
                            sẽ được kết nối với Backend ở bước tiếp theo.
                        </p>
                    </div>
                );

            case "my-events":
                return (
                    <div className="student-empty-state">
                        <span>🎫</span>
                        <h3>Sự kiện của tôi</h3>
                        <p>
                            Các sự kiện bạn đã đăng ký sẽ được hiển thị tại đây.
                        </p>
                    </div>
                );

            case "tickets":
                return (
                    <div className="student-empty-state">
                        <span>📱</span>
                        <h3>Vé điện tử</h3>
                        <p>
                            Vé điện tử và mã QR của bạn sẽ được hiển thị tại đây.
                        </p>
                    </div>
                );

            case "history":
                return (
                    <div className="student-empty-state">
                        <span>◷</span>
                        <h3>Lịch sử tham gia</h3>
                        <p>
                            Theo dõi lịch sử đăng ký và điểm danh sự kiện tại đây.
                        </p>
                    </div>
                );

            case "profile":
                return (
                    <div className="student-profile-card">
                        <div className="profile-avatar">
                            {(user?.full_name || user?.username || "S")
                                .charAt(0)
                                .toUpperCase()}
                        </div>

                        <h3>{user?.full_name || user?.username}</h3>
                        <span className="profile-role">Sinh viên CNTT</span>

                        <div className="profile-information">
                            <div>
                                <span>Tên đăng nhập</span>
                                <strong>{user?.username || "--"}</strong>
                            </div>

                            <div>
                                <span>Email</span>
                                <strong>{user?.email || "--"}</strong>
                            </div>

                            <div>
                                <span>Vai trò</span>
                                <strong>{user?.role || "--"}</strong>
                            </div>
                        </div>

                        <p className="profile-note">
                            Chức năng cập nhật hồ sơ sẽ được xây dựng ở bước sau.
                        </p>
                    </div>
                );

            default:
                return null;
        }
    };

    return (
        <div className="student-dashboard">

            {/* SIDEBAR */}
            <aside className="student-sidebar">
                <div className="student-brand">
                    <div className="student-brand-logo">E</div>

                    <div>
                        <h2>IT EventHub</h2>
                        <p>Electric Power University</p>
                    </div>
                </div>

                <div className="sidebar-label">
                    MENU SINH VIÊN
                </div>

                <nav className="student-nav">
                    {menuItems.map((item) => (
                        <button
                            key={item.id}
                            className={`student-nav-item ${
                                activeMenu === item.id ? "active" : ""
                            }`}
                            onClick={() => setActiveMenu(item.id)}
                        >
                            <span className="nav-icon">{item.icon}</span>
                            {item.label}
                        </button>
                    ))}
                </nav>

                <div className="sidebar-bottom">
                    <div className="sidebar-user">
                        <div className="sidebar-avatar">
                            {(user?.full_name || user?.username || "S")
                                .charAt(0)
                                .toUpperCase()}
                        </div>

                        <div className="sidebar-user-info">
                            <strong>
                                {user?.full_name || user?.username}
                            </strong>
                            <span>Sinh viên</span>
                        </div>
                    </div>

                    <button
                        className="student-logout"
                        onClick={handleLogout}
                    >
                        ↪ Đăng xuất
                    </button>
                </div>
            </aside>

            {/* MAIN CONTENT */}
            <main className="student-main">

                <header className="student-topbar">
                    <div>
                        <span className="topbar-subtitle">
                            IT EVENTHUB – EPU
                        </span>

                        <h1>{getPageTitle()}</h1>
                    </div>

                    <div className="topbar-user">
                        <div className="topbar-user-info">
                            <strong>
                                {user?.full_name || user?.username}
                            </strong>
                            <span>Sinh viên</span>
                        </div>

                        <div className="topbar-avatar">
                            {(user?.full_name || user?.username || "S")
                                .charAt(0)
                                .toUpperCase()}
                        </div>
                    </div>
                </header>

                <section className="student-content">
                    {renderContent()}
                </section>

                <footer className="student-footer">
                    © 2026 IT EventHub – EPU. Khoa Công nghệ thông tin.
                </footer>

            </main>
        </div>
    );
}

export default StudentDashboard;
