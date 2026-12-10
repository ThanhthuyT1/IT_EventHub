
import { Navigate, Route, Routes } from "react-router-dom";

import Login from "./pages/auth/Login";
import Register from "./pages/auth/Register";

import StudentDashboard from "./pages/student/StudentDashboard";
import AdminDashboard from "./pages/admin/AdminDashboard";

import ProtectedRoute from "./components/ProtectedRoute";

function App() {
    return (
        <Routes>
            {/* Trang mặc định */}
            <Route
                path="/"
                element={<Navigate to="/login" replace />}
            />

            {/* Các trang chưa đăng nhập */}
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />

            {/* Khu vực Student */}
            <Route element={<ProtectedRoute allowedRoles={["STUDENT"]} />}>
                <Route
                    path="/student"
                    element={<StudentDashboard />}
                />
            </Route>

            {/* Khu vực Admin */}
            <Route element={<ProtectedRoute allowedRoles={["ADMIN"]} />}>
                {/* Truy cập /admin sẽ chuyển đến Dashboard */}
                <Route
                    path="/admin"
                    element={<Navigate to="/admin/dashboard" replace />}
                />

                {/* Các chức năng Admin dùng chung layout */}
                <Route
                    path="/admin/*"
                    element={<AdminDashboard />}
                />
            </Route>

            {/* Đường dẫn không tồn tại */}
            <Route
                path="*"
                element={<Navigate to="/login" replace />}
            />
        </Routes>
    );
}

export default App;
