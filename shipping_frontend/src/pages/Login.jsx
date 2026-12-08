import { useContext, useState } from 'react';
import { AuthContext } from '../context/AuthContext';
import {
  FiTruck,
  FiUser,
  FiLock,
  FiAlertCircle,
  FiArrowRight,
  FiPackage,
  FiNavigation,
  FiCheckCircle,
  FiEye,
  FiEyeOff,
  FiShield,
} from 'react-icons/fi';
import './Login.css';

const Login = () => {
  const { login } = useContext(AuthContext);
  const [taiKhoan, setTaiKhoan] = useState('');
  const [matKhau, setMatKhau] = useState('');
  const [showPwd, setShowPwd] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!taiKhoan.trim() || !matKhau.trim()) {
      setError('Vui lòng nhập đầy đủ tài khoản và mật khẩu!');
      return;
    }
    try {
      setLoading(true);
      await login(taiKhoan, matKhau);
      window.location.href = '/pickup';
    } catch (err) {
      const msg = err?.response?.data?.message || err?.response?.data || err?.message;
      setError(typeof msg === 'string' ? msg : 'Đăng nhập thất bại. Vui lòng thử lại!');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="ship-login-page">
      <div className="ship-login-shell">
        {/* Left Atmospheric Logistics Showcase */}
        <aside className="ship-login-showcase">
          <div className="showcase-brand">
            <div className="showcase-logo">
              <FiTruck size={22} />
            </div>
            <div>
              <h2>CTUT SHIPPING</h2>
              <span>Logistics Control Tower</span>
            </div>
          </div>

          <div className="showcase-copy">
            <span className="showcase-eyebrow">MINH BẠCH TOÀN TUYẾN</span>
            <h1>Cầu Nối Giao Hàng Giữa Kho Tổng WMS &amp; Sàn E-Commerce</h1>
            <p>
              Đồng bộ thời gian thực mọi phiếu xuất cung ứng B2B và đơn hàng bán lẻ theo quy trình 3 bước khép kín.
            </p>
          </div>

          <div className="showcase-steps">
            <div className="showcase-step-card">
              <span className="sc-icon orange">
                <FiPackage size={16} />
              </span>
              <div>
                <strong>01. Xác nhận nhận hàng</strong>
                <small>Kiểm đếm tại Kho Tổng hoặc Chủ Gian Hàng</small>
              </div>
            </div>
            <div className="showcase-step-card">
              <span className="sc-icon blue">
                <FiNavigation size={16} />
              </span>
              <div>
                <strong>02. Điều phối &amp; Giao hàng</strong>
                <small>Cập nhật hành trình vận chuyển trực tuyến</small>
              </div>
            </div>
            <div className="showcase-step-card">
              <span className="sc-icon green">
                <FiCheckCircle size={16} />
              </span>
              <div>
                <strong>03. Xác nhận giao thành công</strong>
                <small>Lưu dấu vết thời gian &amp; tự động chốt đơn COD</small>
              </div>
            </div>
          </div>

          <div className="showcase-footer">
            <FiShield size={14} />
            <span>Bảo mật xác thực JWT qua CTUT API Gateway (:8080)</span>
          </div>
        </aside>

        {/* Right Crisp Login Form */}
        <section className="ship-login-form-panel">
          <div className="form-panel-head">
            <h2>Đăng nhập Cổng Vận Chuyển</h2>
            <p>Sử dụng tài khoản Đơn vị vận chuyển hoặc Quản trị viên để bắt đầu điều phối.</p>
          </div>

          <form onSubmit={handleSubmit} className="ship-login-form">
            {error && (
              <div className="ship-login-error">
                <FiAlertCircle size={16} />
                <span>{error}</span>
              </div>
            )}

            <div className="ship-field">
              <label htmlFor="ship-username">Tài khoản Đơn vị vận chuyển / Admin</label>
              <div className="ship-input-wrap">
                <FiUser className="ship-input-icon" />
                <input
                  id="ship-username"
                  type="text"
                  value={taiKhoan}
                  onChange={(e) => setTaiKhoan(e.target.value)}
                  placeholder="Nhập tài khoản (VD: shipper hoặc admin)"
                  autoComplete="username"
                />
              </div>
            </div>

            <div className="ship-field">
              <label htmlFor="ship-password">Mật khẩu</label>
              <div className="ship-input-wrap">
                <FiLock className="ship-input-icon" />
                <input
                  id="ship-password"
                  type={showPwd ? 'text' : 'password'}
                  value={matKhau}
                  onChange={(e) => setMatKhau(e.target.value)}
                  placeholder="Nhập mật khẩu"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="ship-pwd-toggle"
                  onClick={() => setShowPwd((v) => !v)}
                  aria-label={showPwd ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                >
                  {showPwd ? <FiEyeOff size={16} /> : <FiEye size={16} />}
                </button>
              </div>
            </div>

            <button type="submit" className="ship-login-btn" disabled={loading}>
              <span>{loading ? 'Đang xác thực...' : 'Đăng Nhập Cổng Vận Chuyển'}</span>
              {!loading && <FiArrowRight size={17} />}
            </button>

            <div className="ship-login-hint">
              Tài khoản được cấp qua <strong>Cổng Quản Trị Admin (:5174)</strong> với vai trò{' '}
              <code>SHIPPER</code> hoặc <code>ADMIN</code>.
            </div>
          </form>
        </section>
      </div>
    </div>
  );
};

export default Login;
