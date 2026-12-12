/**
 * ==============================================================================
 * Module: SellerLayout.jsx
 * Mô tả: Khung giao diện Kênh Người Bán (Sidebar tối chuyên nghiệp + Top Navbar).
 *        Đã loại bỏ hoàn toàn emoji, sử dụng đồng bộ icon từ react-icons/fi.
 * ==============================================================================
 */
import { useState, useEffect, useMemo } from 'react';
import { Link, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { marketplaceService } from '../../services/marketplaceService';
import { authService } from '../../services/authService';
import {
  FiHome,
  FiBox,
  FiShoppingBag,
  FiStar,
  FiTag,
  FiSettings,
  FiArrowLeft,
  FiCheckCircle,
  FiAlertTriangle,
  FiFileText,
  FiLogOut,
  FiUser,
  FiShield,
  FiLock,
  FiMapPin,
  FiLayers,
  FiChevronRight,
} from 'react-icons/fi';
import './SellerLayout.css';

// Cấu trúc nhóm menu điều hướng (có thể thêm/bớt mục tại đây)
const NAV_GROUPS = [
  {
    groupLabel: 'Tổng Quan',
    items: [
      { path: '/seller', label: 'Bảng Điều Khiển', icon: FiHome, exact: true },
    ],
  },
  {
    groupLabel: 'Vận Hành & Kinh Doanh',
    items: [
      { path: '/seller/orders', label: 'Quản Lý Đơn Hàng', icon: FiShoppingBag },
      { path: '/seller/products', label: 'Hàng Hóa & Đăng Bán', icon: FiBox },
      { path: '/seller/reviews', label: 'Đánh Giá Sản Phẩm', icon: FiStar },
      { path: '/seller/contracts', label: 'Hợp Đồng Cung Ứng', icon: FiFileText },
      { path: '/seller/vouchers', label: 'Voucher Khuyến Mãi', icon: FiTag },
    ],
  },
  {
    groupLabel: 'Cấu Hình Cửa Hàng',
    items: [
      { path: '/seller/settings', label: 'Hồ Sơ Gian Hàng', icon: FiSettings },
    ],
  },
];

const SellerLayout = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const [currentSeller, setCurrentSeller] = useState(() => authService.getCurrentSeller());
  const [stores, setStores] = useState([]);
  const [currentStore, setCurrentStore] = useState(null);
  const [currentStoreId, setCurrentStoreId] = useState('');
  const [loadingStore, setLoadingStore] = useState(true);
  const [storeError, setStoreError] = useState('');

  useEffect(() => {
    const seller = authService.getCurrentSeller();

    if (!seller) {
      navigate('/seller/login', {
        state: {
          from: location,
          message: 'Vui lòng đăng nhập tài khoản Người Bán để truy cập Kênh Người Bán!',
        },
        replace: true,
      });
      return;
    }

    setCurrentSeller(seller);
  }, [navigate, location]);

  useEffect(() => {
    const resolveSellerStore = async () => {
      if (!currentSeller) return;
      setLoadingStore(true);

      try {
        const allStores = await marketplaceService.getStores();
        setStores(allStores);

        // 1. Nếu là ADMIN: cho phép chọn và kiểm tra mọi kho
        if (currentSeller.vaiTro === 'ADMIN') {
          const savedId = localStorage.getItem('seller_selected_store_id');
          const found = allStores.find((s) => s.id === Number(savedId)) || allStores[0];
          if (found) {
            setCurrentStore(found);
            setCurrentStoreId(String(found.id));
          }
          setLoadingStore(false);
          return;
        }

        // 2. Chủ cửa hàng: định vị gian hàng theo quan_ly_id trên backend
        let myStore = await marketplaceService.getStoreByManager(currentSeller.id);

        if (!myStore) {
          try {
            myStore = await marketplaceService.createStore({
              maKho: `STORE-${currentSeller.taiKhoan.toUpperCase().substring(0, 20)}`,
              tenKho: currentSeller.hoTen
                ? `Gian Hàng ${currentSeller.hoTen}`
                : `Gian Hàng ${currentSeller.taiKhoan}`,
              diaChi: currentSeller.diaChi || '',
              soDienThoai: currentSeller.soDienThoai || '',
              email: currentSeller.email || '',
              sucChuaToiDa: 1000,
              loaiHinh: 'KHO_CUA_HANG',
              moTaGianHang: `Gian hàng của ${currentSeller.hoTen || currentSeller.taiKhoan}`,
            });
          } catch (e) {
            setStoreError('Không xác định được gian hàng của bạn: ' + e.message);
            myStore = null;
          }
        }

        if (myStore && myStore.id) {
          setCurrentStore(myStore);
          setCurrentStoreId(String(myStore.id));
          localStorage.setItem(`seller_store_${currentSeller.taiKhoan}`, JSON.stringify(myStore));
          localStorage.setItem('seller_selected_store_id', String(myStore.id));
        }
      } catch (err) {
        console.warn('Lỗi định vị kho của chủ shop:', err);
      } finally {
        setLoadingStore(false);
      }
    };

    resolveSellerStore();

    const handleStoreUpdated = (e) => {
      if (e?.detail?.id) {
        setCurrentStore(e.detail);
        setCurrentStoreId(String(e.detail.id));
        if (currentSeller?.taiKhoan) {
          localStorage.setItem(`seller_store_${currentSeller.taiKhoan}`, JSON.stringify(e.detail));
        }
      } else {
        resolveSellerStore();
      }
    };

    window.addEventListener('seller-store-updated', handleStoreUpdated);
    return () => window.removeEventListener('seller-store-updated', handleStoreUpdated);
  }, [currentSeller]);

  const handleAdminStoreChange = (newId) => {
    if (currentSeller?.vaiTro !== 'ADMIN') return;
    setCurrentStoreId(newId);
    localStorage.setItem('seller_selected_store_id', newId);
    const found = stores.find((s) => s.id === Number(newId));
    setCurrentStore(found);
  };

  const handleLogoutSeller = () => {
    authService.logoutSeller();
    navigate('/seller/login');
  };

  // Xác định tiêu đề trang hiện tại để hiển thị trên Top Navbar
  const activePageTitle = useMemo(() => {
    const allItems = NAV_GROUPS.flatMap((g) => g.items);
    const matched = allItems.find((item) =>
      item.exact ? location.pathname === item.path : location.pathname.startsWith(item.path)
    );
    return matched ? matched.label : 'Kênh Người Bán';
  }, [location.pathname]);

  if (!currentSeller) {
    return (
      <div className="seller-redirecting">
        <div className="spinner"></div>
        <p>Đang kiểm tra quyền truy cập Kênh Người Bán...</p>
      </div>
    );
  }

  return (
    <div className="seller-portal-layout">
      {/* ==================== SIDEBAR CHUYÊN NGHIỆP ==================== */}
      <aside className="seller-sidebar">
        {/* Thương hiệu */}
        <div className="seller-brand">
          <div className="seller-logo-badge">
            <FiShoppingBag size={20} />
          </div>
          <div className="seller-brand-text">
            <h3>CTUT Gear</h3>
            <span>Seller Center</span>
          </div>
        </div>

        {/* Khung Thông Tin Kho Riêng */}
        <div className="seller-store-selector-box">
          <div className="selector-label-row">
            <label>
              <FiLock size={11} /> Kho Riêng Độc Lập
            </label>
            <span className="owner-verified-pill">
              <FiCheckCircle size={10} /> Chính Chủ
            </span>
          </div>

          {currentSeller.vaiTro === 'ADMIN' ? (
            <div className="admin-store-switcher">
              <span className="admin-tag">
                <FiShield size={10} /> ADMIN OVERRIDE
              </span>
              <select
                value={currentStoreId}
                onChange={(e) => handleAdminStoreChange(e.target.value)}
              >
                {stores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.tenKho} ({s.maKho})
                  </option>
                ))}
              </select>
            </div>
          ) : (
            <div className="single-owner-store-card">
              <div className="store-locked-header">
                <span className="store-icon-mini">
                  <FiLayers size={14} />
                </span>
                <h4 className="store-locked-name" title={currentStore?.tenKho}>
                  {loadingStore ? 'Đang tải kho...' : currentStore?.tenKho || 'Chưa kết nối kho'}
                </h4>
              </div>

              <div className="store-locked-meta">
                <span className="meta-chip">
                  Mã: <strong>{currentStore?.maKho || `STORE-${currentStoreId}`}</strong>
                </span>
                <span className="meta-chip">
                  ID: <strong>#{currentStoreId || '--'}</strong>
                </span>
              </div>

              <div className="store-status-indicator">
                <FiMapPin size={12} className="pin-icon" />
                <small title={currentStore?.diaChi || 'Chưa cập nhật địa chỉ'}>
                  {currentStore?.diaChi || 'Chưa cập nhật địa chỉ'}
                </small>
              </div>
            </div>
          )}
        </div>

        {/* Menu Điều Hướng Phân Nhóm */}
        <nav className="seller-nav-menu" aria-label="Điều hướng kênh người bán">
          {NAV_GROUPS.map((group) => (
            <div key={group.groupLabel} className="nav-group-section">
              <span className="nav-group-title">{group.groupLabel}</span>
              <div className="nav-group-list">
                {group.items.map((item) => {
                  const IconComponent = item.icon;
                  const isActive = item.exact
                    ? location.pathname === item.path
                    : location.pathname.startsWith(item.path);

                  return (
                    <Link
                      key={item.path}
                      to={item.path}
                      className={`seller-nav-item ${isActive ? 'active' : ''}`}
                    >
                      <span className="nav-icon">
                        <IconComponent size={17} />
                      </span>
                      <span className="nav-label">{item.label}</span>
                      {isActive && <FiChevronRight size={15} className="nav-active-arrow" />}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Footer Sidebar */}
        <div className="seller-sidebar-footer">
          <Link to="/" className="btn-back-market">
            <FiArrowLeft size={15} />
            <span>Về Sàn Mua Sắm</span>
          </Link>
        </div>
      </aside>

      {/* ==================== KHU VỰC NỘI DUNG CHÍNH ==================== */}
      <div className="seller-main-wrapper">
        {/* Top Navbar */}
        <header className="seller-top-navbar">
          <div className="navbar-left">
            <div className="navbar-breadcrumb">
              <span className="breadcrumb-root">Kênh Người Bán</span>
              <FiChevronRight size={14} className="breadcrumb-sep" />
              <strong className="breadcrumb-current">{activePageTitle}</strong>
            </div>

            <span className="store-badge-live">
              <span className="pulse-indicator"></span>
              <span>Kho hoạt động:</span>
              <strong>{currentStore?.tenKho || 'Đang kết nối'}</strong>
              {currentStore?.maKho && <span className="store-code-tag">{currentStore.maKho}</span>}
            </span>
          </div>

          <div className="navbar-right">
            <div className="seller-user-badge">
              <div className="seller-user-avatar">
                <FiUser size={15} />
              </div>
              <div className="seller-user-info">
                <strong>{currentSeller.hoTen || currentSeller.taiKhoan}</strong>
                <span>
                  {currentSeller.vaiTro === 'ADMIN' ? 'Quản trị viên' : 'Chủ gian hàng'} · ID #{currentSeller.id}
                </span>
              </div>
            </div>

            <button
              type="button"
              className="btn-seller-logout"
              onClick={handleLogoutSeller}
              title="Đăng xuất khỏi Kênh Người Bán"
            >
              <FiLogOut size={15} />
              <span>Đăng Xuất</span>
            </button>
          </div>
        </header>

        {/* Dynamic Outlet Pages */}
        <main className="seller-content-body">
          {storeError && (
            <div className="seller-error-alert" role="alert">
              <FiAlertTriangle size={18} />
              <span>{storeError}</span>
            </div>
          )}
          <Outlet
            context={{
              storeId: currentStoreId,
              currentStore,
              currentSeller,
              stores,
            }}
          />
        </main>
      </div>
    </div>
  );
};

export default SellerLayout;