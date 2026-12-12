// src/pages/Seller/SellerVouchers.jsx
import { useState, useEffect, useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';
import { marketplaceService } from '../../services/marketplaceService';
import {
  FiTag,
  FiPlus,
  FiCheckCircle,
  FiCheck,
  FiCopy,
  FiTrash2,
  FiX,
  FiPercent,
  FiLayers,
  FiSearch,
  FiShoppingBag,
  FiShuffle,
  FiRefreshCw,
  FiLoader,
  FiSliders,
  FiShield,
  FiFileText,
  FiTrendingUp,
} from 'react-icons/fi';
import './SellerVouchers.css';

// Các mức phần trăm chọn nhanh trong form tạo voucher (có thể thêm/sửa tùy ý)
const DISCOUNT_PRESETS = [5, 10, 15, 20, 30];

// Giá trị mặc định cho form tạo mới
const INITIAL_FORM_STATE = {
  maVoucher: '',
  phanTramGiam: 10,
  giamToiDa: 50000,
  donHangToiThieu: 200000,
  soLuongConLai: 50,
  moTa: '',
};

const SellerVouchers = () => {
  const { storeId, currentStore } = useOutletContext();
  const [vouchers, setVouchers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [alertNotice, setAlertNotice] = useState('');
  const [copiedCode, setCopiedCode] = useState('');

  // Bộ lọc & tìm kiếm danh sách voucher
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL'); // ALL | ACTIVE | EXHAUSTED

  const [form, setForm] = useState(INITIAL_FORM_STATE);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchVouchers = async () => {
    setLoading(true);
    try {
      const data = await marketplaceService.getStoreVouchers(storeId);
      setVouchers(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Lỗi tải voucher shop:', err);
      setVouchers([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (storeId) {
      fetchVouchers();
    }
  }, [storeId]);

  // Hỗ trợ bấm phím Escape để đóng modal nhanh
  useEffect(() => {
    if (!showCreateModal) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !isSubmitting) {
        setShowCreateModal(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showCreateModal, isSubmitting]);

  // Tính toán các chỉ số thống kê (KPI)
  const voucherStats = useMemo(() => {
    const totalCount = vouchers.length;
    const activeCount = vouchers.filter((v) => Number(v.soLuongConLai) > 0).length;
    const totalRemaining = vouchers.reduce((sum, v) => sum + Number(v.soLuongConLai || 0), 0);
    const maxDiscount = vouchers.reduce(
      (max, v) => Math.max(max, Number(v.phanTramGiam || 0)),
      0
    );
    return { totalCount, activeCount, totalRemaining, maxDiscount };
  }, [vouchers]);

  // Danh sách voucher sau khi áp dụng tìm kiếm & bộ lọc
  const filteredVouchers = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase();
    return vouchers.filter((v) => {
      const remaining = Number(v.soLuongConLai || 0);
      if (statusFilter === 'ACTIVE' && remaining <= 0) return false;
      if (statusFilter === 'EXHAUSTED' && remaining > 0) return false;
      if (!keyword) return true;
      const codeMatch = String(v.maVoucher || '').toLowerCase().includes(keyword);
      const descMatch = String(v.moTa || '').toLowerCase().includes(keyword);
      return codeMatch || descMatch;
    });
  }, [vouchers, searchTerm, statusFilter]);

  // Hàm hiển thị thông báo nổi góc trên phải
  const showToast = (message) => {
    setAlertNotice(message);
    setTimeout(() => setAlertNotice(''), 3500);
  };

  // Sao chép nhanh mã khuyến mãi vào clipboard
  const handleCopyCode = (code) => {
    if (!code) return;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopiedCode(code);
    setTimeout(() => setCopiedCode(''), 2000);
  };

  // Sinh mã khuyến mãi ngẫu nhiên lịch sự dựa trên tên gian hàng
  const handleGenerateRandomCode = () => {
    const rawPrefix = String(currentStore?.tenKho || 'SHOP')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^A-Za-z0-9]/g, '')
      .toUpperCase()
      .slice(0, 4);
    const prefix = rawPrefix || 'SALE';
    const randomSuffix = Math.random().toString(36).substring(2, 6).toUpperCase();
    const percentTag = Number(form.phanTramGiam) > 0 ? form.phanTramGiam : '';
    setForm((prev) => ({
      ...prev,
      maVoucher: `${prefix}${percentTag}${randomSuffix}`.slice(0, 12),
    }));
  };

  const handleCreateVoucher = async (e) => {
    e.preventDefault();
    const cleanCode = form.maVoucher.trim().toUpperCase().replace(/\s+/g, '');
    if (!cleanCode) {
      alert('Vui lòng nhập mã khuyến mãi hợp lệ!');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        ...form,
        cuaHangId: Number(storeId),
        maVoucher: cleanCode,
        phanTramGiam: Number(form.phanTramGiam),
        giamToiDa: Number(form.giamToiDa),
        donHangToiThieu: Number(form.donHangToiThieu),
        soLuongConLai: Number(form.soLuongConLai),
      };

      await marketplaceService.createStoreVoucher(payload);
      showToast(`Phát hành mã "${payload.maVoucher}" thành công!`);
      setShowCreateModal(false);
      setForm(INITIAL_FORM_STATE);
      await fetchVouchers();
    } catch (err) {
      alert('Lỗi tạo voucher: ' + (err.response?.data || err.message));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteVoucher = async (maVoucher) => {
    if (!window.confirm(`Bạn có chắc chắn muốn hủy phát hành mã "${maVoucher}" không?`)) return;
    try {
      await marketplaceService.deleteStoreVoucher(storeId, maVoucher);
    } catch (err) {
      alert(err.message);
      return;
    }
    setVouchers((prev) => prev.filter((item) => item.maVoucher !== maVoucher));
    showToast(`Đã hủy phát hành mã "${maVoucher}".`);
    await fetchVouchers();
  };

  // Các giá trị xem trước trực tiếp (Live Preview) trong Modal
  const previewCode = form.maVoucher.trim().toUpperCase() || 'VOUCHER10';
  const previewPercent = Number(form.phanTramGiam || 0);
  const previewMaxDiscount = Number(form.giamToiDa || 0);
  const previewMinOrder = Number(form.donHangToiThieu || 0);
  const previewQty = Number(form.soLuongConLai || 0);
  const estimatedMaxBudget = previewMaxDiscount * previewQty;

  return (
    <div className="seller-vouchers-page">
      {/* Thông báo nổi (Toast) */}
      {alertNotice && (
        <div className="sv-toast-alert" role="status">
          <FiCheckCircle size={18} />
          <span>{alertNotice}</span>
          <button
            type="button"
            className="sv-toast-close"
            onClick={() => setAlertNotice('')}
            aria-label="Đóng thông báo"
          >
            <FiX size={15} />
          </button>
        </div>
      )}

      {/* 1. Thanh tiêu đề trang (Executive Header) */}
      <header className="sv-page-header">
        <div className="sv-header-left">
          <div className="sv-header-icon-box">
            <FiTag size={22} />
          </div>
          <div className="sv-header-text">
            <div className="sv-title-line">
              <h2>Mã Giảm Giá Độc Quyền Của Gian Hàng</h2>
              {currentStore?.tenKho && (
                <span className="sv-store-chip">
                  <FiShoppingBag size={12} />
                  {currentStore.tenKho}
                </span>
              )}
            </div>
            <p>
              Thiết lập và quản lý các chương trình ưu đãi riêng nhằm tăng tỷ lệ chuyển đổi đơn hàng.
            </p>
          </div>
        </div>

        <button
          type="button"
          className="btn-add-voucher"
          onClick={() => setShowCreateModal(true)}
        >
          <FiPlus size={17} />
          <span>Tạo Mã Khuyến Mãi Mới</span>
        </button>
      </header>

      {/* 2. Dãy chỉ số thống kê KPI */}
      <section className="sv-kpi-strip" aria-label="Tổng quan mã giảm giá">
        <div className="sv-kpi-card">
          <div className="sv-kpi-icon kpi-navy">
            <FiTag size={19} />
          </div>
          <div className="sv-kpi-info">
            <span>Tổng Mã Đã Tạo</span>
            <div className="sv-kpi-val-row">
              <strong>{voucherStats.totalCount}</strong>
              <small>{voucherStats.activeCount} đang hiệu lực</small>
            </div>
          </div>
        </div>

        <div className="sv-kpi-card">
          <div className="sv-kpi-icon kpi-amber">
            <FiLayers size={19} />
          </div>
          <div className="sv-kpi-info">
            <span>Tổng Lượt Dùng Còn Lại</span>
            <div className="sv-kpi-val-row">
              <strong>{voucherStats.totalRemaining.toLocaleString('vi-VN')}</strong>
              <small>lượt khả dụng</small>
            </div>
          </div>
        </div>

        <div className="sv-kpi-card">
          <div className="sv-kpi-icon kpi-emerald">
            <FiPercent size={19} />
          </div>
          <div className="sv-kpi-info">
            <span>Mức Ưu Đãi Cao Nhất</span>
            <div className="sv-kpi-val-row">
              <strong>{voucherStats.maxDiscount}%</strong>
              <small>giảm trực tiếp</small>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Thanh công cụ tìm kiếm & lọc */}
      {vouchers.length > 0 && (
        <div className="sv-toolbar">
          <div className="sv-search-box">
            <FiSearch className="sv-search-icon" size={16} />
            <input
              type="text"
              placeholder="Tìm theo mã voucher hoặc mô tả..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {searchTerm && (
              <button
                type="button"
                className="sv-clear-search"
                onClick={() => setSearchTerm('')}
                aria-label="Xóa tìm kiếm"
              >
                <FiX size={14} />
              </button>
            )}
          </div>

          <div className="sv-toolbar-right">
            <div className="sv-filter-tabs" role="tablist">
              <button
                type="button"
                className={`sv-filter-tab ${statusFilter === 'ALL' ? 'active' : ''}`}
                onClick={() => setStatusFilter('ALL')}
              >
                Tất cả ({vouchers.length})
              </button>
              <button
                type="button"
                className={`sv-filter-tab ${statusFilter === 'ACTIVE' ? 'active' : ''}`}
                onClick={() => setStatusFilter('ACTIVE')}
              >
                Đang hoạt động ({voucherStats.activeCount})
              </button>
              <button
                type="button"
                className={`sv-filter-tab ${statusFilter === 'EXHAUSTED' ? 'active' : ''}`}
                onClick={() => setStatusFilter('EXHAUSTED')}
              >
                Hết lượt ({vouchers.length - voucherStats.activeCount})
              </button>
            </div>

            <button
              type="button"
              className="sv-btn-refresh"
              onClick={fetchVouchers}
              title="Làm mới danh sách"
              disabled={loading}
            >
              <FiRefreshCw size={15} className={loading ? 'sv-spin' : ''} />
            </button>
          </div>
        </div>
      )}

      {/* 4. Danh sách Voucher */}
      {loading ? (
        <div className="sv-state-card">
          <FiLoader size={30} className="sv-spin sv-state-spinner" />
          <p>Đang tải danh sách mã khuyến mãi của gian hàng...</p>
        </div>
      ) : vouchers.length === 0 ? (
        <div className="sv-state-card">
          <div className="sv-empty-icon-circle">
            <FiTag size={30} />
          </div>
          <h3>Gian hàng chưa có mã giảm giá nào</h3>
          <p>
            Hãy khởi tạo mã khuyến mãi đầu tiên để thu hút khách hàng và thúc đẩy giá trị đơn hàng trung bình.
          </p>
          <button
            type="button"
            className="btn-add-voucher"
            onClick={() => setShowCreateModal(true)}
          >
            <FiPlus size={17} />
            <span>Tạo Mã Đầu Tiên</span>
          </button>
        </div>
      ) : filteredVouchers.length === 0 ? (
        <div className="sv-state-card">
          <div className="sv-empty-icon-circle">
            <FiSearch size={26} />
          </div>
          <h3>Không tìm thấy mã khuyến mãi phù hợp</h3>
          <p>Thử thay đổi từ khóa tìm kiếm hoặc chuyển bộ lọc trạng thái khác.</p>
          <button
            type="button"
            className="sv-btn-secondary"
            onClick={() => {
              setSearchTerm('');
              setStatusFilter('ALL');
            }}
          >
            Đặt lại bộ lọc
          </button>
        </div>
      ) : (
        <div className="seller-vouchers-grid">
          {filteredVouchers.map((v) => {
            const remaining = Number(v.soLuongConLai || 0);
            const isExhausted = remaining <= 0;
            const isLowQuota = remaining > 0 && remaining <= 5;
            const isCopied = copiedCode === v.maVoucher;

            return (
              <article
                key={v.id || v.maVoucher}
                className={`seller-voucher-card ${isExhausted ? 'is-exhausted' : ''}`}
              >
                {/* Phần đầu thẻ: Mã code + Copy + Trạng thái + Xóa */}
                <div className="v-card-top">
                  <div className="v-code-group">
                    <span className="v-code-tag">{v.maVoucher}</span>
                    <button
                      type="button"
                      className={`v-copy-btn ${isCopied ? 'copied' : ''}`}
                      onClick={() => handleCopyCode(v.maVoucher)}
                      title="Sao chép mã"
                    >
                      {isCopied ? <FiCheck size={13} /> : <FiCopy size={13} />}
                      <span>{isCopied ? 'Đã chép' : 'Chép'}</span>
                    </button>
                  </div>

                  <div className="v-top-right-actions">
                    <span className={`v-status-pill ${isExhausted ? 'off' : 'on'}`}>
                      <span className="v-status-dot" />
                      {isExhausted ? 'Hết lượt' : 'Hiệu lực'}
                    </span>
                    <button
                      type="button"
                      className="btn-seller-del-v"
                      onClick={() => handleDeleteVoucher(v.maVoucher)}
                      title="Hủy phát hành mã này"
                      aria-label={`Hủy phát hành mã ${v.maVoucher}`}
                    >
                      <FiTrash2 size={15} />
                    </button>
                  </div>
                </div>

                {/* Phần nổi bật mức ưu đãi */}
                <div className="v-hero-offer">
                  <div className="v-percent-block">
                    <span className="v-percent-label">Giảm</span>
                    <strong className="v-percent-number">{v.phanTramGiam}%</strong>
                  </div>
                  <div className="v-cap-summary">
                    <span>Giảm tối đa</span>
                    <strong>{Number(v.giamToiDa || 0).toLocaleString('vi-VN')} ₫</strong>
                  </div>
                </div>

                <p className="v-desc">
                  {v.moTa ||
                    `Áp dụng cho đơn hàng từ ${Number(v.donHangToiThieu || 0).toLocaleString('vi-VN')} ₫ tại gian hàng.`}
                </p>

                {/* Đường nét đứt ngăn cách kiểu cuống vé */}
                <div className="v-ticket-divider" aria-hidden="true" />

                {/* Phần thông số điều kiện ở đáy thẻ */}
                <div className="v-meta-grid">
                  <div className="v-meta-item">
                    <small>Đơn Tối Thiểu</small>
                    <strong>{Number(v.donHangToiThieu || 0).toLocaleString('vi-VN')} ₫</strong>
                  </div>
                  <div className="v-meta-item align-right">
                    <small>Lượt Còn Lại</small>
                    <strong
                      className={
                        isExhausted ? 'text-danger' : isLowQuota ? 'text-warning' : ''
                      }
                    >
                      {remaining.toLocaleString('vi-VN')} lượt
                    </strong>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* ==================== MODAL TẠO VOUCHER MỚI (LỊCH LÃM & CHUYÊN NGHIỆP) ==================== */}
      {showCreateModal && (
        <div
          className="sv-modal-backdrop"
          onClick={() => !isSubmitting && setShowCreateModal(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="sv-modal-title"
        >
          <div className="sv-modal-dialog" onClick={(e) => e.stopPropagation()}>
            {/* Header Modal */}
            <div className="sv-modal-header">
              <div className="sv-modal-title-wrap">
                <div className="sv-modal-icon-badge">
                  <FiSliders size={18} />
                </div>
                <div>
                  <h3 id="sv-modal-title">Khởi Tạo Mã Khuyến Mãi Mới</h3>
                  <p>
                    Phát hành voucher độc quyền cho gian hàng{' '}
                    <strong>{currentStore?.tenKho || 'của bạn'}</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="sv-modal-close-btn"
                onClick={() => setShowCreateModal(false)}
                disabled={isSubmitting}
                aria-label="Đóng hộp thoại"
              >
                <FiX size={18} />
              </button>
            </div>

            {/* Nội dung 2 cột: Form cấu hình (trái) + Xem trước trực tiếp (phải) */}
            <form onSubmit={handleCreateVoucher} className="sv-modal-form">
              <div className="sv-modal-body-grid">
                {/* CỘT TRÁI: Nhập thông số */}
                <div className="sv-form-column">
                  {/* Mã khuyến mãi */}
                  <div className="sv-field-group">
                    <div className="sv-label-row">
                      <label htmlFor="sv-code-input">
                        Mã Khuyến Mãi <span className="sv-req">*</span>
                      </label>
                      <button
                        type="button"
                        className="sv-btn-autogen"
                        onClick={handleGenerateRandomCode}
                      >
                        <FiShuffle size={12} /> Tạo mã tự động
                      </button>
                    </div>
                    <div className="sv-input-with-icon">
                      <FiTag className="sv-field-lead-icon" size={15} />
                      <input
                        id="sv-code-input"
                        type="text"
                        required
                        maxLength={20}
                        className="sv-code-input"
                        placeholder="Ví dụ: APPLE50K, GEARSALE10..."
                        value={form.maVoucher}
                        onChange={(e) =>
                          setForm({
                            ...form,
                            maVoucher: e.target.value.toUpperCase().replace(/\s+/g, ''),
                          })
                        }
                      />
                    </div>
                    <small className="sv-field-hint">
                      Viết liền không dấu, tự động chuyển in hoa (tối đa 20 ký tự).
                    </small>
                  </div>

                  {/* Mức giảm % & Giảm tối đa */}
                  <div className="sv-form-row-2">
                    <div className="sv-field-group">
                      <label htmlFor="sv-percent-input">
                        Mức Giảm Giá <span className="sv-req">*</span>
                      </label>
                      <div className="sv-input-affix">
                        <input
                          id="sv-percent-input"
                          type="number"
                          min="1"
                          max="99"
                          required
                          value={form.phanTramGiam}
                          onChange={(e) =>
                            setForm({ ...form, phanTramGiam: e.target.value })
                          }
                        />
                        <span className="sv-affix-unit">%</span>
                      </div>
                    </div>

                    <div className="sv-field-group">
                      <label htmlFor="sv-max-discount-input">
                        Mức Giảm Tối Đa <span className="sv-req">*</span>
                      </label>
                      <div className="sv-input-affix">
                        <input
                          id="sv-max-discount-input"
                          type="number"
                          min="1000"
                          step="1000"
                          required
                          value={form.giamToiDa}
                          onChange={(e) => setForm({ ...form, giamToiDa: e.target.value })}
                        />
                        <span className="sv-affix-unit">VNĐ</span>
                      </div>
                    </div>
                  </div>

                  {/* Dãy chọn nhanh % ưu đãi */}
                  <div className="sv-preset-row">
                    <span className="sv-preset-label">Chọn nhanh mức giảm:</span>
                    <div className="sv-preset-chips">
                      {DISCOUNT_PRESETS.map((pct) => (
                        <button
                          key={pct}
                          type="button"
                          className={`sv-preset-chip ${
                            Number(form.phanTramGiam) === pct ? 'active' : ''
                          }`}
                          onClick={() => setForm({ ...form, phanTramGiam: pct })}
                        >
                          {pct}%
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Đơn tối thiểu & Số lượng */}
                  <div className="sv-form-row-2">
                    <div className="sv-field-group">
                      <label htmlFor="sv-min-order-input">
                        Đơn Hàng Tối Thiểu <span className="sv-req">*</span>
                      </label>
                      <div className="sv-input-affix">
                        <input
                          id="sv-min-order-input"
                          type="number"
                          min="0"
                          step="1000"
                          required
                          value={form.donHangToiThieu}
                          onChange={(e) =>
                            setForm({ ...form, donHangToiThieu: e.target.value })
                          }
                        />
                        <span className="sv-affix-unit">VNĐ</span>
                      </div>
                    </div>

                    <div className="sv-field-group">
                      <label htmlFor="sv-qty-input">
                        Số Lượng Lượt Dùng <span className="sv-req">*</span>
                      </label>
                      <div className="sv-input-affix">
                        <input
                          id="sv-qty-input"
                          type="number"
                          min="1"
                          required
                          value={form.soLuongConLai}
                          onChange={(e) =>
                            setForm({ ...form, soLuongConLai: e.target.value })
                          }
                        />
                        <span className="sv-affix-unit">lượt</span>
                      </div>
                    </div>
                  </div>

                  {/* Mô tả hiển thị */}
                  <div className="sv-field-group">
                    <div className="sv-label-row">
                      <label htmlFor="sv-desc-input" className="sv-label-with-icon">
                        <FiFileText size={13} /> Mô Tả Hiển Thị Cho Khách Hàng
                      </label>
                      <span className="sv-char-count">{form.moTa.length}/160</span>
                    </div>
                    <textarea
                      id="sv-desc-input"
                      rows="2"
                      maxLength={160}
                      placeholder="Ví dụ: Giảm 10% tối đa 50K cho đơn từ 200K tại Gian hàng..."
                      value={form.moTa}
                      onChange={(e) => setForm({ ...form, moTa: e.target.value })}
                    />
                  </div>
                </div>

                {/* CỘT PHẢI: Xem trước thẻ Voucher & Dự toán ngân sách */}
                <aside className="sv-preview-column">
                  <span className="sv-preview-heading">Xem Trước Hiển Thị</span>

                  {/* Thẻ Voucher phiên bản cao cấp */}
                  <div className="sv-live-ticket">
                    <div className="sv-live-ticket-top">
                      <span className="sv-live-store">
                        <FiShoppingBag size={12} />
                        {currentStore?.tenKho || 'GIAN HÀNG CHÍNH HÃNG'}
                      </span>
                      <span className="sv-live-badge">ĐỘC QUYỀN</span>
                    </div>

                    <div className="sv-live-main">
                      <span className="sv-live-discount-label">GIẢM TRỰC TIẾP</span>
                      <div className="sv-live-discount-val">{previewPercent}%</div>
                      <p className="sv-live-cap-line">
                        Tối đa <strong>{previewMaxDiscount.toLocaleString('vi-VN')} ₫</strong> • Đơn từ{' '}
                        <strong>{previewMinOrder.toLocaleString('vi-VN')} ₫</strong>
                      </p>
                    </div>

                    <div className="sv-live-ticket-divider" aria-hidden="true" />

                    <div className="sv-live-ticket-bottom">
                      <div className="sv-live-code-pill">
                        <FiTag size={12} />
                        <span>{previewCode}</span>
                      </div>
                      <span className="sv-live-quota">
                        {previewQty.toLocaleString('vi-VN')} lượt
                      </span>
                    </div>
                  </div>

                  {/* Bảng tóm tắt dự toán ngân sách */}
                  <div className="sv-budget-box">
                    <div className="sv-budget-title">
                      <FiTrendingUp size={14} />
                      <span>Dự Toán Ngân Sách Trợ Giá</span>
                    </div>
                    <div className="sv-budget-row">
                      <span>Trợ giá tối đa / đơn</span>
                      <strong>{previewMaxDiscount.toLocaleString('vi-VN')} ₫</strong>
                    </div>
                    <div className="sv-budget-row">
                      <span>Tổng lượt phát hành</span>
                      <strong>{previewQty.toLocaleString('vi-VN')} lượt</strong>
                    </div>
                    <div className="sv-budget-row total">
                      <span>Ngân sách tối đa</span>
                      <strong>{estimatedMaxBudget.toLocaleString('vi-VN')} ₫</strong>
                    </div>
                  </div>

                  <div className="sv-security-note">
                    <FiShield size={14} />
                    <span>
                      Mã sẽ có hiệu lực ngay sau khi phát hành và áp dụng riêng cho đơn hàng thuộc gian hàng này.
                    </span>
                  </div>
                </aside>
              </div>

              {/* Footer Modal */}
              <div className="sv-modal-footer">
                <button
                  type="button"
                  className="sv-btn-cancel"
                  onClick={() => setShowCreateModal(false)}
                  disabled={isSubmitting}
                >
                  Hủy Bỏ
                </button>
                <button
                  type="submit"
                  className="sv-btn-submit"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <>
                      <FiLoader size={16} className="sv-spin" />
                      <span>Đang Phát Hành...</span>
                    </>
                  ) : (
                    <>
                      <FiCheckCircle size={16} />
                      <span>Phát Hành Voucher</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default SellerVouchers;