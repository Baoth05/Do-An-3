// src/components/Header.jsx
import { useContext, useState, useEffect, useRef } from 'react';
import { Link, useNavigate, useSearchParams, useLocation } from 'react-router-dom';
import { CartContext } from '../context/CartContext';
import { authService } from '../services/authService';
import {
  FiShoppingCart, FiSearch, FiShoppingBag,
  FiUser, FiTag, FiChevronDown, FiLogOut, FiLogIn, FiUserPlus,
  FiCreditCard, FiMessageSquare, FiBell, FiHelpCircle
} from 'react-icons/fi';

// 1. IMPORT LOGO CỦA BẠN TỪ THƯ MỤC ASSETS
import ctutLogo from '../assets/Glossy Red and White Gaming Logo.png';

import './Header.css';

const Header = ({ onSearch }) => {
  const { totalQuantity } = useContext(CartContext);
  const [searchParams] = useSearchParams();
  const [searchTerm, setSearchTerm] = useState(searchParams.get('q') || '');
  const [showUserDropdown, setShowUserDropdown] = useState(false);

  // State lưu thông báo khi chưa đăng nhập mà bấm vào giỏ hàng
  const [cartNotice, setCartNotice] = useState('');
  const noticeTimerRef = useRef(null);

  const navigate = useNavigate();
  const location = useLocation();

  const [customer, setCustomer] = useState(() => authService.getCurrentCustomer());
  const isSeller = Boolean(
    customer && (
      customer.isSeller ||
      customer.vaiTro === 'STORE_OWNER' ||
      customer.vaiTro === 'SELLER' ||
      !!localStorage.getItem(`seller_store_${customer.taiKhoan}`)
    )
  );

  useEffect(() => {
    const handleUserUpdate = () => {
      const current = authService.getCurrentCustomer();
      setCustomer(current);
      // Nếu vừa đăng nhập thì ẩn ngay thông báo nhắc đăng nhập
      if (current) {
        setCartNotice('');
      }
    };

    handleUserUpdate();

    window.addEventListener('customer-user-updated', handleUserUpdate);
    window.addEventListener('storage', handleUserUpdate);
    return () => {
      window.removeEventListener('customer-user-updated', handleUserUpdate);
      window.removeEventListener('storage', handleUserUpdate);
    };
  }, [location.pathname]);

  // Dọn dẹp bộ đếm thời gian khi Header bị hủy để tránh lỗi bộ nhớ
  useEffect(() => {
    return () => {
      if (noticeTimerRef.current) {
        clearTimeout(noticeTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const q = searchParams.get('q');
    if (q !== null) {
      setSearchTerm(q);
    }
  }, [searchParams]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (onSearch) {
      onSearch(searchTerm);
    } else {
      if (searchTerm.trim()) {
        navigate(`/?q=${encodeURIComponent(searchTerm.trim())}`);
      } else {
        navigate('/');
      }
    }
  };

  const handleCustomerLogout = () => {
    authService.logoutCustomer();
    setCustomer(null);
    setShowUserDropdown(false);
    setCartNotice('');
    navigate('/login');
  };

  // Hàm xử lý ràng buộc khi bấm vào biểu tượng giỏ hàng
  const handleCartClick = () => {
    const currentCustomer = customer || authService.getCurrentCustomer();

    if (!currentCustomer) {
      setCartNotice('Bạn phải đăng nhập');

      // Tự động ẩn thông báo sau 3.5 giây (3500ms)
      if (noticeTimerRef.current) {
        clearTimeout(noticeTimerRef.current);
      }
      noticeTimerRef.current = setTimeout(() => {
        setCartNotice('');
      }, 3500);
      return;
    }

    navigate('/cart');
  };

  const authRoutes = ['/login', '/register', '/seller/login', '/seller/register'];
  if (authRoutes.includes(location.pathname)) {
    return null;
  }

  return (
    <header className="market-header shopee-theme">
      {/* Top Navbar */}
      <div className="top-navbar">
        <div className="container nav-content-top">
          <div className="nav-left">
            <Link to="/seller" className="nav-link-top">Kênh Người Bán</Link>
            <span className="divider"></span>
            <Link to="#" className="nav-link-top">Tải ứng dụng</Link>
            <span className="divider"></span>
            <span className="nav-link-top">Kết nối</span>
          </div>

          <div className="nav-right">
            <Link to="/vouchers" className="nav-link-top" title="Khuyến mãi & Voucher">
              <FiTag size={16} /> Mã Giảm Giá
            </Link>
            {/* Đã bỏ nút Đơn Mua ở đây cho gọn */}
            <Link to="#" className="nav-link-top"><FiBell size={16} /> Thông Báo</Link>
            <Link to="#" className="nav-link-top"><FiHelpCircle size={16} /> Hỗ Trợ</Link>

            {customer ? (
              <div
                className="user-profile-wrapper"
                onMouseEnter={() => setShowUserDropdown(true)}
                onMouseLeave={() => setShowUserDropdown(false)}
              >
                <div className="user-profile-trigger">
                  <FiUser size={16} />
                  <span className="user-name-top">{customer.hoTen || customer.taiKhoan}</span>
                </div>

                {showUserDropdown && (
                  <div className="user-dropdown-menu">
                    <Link to="/profile" className="dropdown-item">Tài Khoản Của Tôi</Link>
                    <Link to="/my-orders" className="dropdown-item">Đơn Mua</Link>
                    <Link to="/profile" state={{ activeTab: 'seller' }} className="dropdown-item">
                      {isSeller ? 'Gian Hàng Của Tôi' : 'Mở Gian Hàng Bán Hàng'}
                    </Link>
                    <button
                      type="button"
                      className="dropdown-item logout-item"
                      onClick={handleCustomerLogout}
                    >
                      Đăng Xuất
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="guest-auth-actions-top">
                <Link to="/register" className="nav-link-top">Đăng Ký</Link>
                <span className="divider"></span>
                <Link to="/login" className="nav-link-top">Đăng Nhập</Link>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Main Header */}
      <div className="main-header">
        <div className="container nav-content-main">
          {/* Logo Section */}
          <Link to="/" className="market-logo">
            <div className="logo-badge">
              <img src={ctutLogo} alt="CTUT GEAR Logo" className="custom-brand-logo" />
            </div>
            <div className="logo-text">
              {/* Tách chữ GEAR để tô màu nhấn thương hiệu */}
              <h1>
                CTUT<span className="brand-highlight">GEAR</span>
              </h1>
            </div>
          </Link>

          {/* Search Box */}
          <div className="search-section">
            <form className="search-form" onSubmit={handleSearchSubmit}>
              <input
                type="text"
                placeholder="Tìm kiếm theo tên sản phẩm, mã SKU, danh mục..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
              <button type="submit" className="btn-search" title="Tìm kiếm">
                <FiSearch size={20} />
              </button>
            </form>
            <div className="search-suggestions">
              <Link to="/?q=laptop">Laptop Gaming</Link>
              <Link to="/?q=chuot">Chuột Không Dây</Link>
              <Link to="/?q=ban+phim">Bàn Phím Cơ</Link>
              <Link to="/?q=man+hinh">Màn Hình 144Hz</Link>
            </div>
          </div>

          {/* Cart */}
          <div className="cart-section">
            <button
              type="button"
              className="cart-btn"
              onClick={handleCartClick}
              title={customer ? 'Giỏ hàng đa shop' : 'Bạn phải đăng nhập để dùng giỏ hàng'}
            >
              <div className="cart-icon-wrapper">
                <FiShoppingCart size={32} />
                {/* Chỉ hiển thị số lượng sản phẩm khi ĐÃ đăng nhập */}
                {customer && totalQuantity > 0 && (
                  <span className="cart-badge">{totalQuantity}</span>
                )}
              </div>
            </button>

            {/* Khung thông báo hiện ngay dưới biểu tượng giỏ hàng khi chưa đăng nhập */}
            {cartNotice && !customer && (
              <div className="cart-auth-notice" role="alert">
                <span className="cart-auth-notice-text">{cartNotice}</span>
                <Link
                  to="/login"
                  className="cart-auth-login-link"
                  onClick={() => setCartNotice('')}
                >
                  Đăng nhập ngay
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;