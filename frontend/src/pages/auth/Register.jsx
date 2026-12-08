
import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import api from "../../services/api";
import "./Register.css";

function Register() {
    const navigate = useNavigate();

    const [formData, setFormData] = useState({
        username: "",
        password: "",
        confirmPassword: "",
        email: "",
        full_name: "",
        phone: "",
        student_code: "",
        class_name: "",
        course_year: "",
        major: ""
    });

    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [message, setMessage] = useState({
        type: "",
        text: ""
    });

    const handleChange = (e) => {
        const { name, value } = e.target;

        setFormData((prev) => ({
            ...prev,
            [name]: value
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        setMessage({ type: "", text: "" });

        if (formData.password !== formData.confirmPassword) {
            setMessage({
                type: "error",
                text: "Mật khẩu xác nhận không khớp."
            });
            return;
        }

        setLoading(true);

        try {
            const {
                confirmPassword,
                ...registerData
            } = formData;

            const response = await api.post(
                "/auth/register",
                registerData
            );

            setMessage({
                type: "success",
                text: response.data.message
            });

            setTimeout(() => {
                navigate("/login");
            }, 1500);

        } catch (error) {
            setMessage({
                type: "error",
                text:
                    error.response?.data?.message ||
                    "Không thể kết nối máy chủ. Vui lòng thử lại."
            });
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="register-page">
            <div className="register-container">

                <div className="register-heading">
                    <Link to="/" className="register-brand">
                        <span className="register-brand-logo">E</span>
                        <span>IT EventHub</span>
                    </Link>

                    <h1>Tạo tài khoản sinh viên</h1>

                    <p>
                        Tham gia cộng đồng sinh viên Khoa Công nghệ
                        thông tin – Trường Đại học Điện lực.
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="register-form">

                    <div className="form-section-title">
                        <span>01</span>
                        Thông tin cá nhân
                    </div>

                    <div className="register-grid">

                        <div className="form-group">
                            <label>Họ và tên *</label>
                            <input
                                type="text"
                                name="full_name"
                                placeholder="Nhập họ và tên"
                                value={formData.full_name}
                                onChange={handleChange}
                                required
                            />
                        </div>

                        <div className="form-group">
                            <label>Mã sinh viên *</label>
                            <input
                                type="text"
                                name="student_code"
                                placeholder="Nhập mã sinh viên"
                                value={formData.student_code}
                                onChange={handleChange}
                                required
                            />
                        </div>

                        <div className="form-group">
                            <label>Email *</label>
                            <input
                                type="email"
                                name="email"
                                placeholder="example@gmail.com"
                                value={formData.email}
                                onChange={handleChange}
                                required
                            />
                        </div>

                        <div className="form-group">
                            <label>Số điện thoại</label>
                            <input
                                type="tel"
                                name="phone"
                                placeholder="Nhập số điện thoại"
                                value={formData.phone}
                                onChange={handleChange}
                            />
                        </div>

                        <div className="form-group">
                            <label>Lớp</label>
                            <input
                                type="text"
                                name="class_name"
                                placeholder="Ví dụ: D16CNPM1"
                                value={formData.class_name}
                                onChange={handleChange}
                            />
                        </div>

                        <div className="form-group">
                            <label>Khóa học</label>
                            <input
                                type="text"
                                name="course_year"
                                placeholder="Ví dụ: K16"
                                value={formData.course_year}
                                onChange={handleChange}
                            />
                        </div>

                        <div className="form-group full-width">
                            <label>Ngành học</label>
                            <input
                                type="text"
                                name="major"
                                placeholder="Ví dụ: Công nghệ phần mềm"
                                value={formData.major}
                                onChange={handleChange}
                            />
                        </div>

                    </div>

                    <div className="form-section-title account-title">
                        <span>02</span>
                        Thông tin tài khoản
                    </div>

                    <div className="register-grid">

                        <div className="form-group full-width">
                            <label>Tên đăng nhập *</label>
                            <input
                                type="text"
                                name="username"
                                placeholder="Ít nhất 4 ký tự"
                                value={formData.username}
                                onChange={handleChange}
                                minLength={4}
                                required
                            />
                        </div>

                        <div className="form-group">
                            <label>Mật khẩu *</label>
                            <input
                                type={showPassword ? "text" : "password"}
                                name="password"
                                placeholder="Ít nhất 8 ký tự"
                                value={formData.password}
                                onChange={handleChange}
                                minLength={8}
                                required
                            />
                        </div>

                        <div className="form-group">
                            <label>Xác nhận mật khẩu *</label>
                            <input
                                type={showPassword ? "text" : "password"}
                                name="confirmPassword"
                                placeholder="Nhập lại mật khẩu"
                                value={formData.confirmPassword}
                                onChange={handleChange}
                                required
                            />
                        </div>

                    </div>

                    <label className="show-password">
                        <input
                            type="checkbox"
                            checked={showPassword}
                            onChange={(e) =>
                                setShowPassword(e.target.checked)
                            }
                        />
                        Hiển thị mật khẩu
                    </label>

                    {message.text && (
                        <div className={`register-message ${message.type}`}>
                            {message.text}
                        </div>
                    )}

                    <button
                        type="submit"
                        className="register-submit"
                        disabled={loading}
                    >
                        {loading ? "Đang xử lý..." : "Tạo tài khoản"}
                    </button>

                    <div className="register-login">
                        Đã có tài khoản?
                        {" "}
                        <Link to="/login">Đăng nhập</Link>
                    </div>

                </form>

                <div className="register-footer">
                    © 2026 IT EventHub – EPU
                </div>

            </div>
        </div>
    );
}

export default Register;
