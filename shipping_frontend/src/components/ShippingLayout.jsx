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
  FiRadio,
  FiChevronRight,
} from 'react-icons/fi';
import './ShippingLayout.css';

const ROUTE_TITLES = {
  dashboard: 'Tổng Quan Giao Nhận',
  pickup: '1. Xác Nhận Nhận Hàng',
  delivering: '2. Điều Phối & Giao Hàng',
  completed: '3. Xác Nhận Giao Thành Công',
};

const getInitials = (name = '') => {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'SP';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
};

const ShippingLayout = () => {
  const { user, logout } = useContext(AuthContext);
  const location = useLocation();
  const navigate = useNavigate();

  const currentSlug = location.pathname.replace('/', '') || 'dashboard';
  const isActive = (path) => currentSlug === path;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const displayName = user?.hoTen || user?.taiKhoan || 'Đơn Vị Vận Chuyển';

  return (
    <div className="shipping-layout">
      <aside className="shipping-sidebar">
        <div className="shipping-sidebar-top">
          <div className="shipping-brand">
            <div className="shipping-brand-icon">
              <FiTruck size={20} />
            </div>
            <div className="shipping-brand-text">
              <div className="brand-title-row">
                <h2>CTUT SHIPPING</h2>
                <span className="brand-ver">PRO</span>
              </div>
              <span>Cầu Nối WMS ↔ E-Commerce</span>
            </div>
          </div>

          <nav className="shipping-nav">
            <div className="shipping-nav-section">ĐIỀU HÀNH</div>
            <Link to="/dashboard" className={`shipping-nav-item ${isActive('dashboard') ? 'active' : ''}`}>
              <span className="nav-icon-wrap">
                <FiGrid size={17} />
              </span>
              <span className="nav-label">Tổng Quan Giao Nhận</span>
            </Link>

            <div className="shipping-nav-section">3 BƯỚC VẬN CHUYỂN CHÍNH</div>

            <Link to="/pickup" className={`shipping-nav-item ${isActive('pickup') ? 'active' : ''}`}>
              <span className="nav-step-num">01</span>
              <span className="nav-label">Xác Nhận Hàng (Kho / Shop)</span>
            </Link>

            <Link to="/delivering" className={`shipping-nav-item ${isActive('delivering') ? 'active' : ''}`}>
              <span className="nav-step-num">02</span>
              <span className="nav-label">Điều Phối &amp; Giao Hàng</span>
            </Link>

            <Link to="/completed" className={`shipping-nav-item ${isActive('completed') ? 'active' : ''}`}>
              <span className="nav-step-num">03</span>
              <span className="nav-label">Xác Nhận Giao Thành Công</span>
            </Link>
          </nav>
        </div>

        <div className="shipping-sidebar-footer">
          <div className="shipping-bridge-card">
            <div className="bridge-status-row">
              <span className="live-dot" />
              <strong>Đồng bộ trực tuyến</strong>
            </div>
            <div className="bridge-flow-tags">
              <span>Kho Tổng</span>
              <FiChevronRight size={11} />
              <span>Gian Hàng</span>
              <FiChevronRight size={11} />
              <span>Khách</span>
            </div>
          </div>

          <button type="button" className="shipping-logout-btn" onClick={handleLogout}>
            <FiLogOut size={15} />
            <span>Đăng xuất tài khoản</span>
          </button>
        </div>
      </aside>

      <div className="shipping-main-wrap">
        <header className="shipping-topbar">
          <div className="topbar-left">
            <div className="topbar-breadcrumb">
              <span className="topbar-sys">Phân Hệ Đơn Vị Vận Chuyển</span>
              <FiChevronRight size={14} className="topbar-sep" />
              <strong className="topbar-route">{ROUTE_TITLES[currentSlug] || currentSlug.toUpperCase()}</strong>
            </div>
          </div>

          <div className="topbar-right">
            <div className="topbar-live-pill">
              <FiRadio size={13} />
              <span>Gateway :8080</span>
            </div>

            <div className="topbar-divider" />

            <div className="topbar-user">
              <span className="role-pill">{user?.role || 'SHIPPER'}</span>
              <div className="user-meta">
                <strong>{displayName}</strong>
                <small>ID #{user?.id} • @{user?.taiKhoan}</small>
              </div>
              <div className="user-avatar" aria-hidden="true">
                {getInitials(displayName)}
              </div>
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
