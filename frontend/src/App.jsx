
import './App.css';
import { Routes, Route, Link } from 'react-router-dom';
import Register from './pages/auth/Register';
import Login from './pages/auth/Login';
import StudentDashboard from './pages/student/StudentDashboard';
import ProtectedRoute from './components/ProtectedRoute';

function HomePage() {
  return (
    <div className="app">
      {/* HEADER */}
      <header className="app-header">
        <Link to="/" className="brand">
          <div className="brand-logo">E</div>

          <div className="brand-info">
            <div className="brand-name">IT EventHub</div>
            <div className="brand-subtitle">
              Electric Power University
            </div>
          </div>
        </Link>

        <nav className="header-actions">
          <Link to="/login" className="btn btn-outline">
            Đăng nhập
          </Link>

          <Link to="/register" className="btn btn-primary">
            Đăng ký
          </Link>
        </nav>
      </header>

      <main>
        {/* HERO SECTION */}
        <section className="hero">
          <div className="hero-content">
            <div className="hero-tag">
              ✨ Kết nối sinh viên – Lan tỏa trải nghiệm
            </div>

            <h1>
              Khám phá sự kiện,
              <br />
              <span>Kiến tạo trải nghiệm</span>
              <br />
              cùng IT EventHub
            </h1>

            <p className="hero-description">
              Nền tảng quản lý và đăng ký sự kiện dành riêng cho
              sinh viên Khoa Công nghệ thông tin – Trường Đại học
              Điện lực. Cùng khám phá những hoạt động thú vị,
              kết nối bạn bè và phát triển bản thân.
            </p>

            <div className="hero-buttons">
              <Link to="/register" className="btn btn-primary btn-large">
                Tham gia ngay →
              </Link>

              <a href="#features" className="btn btn-outline btn-large">
                Khám phá hệ thống
              </a>
            </div>

            <p className="hero-note">
              ♥ Một không gian kết nối dành cho cộng đồng sinh viên CNTT EPU
            </p>
          </div>

          {/* LOGO KHOA CNTT */}
          <div className="hero-visual">
            <div className="hero-circle"></div>

            <div className="faculty-logo-card">
              <div className="logo-label">
                IT EVENTHUB – EPU
              </div>

              <img
                src="/logo-khoa-cntt.png"
                alt="Logo Khoa Công nghệ thông tin - EPU"
                className="faculty-logo"
              />

              <h3>KHOA CÔNG NGHỆ THÔNG TIN</h3>

              <p>TRƯỜNG ĐẠI HỌC ĐIỆN LỰC</p>

              <div className="faculty-divider"></div>

              <div className="faculty-footer">
                <span>🎓 Cộng đồng sinh viên CNTT</span>
                <span>✨ Trải nghiệm mới</span>
              </div>
            </div>
          </div>
        </section>

        {/* FEATURES SECTION */}
        <section className="features-section" id="features">
          <div className="section-heading">
            <h2>Khám phá những tiện ích</h2>

            <p>
              Tất cả hoạt động sự kiện được quản lý
              trên một nền tảng duy nhất.
            </p>
          </div>

          <div className="features-grid">
            <div className="feature-card">
              <div className="feature-icon">📅</div>

              <h3>Khám phá sự kiện</h3>

              <p>
                Xem danh sách, tìm kiếm và lọc các sự kiện
                dành cho sinh viên Khoa Công nghệ thông tin.
              </p>
            </div>

            <div className="feature-card">
              <div className="feature-icon">🎫</div>

              <h3>Đăng ký trực tuyến</h3>

              <p>
                Đăng ký tham gia sự kiện và nhận vé điện tử
                cùng mã QR tiện lợi.
              </p>
            </div>

            <div className="feature-card">
              <div className="feature-icon">📊</div>

              <h3>Quản lý sự kiện</h3>

              <p>
                Hỗ trợ người tổ chức quản lý đăng ký,
                điểm danh và theo dõi thống kê.
              </p>
            </div>
          </div>
        </section>

        {/* ACCESS SECTION */}
        <section className="access-section" id="access">
          <div className="access-box">
            <h2>Sẵn sàng tham gia cùng chúng mình?</h2>

            <p>
              Đăng nhập hoặc tạo tài khoản sinh viên để
              khám phá các sự kiện của Khoa Công nghệ thông tin.
            </p>

            <Link to="/register" className="btn btn-primary btn-large">
              Khám phá IT EventHub
            </Link>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="app-footer">
        <p>
          © 2026 IT EventHub – EPU.
          Khoa Công nghệ thông tin – Trường Đại học Điện lực.
        </p>
      </footer>
    </div>
  );
}

function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/register" element={<Register />} />
      <Route path="/login" element={<Login />} />
      <Route element={<ProtectedRoute allowedRoles={["STUDENT"]} />}>
    <Route
        path="/student"
        element={<StudentDashboard />}
    />
</Route>
    </Routes>
  );
}

export default App;
