
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../../services/api";
import { useAuth } from "../../contexts/AuthContext";
import "./Login.css";

function Login() {
    const navigate = useNavigate();
    const { login } = useAuth();

    const [formData, setFormData] = useState({
        username: "",
        password: ""
    });

    const [showPassword, setShowPassword] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");
    const [loading, setLoading] = useState(false);

    // ======================================
    // XỬ LÝ THAY ĐỔI INPUT
    // ======================================
    const handleChange = (e) => {
        const { name, value } = e.target;

        setFormData((prev) => ({
            ...prev,
            [name]: value
        }));
    };

    // ======================================
    // XỬ LÝ ĐĂNG NHẬP
    // ======================================
    const handleSubmit = async (e) => {
        e.preventDefault();

        setErrorMessage("");

        // Kiểm tra dữ liệu đầu vào
        if (!formData.username.trim() || !formData.password) {
            setErrorMessage(
                "Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu."
            );
            return;
        }

        setLoading(true);

        try {
            // Gửi thông tin đăng nhập đến Backend
            const response = await api.post("/auth/login", {
                username: formData.username.trim(),
                password: formData.password
            });

            const { token, user } = response.data.data;

            // Kiểm tra dữ liệu trả về
            if (!token || !user || !user.role) {
                throw new Error("Thông tin đăng nhập trả về không hợp lệ.");
            }

            // Cập nhật trạng thái đăng nhập
            login(token, user);

            // Chuyển hướng theo vai trò
            switch (user.role) {
                case "ADMIN":
                    navigate("/admin", { replace: true });
                    break;

                case "ORGANIZER":
                    navigate("/organizer", { replace: true });
                    break;

                case "STUDENT":
                    navigate("/student", { replace: true });
                    break;

                default:
                    setErrorMessage(
                        "Vai trò tài khoản không hợp lệ. Vui lòng liên hệ quản trị viên."
                    );
                    break;
            }

        } catch (error) {
            console.error("Lỗi đăng nhập:", error);

            setErrorMessage(
                error.response?.data?.message ||
                error.message ||
                "Không thể kết nối máy chủ. Vui lòng thử lại."
            );
        } finally {
            setLoading(false);
        }
    };

    // ======================================
    // GIAO DIỆN ĐĂNG NHẬP
    // ======================================
    return (
        <div className="login-page">
            <div className="login-card">

                {/* LOGO VÀ THƯƠNG HIỆU */}
                <div className="login-brand">
                    {/* LOGO KHOA CNS */}
                    <div className="login-brand-logo">
                        <img
                            src="/logo-khoa-cntt.png"
                            alt="Logo Khoa Công nghệ thông tin - EPU"
                        />
                    </div>

                    {/* TÊN HỆ THỐNG */}
                    <div>
                        <h2>IT EventHub</h2>
                        <p>Electric Power University</p>
                    </div>
                </div>



                {/* TIÊU ĐỀ */}
                <div className="login-heading">
                    <h1>Chào mừng trở lại!</h1>

                    <p>
                        Đăng nhập để tiếp tục khám phá IT EventHub.
                    </p>
                </div>

                {/* THÔNG BÁO LỖI */}
                {errorMessage && (
                    <div className="login-error">
                        {errorMessage}
                    </div>
                )}

                {/* FORM ĐĂNG NHẬP */}
                <form onSubmit={handleSubmit}>

                    {/* TÊN ĐĂNG NHẬP */}
                    <div className="login-form-group">
                        <label htmlFor="username">
                            Tên đăng nhập hoặc Email
                        </label>

                        <input
                            id="username"
                            type="text"
                            name="username"
                            placeholder="Nhập tên đăng nhập hoặc email"
                            value={formData.username}
                            onChange={handleChange}
                            autoComplete="username"
                            required
                        />
                    </div>

                    {/* MẬT KHẨU */}
                    <div className="login-form-group">
                        <label htmlFor="password">
                            Mật khẩu
                        </label>

                        <div className="login-password-wrapper">
                            <input
                                id="password"
                                type={showPassword ? "text" : "password"}
                                name="password"
                                placeholder="Nhập mật khẩu"
                                value={formData.password}
                                onChange={handleChange}
                                autoComplete="current-password"
                                required
                            />

                            <button
                                type="button"
                                className="login-toggle-password"
                                onClick={() =>
                                    setShowPassword((prev) => !prev)
                                }
                            >
                                {showPassword ? "Ẩn" : "Hiện"}
                            </button>
                        </div>
                    </div>

                    {/* NÚT ĐĂNG NHẬP */}
                    <button
                        type="submit"
                        className="login-submit-btn"
                        disabled={loading}
                    >
                        {loading
                            ? "Đang đăng nhập..."
                            : "Đăng nhập"
                        }
                    </button>

                </form>

                {/* QUAY LẠI TRANG CHỦ */}
                <Link to="/" className="login-back-home">
                    ← Quay lại trang chủ
                </Link>

            </div>
        </div>
    );
}

export default Login;
