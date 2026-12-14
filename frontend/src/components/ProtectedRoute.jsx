import { Navigate, Outlet } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";

function ProtectedRoute({ allowedRoles }) {
    const { user, loading } = useAuth();
    if (loading) return <div className="auth-loading">Đang kiểm tra đăng nhập...</div>;
    if (!user) return <Navigate to="/login" replace />;
    if (allowedRoles && !allowedRoles.includes(user.role)) {
        const destinations = { ADMIN: "/admin", ORGANIZER: "/organizer", STUDENT: "/student" };
        return <Navigate to={destinations[user.role] || "/login"} replace />;
    }
    return <Outlet />;
}
export default ProtectedRoute;
