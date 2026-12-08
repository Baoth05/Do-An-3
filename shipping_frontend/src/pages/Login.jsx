import { useContext, useState } from 'react';
import { AuthContext } from '../context/AuthContext';
import { FiTruck, FiUser, FiLock, FiAlertCircle, FiArrowRight } from 'react-icons/fi';
import './Login.css';

const Login = () => {
  const { login } = useContext(AuthContext);
  const [taiKhoan, setTaiKhoan] = useState('');
  const [matKhau, setMatKhau] = useState('');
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
      <div className="ship-login-card">
        <div className="ship-login-hero">
          <div className="ship-logo-circle">
            <FiTruck size={28} />
          </div>
          <h1>CTUT SHIPPING PORTAL</h1>
          <p>Cầu Nối Giao Hàng Minh Bạch Giữa Kho Tổng WMS &amp; Gian Hàng E-Commerce</p>
        </div>

        <form onSubmit={handleSubmit} className="ship-login-form">
          {error && (
            <div className="ship-login-error">
              <FiAlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          <div className="ship-field">
            <label>Tài khoản Đơn vị vận chuyển / Admin</label>
            <div className="ship-input-wrap">
              <FiUser className="ship-input-icon" />
              <input
                type="text"
                value={taiKhoan}
                onChange={(e) => setTaiKhoan(e.target.value)}
                placeholder="Nhập tài khoản (VD: shipper hoặc admin)"
                autoComplete="username"
              />
            </div>
          </div>

          <div className="ship-field">
            <label>Mật khẩu</label>
            <div className="ship-input-wrap">
              <FiLock className="ship-input-icon" />
              <input
                type="password"
                value={matKhau}
                onChange={(e) => setMatKhau(e.target.value)}
                placeholder="Nhập mật khẩu"
                autoComplete="current-password"
              />
            </div>
          </div>

          <button type="submit" className="ship-login-btn" disabled={loading}>
            {loading ? 'Đang xác thực...' : 'Đăng Nhập Cổng Vận Chuyển'}
            {!loading && <FiArrowRight size={17} />}
          </button>

          <div className="ship-login-hint">
            Tài khoản được cấp qua <strong>Cổng Quản Trị Admin</strong> (vai trò <code>SHIPPER</code> hoặc <code>ADMIN</code>).
          </div>
        </form>
      </div>
    </div>
  );
};

export default Login;
