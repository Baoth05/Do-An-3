import { useContext } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import {
  FiTruck,
  FiGrid,
  FiPackage,
  FiNavigation,
  FiCheckCircle,
  FiLogOut,
  FiShield,
} from 'react-icons/fi';
import './ShippingLayout.css';

const ShippingLayout = () => {
  const { user, logout } = useContext(AuthContext);
  const location = useLocation();
  const navigate = useNavigate();

  const isActive = (path) => location.pathname.includes(path);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="shipping-layout">
      <aside className="shipping-sidebar">
        <div className="shipping-brand">
          <div className="shipping-brand-icon">
            <FiTruck size={20} />
          </div>
          <div className="shipping-brand-text">
            <h2>CTUT SHIPPING</h2>
            <span>Cầu Nối WMS ↔ E-Commerce</span>
          </div>
        </div>

        <nav className="shipping-nav">
          <Link to="/dashboard" className={`shipping-nav-item ${isActive('dashboard') ? 'active' : ''}`}>
            <FiGrid size={18} />
            <span>Tổng Quan Giao Nhận</span>
          </Link>

          <div className="shipping-nav-section">3 BƯỚC VẬN CHUYỂN CHÍNH</div>

          <Link to="/pickup" className={`shipping-nav-item ${isActive('pickup') ? 'active' : ''}`}>
            <FiPackage size={18} />
            <span>1. Xác Nhận Hàng (Kho / Shop)</span>
          </Link>

          <Link to="/delivering" className={`shipping-nav-item ${isActive('delivering') ? 'active' : ''}`}>
            <FiNavigation size={18} />
            <span>2. Giao Hàng</span>
          </Link>

          <Link to="/completed" className={`shipping-nav-item ${isActive('completed') ? 'active' : ''}`}>
            <FiCheckCircle size={18} />
            <span>3. Xác Nhận Giao Thành Công</span>
          </Link>
        </nav>

        <div className="shipping-sidebar-footer">
          <div className="shipping-bridge-pill">
            <FiShield size={14} />
            <span>Kết nối Kho Tổng ↔ Gian Hàng ↔ Khách</span>
          </div>
          <button type="button" className="shipping-logout-btn" onClick={handleLogout}>
            <FiLogOut size={16} />
            <span>Đăng xuất</span>
          </button>
        </div>
      </aside>

      <div className="shipping-main-wrap">
        <header className="shipping-topbar">
          <div className="topbar-breadcrumb">
            <span className="topbar-sys">Phân Hệ Đơn Vị Vận Chuyển</span>
            <span className="topbar-sep">/</span>
            <strong className="topbar-route">{location.pathname.replace('/', '').toUpperCase() || 'DASHBOARD'}</strong>
          </div>

          <div className="topbar-user">
            <span className="role-pill">{user?.role || 'SHIPPER'}</span>
            <div className="user-meta">
              <strong>{user?.hoTen || user?.taiKhoan}</strong>
              <small>ID #{user?.id} • @{user?.taiKhoan}</small>
            </div>
          </div>
        </header>

        <main className="shipping-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
};

export default ShippingLayout;
