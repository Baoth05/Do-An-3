// src/pages/VouchersPage.jsx
import { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { marketplaceService } from '../services/marketplaceService';
import {
  FiTag,
  FiCheck,
  FiCopy,
  FiGift,
  FiShoppingBag,
  FiShoppingCart,
  FiTrash2,
  FiArrowRight,
  FiCheckCircle,
  FiAlertCircle,
  FiGlobe,
  FiBookmark,
  FiSearch,
  FiClock,
  FiInbox,
  FiX
} from 'react-icons/fi';
import './VouchersPage.css';

const VouchersPage = () => {
  const [globalVouchers, setGlobalVouchers] = useState([]);
  const [storeVouchersList, setStoreVouchersList] = useState([]);
  const [savedVouchers, setSavedVouchers] = useState([]);
  const [activeTab, setActiveTab] = useState('ALL'); // ALL | STORES | SAVED
  const [searchQuery, setSearchQuery] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [copiedCode, setCopiedCode] = useState('');
  const [toast, setToast] = useState({ message: '', type: 'success' });

  // Hàm hiển thị thông báo nổi (Toast)
  const showToast = (message, type = 'success', duration = 2500) => {
    setToast({ message, type });
    setTimeout(() => {
      setToast((prev) => (prev.message === message ? { message: '', type: 'success' } : prev));
    }, duration);
  };

  // Tải dữ liệu voucher từ API
  const loadData = async () => {
    setIsLoading(true);
    try {
      const [gVouchers, sVouchers, saved] = await Promise.all([
        marketplaceService.getGlobalVouchers(),
        marketplaceService.getAllStoreVouchers(),
        marketplaceService.getUserSavedVouchers()
      ]);

      setGlobalVouchers(Array.isArray(gVouchers) ? gVouchers : []);
      setStoreVouchersList(Array.isArray(sVouchers) ? sVouchers : []);
      setSavedVouchers(Array.isArray(saved) ? saved : []);
    } catch (error) {
      console.error('Lỗi khi tải dữ liệu Voucher:', error);
      setGlobalVouchers([]);
      setStoreVouchersList([]);
      setSavedVouchers([]);
      showToast('Không thể tải danh sách voucher. Vui lòng thử lại.', 'error', 3000);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  /**
   * Hàm trích xuất thông tin cửa hàng một cách linh hoạt.
   * Tự động bắt nhiều kiểu tên trường khác nhau từ API và đối chiếu với danh sách storeVouchersList.
   */
  const resolveStoreInfo = (voucher) => {
    const rawStoreId =
      voucher.cuaHangId ??
      voucher.storeId ??
      voucher.shopId ??
      voucher.cuaHang?.id ??
      voucher.store?.id ??
      null;

    // Trích xuất tên cửa hàng trực tiếp từ object voucher
    let rawStoreName =
      voucher.tenCuaHang ||
      voucher.storeName ||
      voucher.tenGianHang ||
      voucher.shopName ||
      voucher.cuaHang?.tenCuaHang ||
      voucher.cuaHang?.ten ||
      voucher.cuaHang?.name ||
      voucher.store?.name ||
      voucher.store?.storeName ||
      '';

    // Nếu voucher (thường ở tab Đã Lưu) bị thiếu tên cửa hàng, tự tìm bù trong storeVouchersList
    if (!rawStoreName && (rawStoreId || voucher.maVoucher)) {
      const matched = storeVouchersList.find(
        (sv) =>
          sv.maVoucher === voucher.maVoucher ||
          (rawStoreId && (sv.cuaHangId === rawStoreId || sv.storeId === rawStoreId))
      );
      if (matched) {
        rawStoreName =
          matched.tenCuaHang ||
          matched.storeName ||
          matched.tenGianHang ||
          matched.shopName ||
          matched.cuaHang?.tenCuaHang ||
          matched.cuaHang?.name ||
          matched.store?.name ||
          '';
      }
    }

    const isStoreVoucher = Boolean(rawStoreId || rawStoreName);

    return {
      isStoreVoucher,
      storeId: rawStoreId,
      storeName: isStoreVoucher
        ? rawStoreName || `Gian hàng #${rawStoreId}`
        : 'Toàn Sàn CTUT GEAR',
      storeLogo:
        voucher.logoCuaHang ||
        voucher.storeLogo ||
        voucher.cuaHang?.logo ||
        voucher.store?.logo ||
        null
    };
  };

  // Định dạng ngày hết hạn nếu API có trả về
  const formatExpiryDate = (voucher) => {
    const rawDate = voucher.ngayHetHan || voucher.hanSuDung || voucher.expiryDate || voucher.endDate;
    if (!rawDate) return null;
    const date = new Date(rawDate);
    if (Number.isNaN(date.getTime())) return null;
    return date.toLocaleDateString('vi-VN');
  };

  // Xử lý lưu & sao chép mã
  const handleSaveVoucher = async (voucher) => {
    try {
      await marketplaceService.saveUserVoucher(voucher);
      const updated = await marketplaceService.getUserSavedVouchers();
      setSavedVouchers(Array.isArray(updated) ? updated : []);

      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(voucher.maVoucher);
      }
      setCopiedCode(voucher.maVoucher);
      showToast(`Đã lưu và sao chép mã "${voucher.maVoucher}" vào ví ưu đãi!`);

      setTimeout(() => {
        setCopiedCode('');
      }, 2500);
    } catch (error) {
      console.error('Lỗi khi lưu voucher:', error);
      showToast('Không thể lưu mã. Vui lòng thử lại sau.', 'error');
    }
  };

  // Xử lý bỏ lưu mã
  const handleRemoveSavedVoucher = async (code) => {
    try {
      const updated = await marketplaceService.removeUserSavedVoucher(code);
      setSavedVouchers(Array.isArray(updated) ? updated : []);
      showToast(`Đã bỏ lưu mã "${code}"`);
    } catch (error) {
      console.error('Lỗi khi bỏ lưu voucher:', error);
      showToast('Không thể bỏ lưu mã lúc này.', 'error');
    }
  };

  const isSaved = (code) => savedVouchers.some((v) => v.maVoucher === code);

  // Lọc danh sách voucher theo Tab đang chọn và Từ khóa tìm kiếm
  const displayedList = useMemo(() => {
    let baseList = globalVouchers;
    if (activeTab === 'STORES') baseList = storeVouchersList;
    if (activeTab === 'SAVED') baseList = savedVouchers;

    const keyword = searchQuery.trim().toLowerCase();
    if (!keyword) return baseList;

    return baseList.filter((v) => {
      const { storeName } = resolveStoreInfo(v);
      const code = (v.maVoucher || '').toLowerCase();
      const desc = (v.moTa || '').toLowerCase();
      return (
        code.includes(keyword) ||
        storeName.toLowerCase().includes(keyword) ||
        desc.includes(keyword)
      );
    });
  }, [activeTab, globalVouchers, storeVouchersList, savedVouchers, searchQuery]);

  return (
    <div className="vouchers-page">
      {/* Thông báo nổi (Toast) */}
      {toast.message && (
        <div className={`voucher-toast-alert ${toast.type === 'error' ? 'is-error' : ''}`}>
          {toast.type === 'error' ? <FiAlertCircle size={18} /> : <FiCheckCircle size={18} />}
          <span>{toast.message}</span>
        </div>
      )}

      <div className="vouchers-container">
        {/* Banner Header */}
        <header className="vouchers-hero">
          <div className="vouchers-hero-content">
            <div className="hero-icon-box">
              <FiGift size={28} />
            </div>
            <div className="hero-text">
              <span className="hero-eyebrow">Trung tâm ưu đãi CTUT GEAR</span>
              <h1>Kho Voucher &amp; Mã Giảm Giá</h1>
              <p>
                Thu thập mã ưu đãi độc quyền từ Toàn Sàn và các Cửa Hàng đối tác để tiết kiệm tối đa cho đơn hàng của bạn.
              </p>
            </div>
          </div>

          <div className="vouchers-hero-actions">
            <Link to="/cart" className="btn-go-cart">
              <FiShoppingCart size={18} />
              <span>Giỏ Hàng &amp; Dùng Mã</span>
              <FiArrowRight size={16} />
            </Link>
          </div>
        </header>

        {/* Thanh điều hướng Tabs + Ô tìm kiếm */}
        <div className="vouchers-toolbar">
          <div className="voucher-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'ALL'}
              className={`v-tab-btn ${activeTab === 'ALL' ? 'active' : ''}`}
              onClick={() => setActiveTab('ALL')}
            >
              <FiGlobe size={16} />
              <span>Mã Toàn Sàn</span>
              <span className="tab-count">{globalVouchers.length}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'STORES'}
              className={`v-tab-btn ${activeTab === 'STORES' ? 'active' : ''}`}
              onClick={() => setActiveTab('STORES')}
            >
              <FiShoppingBag size={16} />
              <span>Mã Gian Hàng</span>
              <span className="tab-count">{storeVouchersList.length}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeTab === 'SAVED'}
              className={`v-tab-btn ${activeTab === 'SAVED' ? 'active' : ''}`}
              onClick={() => setActiveTab('SAVED')}
            >
              <FiBookmark size={16} />
              <span>Ví Mã Đã Lưu</span>
              <span className="tab-count">{savedVouchers.length}</span>
            </button>
          </div>

          {/* Ô tìm kiếm theo mã hoặc tên cửa hàng */}
          <div className="voucher-search-box">
            <FiSearch className="search-icon" size={16} />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Tìm theo mã hoặc tên cửa hàng..."
              aria-label="Tìm kiếm voucher"
            />
            {searchQuery && (
              <button
                type="button"
                className="btn-clear-search"
                onClick={() => setSearchQuery('')}
                title="Xóa từ khóa"
              >
                <FiX size={15} />
              </button>
            )}
          </div>
        </div>

        {/* Trạng thái đang tải (Skeleton) */}
        {isLoading ? (
          <div className="vouchers-list-grid">
            {[1, 2, 3, 4].map((item) => (
              <div key={item} className="voucher-skeleton-card" />
            ))}
          </div>
        ) : displayedList.length === 0 ? (
          /* Trạng thái trống */
          <div className="empty-vouchers-card">
            <div className="empty-icon-circle">
              <FiInbox size={28} />
            </div>
            <h3>
              {searchQuery
                ? `Không tìm thấy voucher phù hợp với "${searchQuery}"`
                : activeTab === 'SAVED'
                ? 'Ví ưu đãi của bạn đang trống'
                : 'Chưa có mã giảm giá nào trong mục này'}
            </h3>
            <p>
              {searchQuery
                ? 'Hãy thử tìm với tên cửa hàng hoặc mã khác.'
                : activeTab === 'SAVED'
                ? 'Hãy khám phá tab Mã Toàn Sàn hoặc Mã Gian Hàng và bấm Lưu Mã để sử dụng khi thanh toán.'
                : 'Các chương trình ưu đãi mới sẽ sớm được cập nhật.'}
            </p>
            {searchQuery ? (
              <button className="btn-see-all-v" onClick={() => setSearchQuery('')}>
                Xóa bộ lọc tìm kiếm
              </button>
            ) : (
              activeTab !== 'ALL' && (
                <button className="btn-see-all-v" onClick={() => setActiveTab('ALL')}>
                  <FiGlobe size={15} />
                  <span>Khám Phá Mã Toàn Sàn</span>
                </button>
              )
            )}
          </div>
        ) : (
          /* Lưới thẻ Voucher */
          <div className="vouchers-list-grid">
            {displayedList.map((v) => {
              const saved = isSaved(v.maVoucher);
              const { isStoreVoucher, storeId, storeName, storeLogo } = resolveStoreInfo(v);
              const expiryText = formatExpiryDate(v);
              const maxDiscount = Number(v.giamToiDa || 50000).toLocaleString('vi-VN');
              const minOrder = Number(v.donHangToiThieu || 150000).toLocaleString('vi-VN');

              return (
                <article
                  key={v.id || `${v.maVoucher}-${storeId || 'global'}`}
                  className={`big-voucher-card ${isStoreVoucher ? 'is-store' : 'is-global'}`}
                >
                  {/* Phần cuống vé bên trái */}
                  <div className="b-voucher-left">
                    <div className="b-voucher-icon-ring">
                      {isStoreVoucher ? <FiShoppingBag size={20} /> : <FiTag size={20} />}
                    </div>
                    <span className="b-percent-label">GIẢM</span>
                    <span className="b-percent">{v.phanTramGiam}%</span>
                    <span className="b-max">Tối đa {maxDiscount}đ</span>
                  </div>

                  {/* Phần nội dung chi tiết bên phải */}
                  <div className="b-voucher-right">
                    {/* Hàng trên cùng: Hiển thị RÕ RÀNG tên cửa hàng hoặc Toàn sàn */}
                    <div className="b-issuer-row">
                      <div className={`b-issuer-badge ${isStoreVoucher ? 'badge-store' : 'badge-global'}`}>
                        {isStoreVoucher ? (
                          storeLogo ? (
                            <img src={storeLogo} alt={storeName} className="issuer-logo" />
                          ) : (
                            <FiShoppingBag size={13} />
                          )
                        ) : (
                          <FiGlobe size={13} />
                        )}
                        <span className="issuer-prefix">
                          {isStoreVoucher ? 'Cửa hàng:' : 'Áp dụng:'}
                        </span>
                        <strong className="issuer-name" title={storeName}>
                          {storeName}
                        </strong>
                      </div>

                      {saved && activeTab === 'SAVED' && (
                        <button
                          type="button"
                          className="btn-remove-v"
                          onClick={() => handleRemoveSavedVoucher(v.maVoucher)}
                          title="Bỏ lưu voucher này"
                        >
                          <FiTrash2 size={14} />
                          <span>Bỏ lưu</span>
                        </button>
                      )}
                    </div>

                    {/* Mã Voucher & Mô tả */}
                    <div className="b-main-info">
                      <div className="b-code-row">
                        <span className="b-code-badge">{v.maVoucher}</span>
                        {expiryText && (
                          <span className="b-expiry-tag">
                            <FiClock size={12} /> HSD: {expiryText}
                          </span>
                        )}
                      </div>

                      <p className="b-desc">
                        {v.moTa || `Áp dụng cho đơn hàng tối thiểu ${minOrder}đ`}
                      </p>
                    </div>

                    {/* Hàng dưới cùng: Điều kiện tối thiểu & Các nút thao tác */}
                    <div className="b-footer">
                      <span className="b-min-order">
                        Đơn tối thiểu <strong>{minOrder}đ</strong>
                      </span>

                      <div className="voucher-actions-btn-group">
                        <button
                          type="button"
                          className={`btn-copy-code ${saved ? 'is-saved' : ''}`}
                          onClick={() => handleSaveVoucher(v)}
                        >
                          {copiedCode === v.maVoucher ? (
                            <>
                              <FiCheck size={14} />
                              <span>Đã Copy</span>
                            </>
                          ) : saved ? (
                            <>
                              <FiCheck size={14} />
                              <span>Đã Lưu</span>
                            </>
                          ) : (
                            <>
                              <FiCopy size={14} />
                              <span>Lưu Mã</span>
                            </>
                          )}
                        </button>

                        <Link
                          to="/cart"
                          state={{ autoApplyCode: v.maVoucher, targetShopId: storeId }}
                          className="btn-use-now"
                        >
                          <span>Dùng Ngay</span>
                          <FiArrowRight size={14} />
                        </Link>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default VouchersPage;