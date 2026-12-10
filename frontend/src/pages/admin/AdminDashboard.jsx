
import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

import { useAuth } from "../../contexts/AuthContext";
import api from "../../services/api";

import OrganizerManagement from "./OrganizerManagement";
import StudentManagement from "./StudentManagement";
import EventManagement from "./EventManagement";
import CategoryManagement from "./CategoryManagement";
import AdminNotifications from "./AdminNotifications";

import "./AdminDashboard.css";

const menuItems = [
    {
        id: "overview",
        icon: "⌂",
        label: "Tổng quan"
    },
    {
        id: "students",
        icon: "♙",
        label: "Quản lý sinh viên"
    },
    {
        id: "organizers",
        icon: "♧",
        label: "Quản lý Organizer"
    },
    {
        id: "events",
        icon: "▦",
        label: "Quản lý sự kiện"
    },
    {
        id: "categories",
        icon: "▤",
        label: "Quản lý danh mục"
    },
    {
        id: "notifications",
        icon: "♢",
        label: "Thông báo"
    }
];

function AdminDashboard() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();

    // Xác định chức năng đang chọn dựa trên URL
    const menuFromPath = {
        "/admin/dashboard": "overview",
        "/admin/students": "students",
        "/admin/organizers": "organizers",
        "/admin/events": "events",
        "/admin/categories": "categories",
        "/admin/notifications": "notifications"
    };

    const activeMenu = menuFromPath[location.pathname] || "overview";

    // Dữ liệu Dashboard
    const [statistics, setStatistics] = useState({
        totalStudents: 0,
        totalOrganizers: 0,
        totalEvents: 0,
        pendingEvents: 0
    });

    const [recentEvents, setRecentEvents] = useState([]);
    const [dashboardLoading, setDashboardLoading] = useState(true);
    const [dashboardError, setDashboardError] = useState("");

    // ==============================
    // ĐĂNG XUẤT
    // ==============================

    const handleLogout = () => {
        const confirmed = window.confirm(
            "Bạn có chắc chắn muốn đăng xuất?"
        );

        if (confirmed) {
            logout();
            navigate("/login", { replace: true });
        }
    };

    // ==============================
    // TIÊU ĐỀ THEO MENU
    // ==============================

    const getPageTitle = () => {
        const currentItem = menuItems.find(
            (item) => item.id === activeMenu
        );

        return currentItem
            ? currentItem.label
            : "Tổng quan";
    };

    // ==============================
    // A01 - LẤY DỮ LIỆU DASHBOARD
    // ==============================

    const fetchDashboard = async () => {
        try {
            setDashboardLoading(true);
            setDashboardError("");

            const token = localStorage.getItem("token");

            const response = await api.get(
                "/admin/dashboard",
                {
                    headers: {
                        Authorization: `Bearer ${token}`
                    }
                }
            );

            if (response.data.success) {
                setStatistics(
                    response.data.data.statistics
                );

                setRecentEvents(
                    response.data.data.recentEvents || []
                );
            }
        } catch (error) {
            console.error(
                "Lỗi lấy dữ liệu Dashboard:",
                error
            );

            setDashboardError(
                error.response?.data?.message ||
                "Không thể tải dữ liệu Dashboard."
            );
        } finally {
            setDashboardLoading(false);
        }
    };

    useEffect(() => {
        fetchDashboard();
    }, []);

    useEffect(() => {
        if (!menuFromPath[location.pathname]) {
            navigate("/admin/dashboard", { replace: true });
        }
    }, [location.pathname, navigate]);

    // ==============================
    // HÀM HỖ TRỢ HIỂN THỊ
    // ==============================

    const formatDate = (date) => {
        if (!date) {
            return "Chưa cập nhật";
        }

        return new Date(date).toLocaleString("vi-VN", {
            day: "2-digit",
            month: "2-digit",
            year: "numeric",
            hour: "2-digit",
            minute: "2-digit"
        });
    };

    const getEventStatusLabel = (status) => {
        const statuses = {
            DRAFT: "Bản nháp",
            PENDING: "Chờ duyệt",
            APPROVED: "Đã duyệt",
            REJECTED: "Bị từ chối",
            CANCELLED: "Đã hủy"
        };

        return statuses[status] || status || "Không xác định";
    };

    // ==============================
    // A01 - GIAO DIỆN TỔNG QUAN
    // ==============================

    const renderOverview = () => (
        <>
            {/* LỜI CHÀO */}
            <section className="admin-welcome">
                <div>
                    <span className="admin-welcome-tag">
                        ADMINISTRATOR
                    </span>

                    <h2>
                        Xin chào, {user?.full_name || "Quản trị viên"}!
                    </h2>

                    <p>
                        Chào mừng bạn đến với hệ thống quản lý
                        IT EventHub – EPU. Theo dõi và quản lý
                        các hoạt động của Khoa Công nghệ thông tin
                        tại đây.
                    </p>
                </div>

                <div className="admin-welcome-illustration">
                    🏛️
                </div>
            </section>

            {/* TIÊU ĐỀ THỐNG KÊ */}
            <div className="admin-section-heading">
                <h3>Tổng quan hệ thống</h3>
                <p>
                    Thống kê tình hình hoạt động của IT EventHub.
                </p>
            </div>

            {/* TRẠNG THÁI TẢI */}
            {dashboardLoading ? (
                <div className="admin-message">
                    Đang tải dữ liệu Dashboard...
                </div>
            ) : dashboardError ? (
                <div className="admin-error">
                    {dashboardError}

                    <button onClick={fetchDashboard}>
                        Thử lại
                    </button>
                </div>
            ) : (
                <>
                    {/* THỐNG KÊ */}
                    <section className="admin-stats-grid">
                        <div className="admin-stat-card">
                            <div className="admin-stat-icon orange">
                                🎓
                            </div>

                            <div>
                                <span>Tổng sinh viên</span>
                                <h3>{statistics.totalStudents}</h3>
                            </div>
                        </div>

                        <div className="admin-stat-card">
                            <div className="admin-stat-icon green">
                                👥
                            </div>

                            <div>
                                <span>Tổng Organizer</span>
                                <h3>{statistics.totalOrganizers}</h3>
                            </div>
                        </div>

                        <div className="admin-stat-card">
                            <div className="admin-stat-icon purple">
                                📅
                            </div>

                            <div>
                                <span>Tổng sự kiện</span>
                                <h3>{statistics.totalEvents}</h3>
                            </div>
                        </div>

                        <div className="admin-stat-card">
                            <div className="admin-stat-icon blue">
                                ⏳
                            </div>

                            <div>
                                <span>Sự kiện chờ duyệt</span>
                                <h3>{statistics.pendingEvents}</h3>
                            </div>
                        </div>
                    </section>

                    {/* SỰ KIỆN GẦN ĐÂY */}
                    <div className="admin-section-heading">
                        <h3>Sự kiện gần đây</h3>
                        <p>
                            Danh sách 5 sự kiện mới nhất trong hệ thống.
                        </p>
                    </div>

                    <section className="admin-content-card">
                        <div className="admin-card-header">
                            <div>
                                <h3>Danh sách sự kiện</h3>
                                <p>
                                    Các sự kiện được cập nhật gần đây.
                                </p>
                            </div>

                            <span className="admin-count">
                                {recentEvents.length} sự kiện
                            </span>
                        </div>

                        {recentEvents.length === 0 ? (
                            <div className="admin-empty">
                                Chưa có sự kiện nào.
                            </div>
                        ) : (
                            <div className="admin-table-wrapper">
                                <table className="admin-table">
                                    <thead>
                                        <tr>
                                            <th>Tên sự kiện</th>
                                            <th>Danh mục</th>
                                            <th>Thời gian</th>
                                            <th>Địa điểm</th>
                                            <th>Trạng thái</th>
                                        </tr>
                                    </thead>

                                    <tbody>
                                        {recentEvents.map((event) => (
                                            <tr key={event.event_id}>
                                                <td className="admin-event-name">
                                                    {event.event_name}
                                                </td>

                                                <td>
                                                    {event.category_name ||
                                                        "Chưa phân loại"}
                                                </td>

                                                <td>
                                                    {formatDate(event.start_time)}
                                                </td>

                                                <td>
                                                    {event.location ||
                                                        "Chưa cập nhật"}
                                                </td>

                                                <td>
                                                    <span
                                                        className={`admin-status ${
                                                            event.status?.toLowerCase() || ""
                                                        }`}
                                                    >
                                                        {getEventStatusLabel(
                                                            event.status
                                                        )}
                                                    </span>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </section>
                </>
            )}
        </>
    );

    // ==============================
    // CÁC CHỨC NĂNG CHƯA TRIỂN KHAI
    // ==============================

    const renderComingSoon = (
        title,
        icon,
        description
    ) => (
        <div className="admin-empty-state">
            <span>{icon}</span>

            <h3>{title}</h3>

            <p>{description}</p>

            <span className="admin-coming-soon">
                Chức năng đang được phát triển
            </span>
        </div>
    );

    // ==============================
    // CHUYỂN NỘI DUNG THEO MENU
    // ==============================

    const renderContent = () => {
        switch (activeMenu) {
            case "overview":
                return renderOverview();

            case "organizers":
                return <OrganizerManagement />;

            case "students":
    return <StudentManagement />;

           case "events":
    return <EventManagement />;

           case "categories":
    return <CategoryManagement />;

            case "notifications":
       return <AdminNotifications />;

            default:
                return renderOverview();
        }
    };

    // ==============================
    // GIAO DIỆN CHÍNH ADMIN
    // ==============================

    return (
        <div className="admin-dashboard">

            {/* SIDEBAR */}
            <aside className="admin-sidebar">

                {/* LOGO */}
                <div className="admin-brand">
                    <div className="admin-brand-logo">
                        E
                    </div>

                    <div>
                        <h2>IT EventHub</h2>
                        <p>ADMIN PANEL</p>
                    </div>
                </div>

                {/* MENU */}
                <div className="admin-nav-label">
                    QUẢN LÝ HỆ THỐNG
                </div>

                <nav className="admin-nav">
                    {menuItems.map((item) => (
                        <button
                            key={item.id}
                            type="button"
                            className={`admin-nav-item ${
                                activeMenu === item.id
                                    ? "active"
                                    : ""
                            }`}
                            onClick={() => {
                                const menuPaths = {
                                    overview: "/admin/dashboard",
                                    students: "/admin/students",
                                    organizers: "/admin/organizers",
                                    events: "/admin/events",
                                    categories: "/admin/categories",
                                    notifications: "/admin/notifications"
                                };

                                navigate(menuPaths[item.id]);
                            }}
                        >
                            <span className="admin-nav-icon">
                                {item.icon}
                            </span>

                            {item.label}
                        </button>
                    ))}
                </nav>

                {/* THÔNG TIN ADMIN */}
                <div className="admin-sidebar-bottom">
                    <div className="admin-sidebar-user">
                        <div className="admin-avatar">
                            {user?.full_name
                                ?.charAt(0)
                                ?.toUpperCase() || "A"}
                        </div>

                        <div className="admin-user-info">
                            <strong>
                                {user?.full_name || "Quản trị viên"}
                            </strong>

                            <span>Administrator</span>
                        </div>
                    </div>

                    <button
                        type="button"
                        className="admin-logout"
                        onClick={handleLogout}
                    >
                        ↪ Đăng xuất
                    </button>
                </div>
            </aside>

            {/* MAIN CONTENT */}
            <main className="admin-main">

                {/* HEADER */}
                <header className="admin-topbar">
                    <div>
                        <span className="admin-topbar-subtitle">
                            IT EVENTHUB – EPU
                        </span>

                        <h1>{getPageTitle()}</h1>
                    </div>

                    <div className="admin-topbar-user">
                        <div className="admin-topbar-user-info">
                            <strong>
                                {user?.full_name || "Quản trị viên"}
                            </strong>

                            <span>
                                Quản trị viên hệ thống
                            </span>
                        </div>

                        <div className="admin-topbar-avatar">
                            {user?.full_name
                                ?.charAt(0)
                                ?.toUpperCase() || "A"}
                        </div>
                    </div>
                </header>

                {/* NỘI DUNG THAY ĐỔI THEO MENU */}
                <section className="admin-content">
                    {renderContent()}
                </section>

                {/* FOOTER */}
                <footer className="admin-footer">
                    © 2026 IT EventHub – EPU.
                    Khoa Công nghệ thông tin.
                </footer>
            </main>
        </div>
    );
}

export default AdminDashboard;
