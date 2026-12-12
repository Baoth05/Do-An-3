// src/pages/Seller/SellerOrders.jsx
import { useState, useEffect, useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';
import { marketplaceService } from '../../services/marketplaceService';
import {
  FiShoppingBag,
  FiTruck,
  FiCheckCircle,
  FiXCircle,
  FiClock,
  FiPackage,
  FiSearch,
  FiCheck,
  FiSend,
  FiMapPin,
  FiPhone,
  FiUser,
  FiCreditCard,
  FiRefreshCw,
  FiX,
  FiCopy,
  FiDollarSign,
  FiLoader,
  FiCalendar,
  FiLayers,
  FiShield,
} from 'react-icons/fi';
import './SellerOrders.css';

// Danh sách các tab lọc trạng thái đơn hàng
const SELLER_ORDER_TABS = [
  { id: 'ALL', label: 'Tất Cả Đơn' },
  { id: 'PENDING', label: 'Chờ Tiếp Nhận' },
  { id: 'CONFIRMED', label: 'Soạn Kho & Đóng Gói' },
  { id: 'SHIPPING', label: 'Đang Giao Bưu Tá' },
  { id: 'COMPLETED', label: 'Giao Thành Công' },
  { id: 'CANCELLED', label: 'Đã Hủy' },
];

// Ánh xạ hiển thị tiếng Việt chuẩn cho từng trạng thái đơn hàng
const ORDER_STATUS_META = {
  PENDING: { label: 'Chờ tiếp nhận', badgeClass: 'pill-pending' },
  CONFIRMED: { label: 'Đã xác nhận', badgeClass: 'pill-confirmed' },
  SHIPPING: { label: 'Đang giao hàng', badgeClass: 'pill-shipping' },
  COMPLETED: { label: 'Giao thành công', badgeClass: 'pill-completed' },
  CANCELLED: { label: 'Đã hủy', badgeClass: 'pill-cancelled' },
};

// Ánh xạ trạng thái vận chuyển
const SHIPPING_STATUS_LABELS = {
  WAITING: 'Chờ ĐVVC lấy hàng',
  PICKED_UP: 'ĐVVC đã lấy hàng từ Shop',
  DELIVERING: 'ĐVVC đang giao khách',
  DELIVERED: 'ĐVVC đã giao thành công',
};

// Danh sách đơn vị vận chuyển đối tác (có thể thêm/sửa dễ dàng)
const SHIPPING_PROVIDERS = [
  {
    code: 'GHTK',
    name: 'Giao Hàng Tiết Kiệm',
    shortTag: 'GHTK Express',
    desc: 'Phù hợp kiện hàng tiêu chuẩn, lấy hàng tận kho trong ngày.',
  },
  {
    code: 'GHN',
    name: 'Giao Hàng Nhanh',
    shortTag: 'GHN Express',
    desc: 'Tốc độ giao nội thành & liên tỉnh nhanh, hỗ trợ đối soát sớm.',
  },
  {
    code: 'VTPOST',
    name: 'Viettel Post',
    shortTag: 'Bưu Chính',
    desc: 'Mạng lưới phủ sóng toàn quốc, tối ưu tuyến huyện và vùng xa.',
  },
];

// Hàm xác định trạng thái chuẩn của đơn hàng
const getNormalizedStatus = (order) => {
  const raw = String(order?.trangThaiDonHang || 'PENDING').trim().toUpperCase();
  if (raw === 'SHIPPING' || String(order?.trangThaiGiaoHang || '').toUpperCase() === 'DELIVERING') {
    return raw === 'COMPLETED' || raw === 'CANCELLED' ? raw : 'SHIPPING';
  }
  return raw || 'PENDING';
};

// Hàm kiểm tra đơn đã thanh toán hay chưa
const isOrderPaid = (order) =>
  ['PAID', 'ĐÃ THANH TOÁN', 'SUCCESS'].includes(
    String(order?.trangThaiThanhToan || '').trim().toUpperCase()
  );

const SellerOrders = () => {
  const { storeId, currentStore } = useOutletContext();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('ALL');
  const [searchKey, setSearchKey] = useState('');
  const [alertNotice, setAlertNotice] = useState('');
  const [copiedOrderCode, setCopiedOrderCode] = useState('');
  const [updatingOrderId, setUpdatingOrderId] = useState(null);

  // Modal điều phối giao vận cho bưu tá
  const [shippingModalOpen, setShippingModalOpen] = useState(false);
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [shippingProvider, setShippingProvider] = useState('GHTK');
  const [isConfirmingShipping, setIsConfirmingShipping] = useState(false);

  const showToast = (message) => {
    setAlertNotice(message);
    setTimeout(() => setAlertNotice(''), 3500);
  };

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const data = await marketplaceService.getStoreOrders(storeId);
      setOrders(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Lỗi tải đơn hàng shop:', err);
      setOrders([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (storeId) {
      fetchOrders();
    }
  }, [storeId]);

  // Hỗ trợ bấm phím Escape để đóng modal điều phối giao vận
  useEffect(() => {
    if (!shippingModalOpen) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape' && !isConfirmingShipping) {
        setShippingModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [shippingModalOpen, isConfirmingShipping]);

  // Sao chép nhanh mã đơn hàng
  const handleCopyOrderCode = (code) => {
    if (!code) return;
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(code).catch(() => {});
    }
    setCopiedOrderCode(code);
    setTimeout(() => setCopiedOrderCode(''), 2000);
  };

  // Cập nhật trạng thái đơn hàng (CONFIRMED, COMPLETED, CANCELLED)
  const handleUpdateStatus = async (order, newStatus) => {
    if (newStatus === 'CANCELLED') {
      const confirmed = window.confirm(
        `Bạn có chắc chắn muốn hủy đơn hàng #${order.maDonHang} không? Hành động này không thể hoàn tác.`
      );
      if (!confirmed) return;
    }

    setUpdatingOrderId(order.id);
    try {
      await marketplaceService.updateStoreOrderStatus(order.id, newStatus);
      const statusLabel = ORDER_STATUS_META[newStatus]?.label || newStatus;
      showToast(`Đơn hàng #${order.maDonHang} đã chuyển sang "${statusLabel}".`);
      await fetchOrders();
    } catch (err) {
      alert('Lỗi cập nhật: ' + (err.response?.data || err.message));
    } finally {
      setUpdatingOrderId(null);
    }
  };

  // Mở modal bàn giao bưu tá
  const handleOpenShippingModal = (order) => {
    setSelectedOrder(order);
    const defaultProvider = SHIPPING_PROVIDERS.some((p) => p.code === order.donViVanChuyen)
      ? order.donViVanChuyen
      : 'GHTK';
    setShippingProvider(defaultProvider);
    setShippingModalOpen(true);
  };

  // Xác nhận bàn giao bưu tá
  const handleConfirmShipping = async () => {
    if (!selectedOrder) return;
    setIsConfirmingShipping(true);
    try {
      await marketplaceService.updateShippingStatus(selectedOrder.id, 'DELIVERING', shippingProvider);
      showToast(
        `Đã bàn giao đơn hàng #${selectedOrder.maDonHang} cho đơn vị ${shippingProvider}!`
      );
      setShippingModalOpen(false);
      setSelectedOrder(null);
      await fetchOrders();
    } catch (err) {
      alert('Lỗi điều phối giao vận: ' + (err.response?.data || err.message));
    } finally {
      setIsConfirmingShipping(false);
    }
  };

  // Tính số lượng đơn theo từng tab & các chỉ số KPI
  const { tabCounts, kpiStats } = useMemo(() => {
    const counts = {
      ALL: orders.length,
      PENDING: 0,
      CONFIRMED: 0,
      SHIPPING: 0,
      COMPLETED: 0,
      CANCELLED: 0,
    };

    let validRevenue = 0;

    for (const o of orders) {
      const status = getNormalizedStatus(o);
      if (counts[status] !== undefined) {
        counts[status] += 1;
      }
      if (status !== 'CANCELLED') {
        validRevenue += Number(o.tongThanhToan || 0);
      }
    }

    return {
      tabCounts: counts,
      kpiStats: {
        total: orders.length,
        needAction: counts.PENDING + counts.CONFIRMED,
        shipping: counts.SHIPPING,
        completed: counts.COMPLETED,
        validRevenue,
      },
    };
  }, [orders]);

  // Lọc danh sách đơn hàng theo tab và từ khóa tìm kiếm
  const filteredOrders = useMemo(() => {
    const q = searchKey.toLowerCase().trim();
    return orders.filter((o) => {
      const status = getNormalizedStatus(o);
      const matchStatus = activeTab === 'ALL' || status === activeTab;
      if (!matchStatus) return false;
      if (!q) return true;

      const items = o.chiTietDonHangs || o.danhSachHang || [];
      const matchProduct = items.some(
        (prod) =>
          String(prod.tenHangHoaSnapshot || '').toLowerCase().includes(q) ||
          String(prod.maHangHoa || '').toLowerCase().includes(q)
      );

      return (
        String(o.maDonHang || '').toLowerCase().includes(q) ||
        String(o.hoTen || '').toLowerCase().includes(q) ||
        String(o.soDienThoai || '').includes(q) ||
        matchProduct
      );
    });
  }, [orders, activeTab, searchKey]);

  return (
    <div className="seller-orders-page">
      {/* Thông báo nổi (Toast) */}
      {alertNotice && (
        <div className="so-toast-alert" role="status">
          <FiCheckCircle size={18} />
          <span>{alertNotice}</span>
          <button
            type="button"
            className="so-toast-close"
            onClick={() => setAlertNotice('')}
            aria-label="Đóng thông báo"
          >
            <FiX size={15} />
          </button>
        </div>
      )}

      {/* 1. Thanh tiêu đề trang (Executive Header đồng bộ tông cam sáng) */}
      <header className="so-page-header">
        <div className="so-header-left">
          <div className="so-header-icon-box">
            <FiPackage size={22} />
          </div>
          <div className="so-header-text">
            <div className="so-title-line">
              <h2>Quản Lý Đơn Hàng Của Gian Hàng</h2>
              <span className="so-store-chip">
                <FiShoppingBag size={12} />
                {currentStore?.tenKho || 'CTUT Gear'}
              </span>
            </div>
            <p>
              Tiếp nhận, đóng gói và điều phối bưu tá xuất kho cho các đơn hàng phát sinh tại gian hàng.
            </p>
          </div>
        </div>

        <button
          type="button"
          className="so-btn-refresh-header"
          onClick={fetchOrders}
          disabled={loading}
        >
          <FiRefreshCw size={15} className={loading ? 'so-spin' : ''} />
          <span>Làm Mới Đơn</span>
        </button>
      </header>

      {/* 2. Dãy 4 thẻ thống kê KPI */}
      <section className="so-kpi-strip" aria-label="Tổng quan đơn hàng">
        <div className="so-kpi-card">
          <div className="so-kpi-icon kpi-orange">
            <FiLayers size={19} />
          </div>
          <div className="so-kpi-info">
            <span>Tổng Đơn Hàng</span>
            <div className="so-kpi-val-row">
              <strong>{kpiStats.total}</strong>
              <small>{kpiStats.completed} hoàn thành</small>
            </div>
          </div>
        </div>

        <div className="so-kpi-card">
          <div className="so-kpi-icon kpi-amber">
            <FiClock size={19} />
          </div>
          <div className="so-kpi-info">
            <span>Cần Xử Lý / Soạn Kho</span>
            <div className="so-kpi-val-row">
              <strong>{kpiStats.needAction}</strong>
              <small>đơn đang chờ</small>
            </div>
          </div>
        </div>

        <div className="so-kpi-card">
          <div className="so-kpi-icon kpi-blue">
            <FiTruck size={19} />
          </div>
          <div className="so-kpi-info">
            <span>Đang Giao Bưu Tá</span>
            <div className="so-kpi-val-row">
              <strong>{kpiStats.shipping}</strong>
              <small>kiện đang đi</small>
            </div>
          </div>
        </div>

        <div className="so-kpi-card">
          <div className="so-kpi-icon kpi-emerald">
            <FiDollarSign size={19} />
          </div>
          <div className="so-kpi-info">
            <span>Giá Trị Đơn Hợp Lệ</span>
            <div className="so-kpi-val-row">
              <strong>{kpiStats.validRevenue.toLocaleString('vi-VN')} ₫</strong>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Thanh Tabs Trạng Thái */}
      <div className="seller-order-tabs" role="tablist">
        {SELLER_ORDER_TABS.map((tab) => {
          const count = tabCounts[tab.id] || 0;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              className={`seller-tab-btn ${activeTab === tab.id ? 'active' : ''}`}
              onClick={() => setActiveTab(tab.id)}
            >
              <span>{tab.label}</span>
              {count > 0 && <span className="tab-pill">{count}</span>}
            </button>
          );
        })}
      </div>

      {/* 4. Thanh Tìm Kiếm */}
      <div className="so-search-bar">
        <FiSearch size={16} className="so-search-icon" />
        <input
          type="text"
          placeholder="Tìm theo mã đơn hàng, tên khách hàng, số điện thoại hoặc tên sản phẩm / SKU..."
          value={searchKey}
          onChange={(e) => setSearchKey(e.target.value)}
        />
        {searchKey && (
          <button
            type="button"
            className="so-clear-search"
            onClick={() => setSearchKey('')}
            aria-label="Xóa từ khóa tìm kiếm"
          >
            <FiX size={14} />
          </button>
        )}
      </div>

      {/* 5. Danh Sách Đơn Hàng */}
      {loading ? (
        <div className="so-state-card">
          <FiLoader size={30} className="so-spin so-state-spinner" />
          <p>Đang tải danh sách đơn hàng của gian hàng...</p>
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="so-state-card">
          <div className="so-empty-icon-wrap">
            <FiShoppingBag size={30} />
          </div>
          <h3>Không có đơn hàng nào trong mục này</h3>
          <p>
            {searchKey
              ? 'Không tìm thấy đơn hàng khớp với từ khóa vừa nhập. Hãy thử từ khóa khác.'
              : 'Các đơn hàng mới của khách sẽ hiển thị ngay tại đây khi có người mua.'}
          </p>
          {(searchKey || activeTab !== 'ALL') && (
            <button
              type="button"
              className="so-btn-reset-filter"
              onClick={() => {
                setSearchKey('');
                setActiveTab('ALL');
              }}
            >
              Xem tất cả đơn hàng
            </button>
          )}
        </div>
      ) : (
        <div className="seller-orders-list">
          {filteredOrders.map((ord) => {
            const normalizedStatus = getNormalizedStatus(ord);
            const statusMeta =
              ORDER_STATUS_META[normalizedStatus] || ORDER_STATUS_META.PENDING;
            const paid = isOrderPaid(ord);
            const items = ord.chiTietDonHangs || ord.danhSachHang || [];
            const totalUnits = items.reduce((sum, p) => sum + Number(p.soLuong || 1), 0);
            const isUpdatingThis = updatingOrderId === ord.id;
            const isCopied = copiedOrderCode === ord.maDonHang;
            const shippingLabel =
              SHIPPING_STATUS_LABELS[ord.trangThaiGiaoHang] ||
              ord.trangThaiGiaoHang ||
              'Chờ ĐVVC lấy hàng';

            return (
              <article key={ord.id} className="seller-order-card">
                {/* Header thẻ đơn hàng */}
                <div className="order-card-top">
                  <div className="order-top-left">
                    <div className="order-code-wrap">
                      <span className="order-code-lg">#{ord.maDonHang}</span>
                      <button
                        type="button"
                        className={`order-copy-btn ${isCopied ? 'copied' : ''}`}
                        onClick={() => handleCopyOrderCode(ord.maDonHang)}
                        title="Sao chép mã đơn hàng"
                      >
                        {isCopied ? <FiCheck size={12} /> : <FiCopy size={12} />}
                        <span>{isCopied ? 'Đã chép' : 'Chép'}</span>
                      </button>
                    </div>

                    <span className="order-date-text">
                      <FiCalendar size={12} />
                      {ord.createdAt
                        ? new Date(ord.createdAt).toLocaleString('vi-VN')
                        : 'Vừa xong'}
                    </span>

                    {ord.maGiaoDichGoc && (
                      <span className="session-tag">Phiên gộp: {ord.maGiaoDichGoc}</span>
                    )}
                  </div>

                  <div className="status-badge-wrap">
                    <span className={`status-pill ${statusMeta.badgeClass}`}>
                      <span className="status-dot" />
                      {statusMeta.label}
                    </span>
                  </div>
                </div>

                {/* Khối thông tin Người Nhận & Vận Chuyển / Thanh Toán */}
                <div className="order-recipient-info">
                  <div className="info-panel-col">
                    <span className="label-s">Thông Tin Người Nhận</span>
                    <div className="recipient-primary-row">
                      <FiUser size={14} className="info-lead-icon" />
                      <strong>{ord.hoTen || 'Khách Hàng'}</strong>
                      {ord.soDienThoai && (
                        <span className="recipient-phone">
                          <FiPhone size={12} />
                          {ord.soDienThoai}
                        </span>
                      )}
                    </div>
                    <p className="address-text">
                      <FiMapPin size={14} className="info-lead-icon" />
                      <span>{ord.diaChiGiaoHang || 'Địa chỉ nhận hàng'}</span>
                    </p>
                  </div>

                  <div className="info-panel-col">
                    <span className="label-s">Vận Chuyển & Thanh Toán</span>
                    <div className="shipping-line">
                      <FiTruck size={14} className="info-lead-icon" />
                      <strong>{ord.donViVanChuyen || 'CTUT Express'}</strong>
                      <span className="meta-dot">•</span>
                      <span>{shippingLabel}</span>
                    </div>
                    <div className="payment-line">
                      <FiCreditCard size={14} className="info-lead-icon" />
                      <span className={`payment-status-chip ${paid ? 'paid' : 'unpaid'}`}>
                        {paid ? <FiCheckCircle size={12} /> : <FiClock size={12} />}
                        {paid ? 'Đã thanh toán' : 'Chờ thanh toán'}
                      </span>
                      <span className="payment-method-tag">
                        {ord.phuongThucThanhToan || 'COD'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Danh sách sản phẩm trong đơn */}
                <div className="order-items-section">
                  <div className="order-items-head">
                    <span>Sản phẩm trong kiện ({totalUnits} sản phẩm)</span>
                    <span className="items-head-right">Đơn giá</span>
                  </div>
                  <div className="order-items-table">
                    {items.map((prod, idx) => (
                      <div key={idx} className="item-row">
                        <div className="item-main-info">
                          <div className="item-bullet-icon">
                            <FiPackage size={14} />
                          </div>
                          <div className="item-name-col">
                            <span className="item-name">
                              {prod.tenHangHoaSnapshot || 'Sản phẩm'}
                            </span>
                            {prod.maHangHoa && (
                              <span className="item-sku">SKU: {prod.maHangHoa}</span>
                            )}
                          </div>
                        </div>
                        <span className="item-qty">×{prod.soLuong || 1}</span>
                        <span className="item-price">
                          {Number(prod.giaMuaSnapshot || 0).toLocaleString('vi-VN')} ₫
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Footer Tổng Tiền & Nút Thao Tác */}
                <div className="order-card-bottom">
                  <div className="total-amount-box">
                    <span>Tổng tiền đơn shop thu</span>
                    <strong>{Number(ord.tongThanhToan || 0).toLocaleString('vi-VN')} ₫</strong>
                  </div>

                  <div className="seller-action-buttons">
                    {/* Chờ tiếp nhận -> Tiếp nhận hoặc Hủy */}
                    {normalizedStatus === 'PENDING' && (
                      <>
                        <button
                          type="button"
                          className="btn-cancel-seller"
                          disabled={isUpdatingThis}
                          onClick={() => handleUpdateStatus(ord, 'CANCELLED')}
                        >
                          <FiXCircle size={15} />
                          <span>Hủy Đơn</span>
                        </button>
                        <button
                          type="button"
                          className="btn-confirm-order"
                          disabled={isUpdatingThis}
                          onClick={() => handleUpdateStatus(ord, 'CONFIRMED')}
                        >
                          {isUpdatingThis ? (
                            <FiLoader size={15} className="so-spin" />
                          ) : (
                            <FiCheck size={15} />
                          )}
                          <span>Tiếp Nhận & Soạn Hàng</span>
                        </button>
                      </>
                    )}

                    {/* Đã xác nhận -> Bàn giao bưu tá */}
                    {normalizedStatus === 'CONFIRMED' && (
                      <button
                        type="button"
                        className="btn-dispatch-shipping"
                        disabled={isUpdatingThis}
                        onClick={() => handleOpenShippingModal(ord)}
                      >
                        <FiSend size={15} />
                        <span>Bàn Giao Cho Bưu Tá</span>
                      </button>
                    )}

                    {/* Đang giao -> Đánh dấu giao thành công */}
                    {normalizedStatus === 'SHIPPING' && (
                      <button
                        type="button"
                        className="btn-complete-order"
                        disabled={isUpdatingThis}
                        onClick={() => handleUpdateStatus(ord, 'COMPLETED')}
                      >
                        {isUpdatingThis ? (
                          <FiLoader size={15} className="so-spin" />
                        ) : (
                          <FiCheckCircle size={15} />
                        )}
                        <span>Xác Nhận Giao Thành Công</span>
                      </button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* ==================== MODAL ĐIỀU PHỐI BƯU TÁ (CHUYÊN NGHIỆP) ==================== */}
      {shippingModalOpen && selectedOrder && (
        <div
          className="so-modal-backdrop"
          onClick={() => !isConfirmingShipping && setShippingModalOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="so-shipping-modal-title"
        >
          <div className="so-modal-dialog" onClick={(e) => e.stopPropagation()}>
            {/* Header Modal */}
            <div className="so-modal-header">
              <div className="so-modal-title-wrap">
                <div className="so-modal-icon-badge">
                  <FiTruck size={19} />
                </div>
                <div>
                  <h3 id="so-shipping-modal-title">
                    Điều Phối Bưu Tá — Đơn #{selectedOrder.maDonHang}
                  </h3>
                  <p>
                    Xác nhận xuất kho gian hàng và bàn giao kiện hàng cho đơn vị vận chuyển.
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="so-modal-close-btn"
                onClick={() => setShippingModalOpen(false)}
                disabled={isConfirmingShipping}
                aria-label="Đóng hộp thoại"
              >
                <FiX size={18} />
              </button>
            </div>

            {/* Body Modal */}
            <div className="so-modal-body">
              {/* Tóm tắt nhanh kiện hàng */}
              <div className="so-dispatch-summary">
                <div className="so-summary-row">
                  <FiUser size={14} />
                  <span>
                    Người nhận: <strong>{selectedOrder.hoTen || 'Khách Hàng'}</strong>
                    {selectedOrder.soDienThoai ? ` • ${selectedOrder.soDienThoai}` : ''}
                  </span>
                </div>
                <div className="so-summary-row">
                  <FiMapPin size={14} />
                  <span>{selectedOrder.diaChiGiaoHang || 'Địa chỉ nhận hàng'}</span>
                </div>
              </div>

              {/* Chọn đối tác vận chuyển dạng thẻ chuyên nghiệp */}
              <div className="so-provider-section">
                <label className="so-provider-label">
                  Chọn Đơn Vị Giao Vận Đối Tác <span className="so-req">*</span>
                </label>
                <div className="so-provider-list">
                  {SHIPPING_PROVIDERS.map((provider) => {
                    const isSelected = shippingProvider === provider.code;
                    return (
                      <button
                        key={provider.code}
                        type="button"
                        className={`so-provider-card ${isSelected ? 'selected' : ''}`}
                        onClick={() => setShippingProvider(provider.code)}
                      >
                        <div className="so-provider-card-head">
                          <div className="so-provider-name-wrap">
                            <strong>{provider.name}</strong>
                            <span className="so-provider-tag">{provider.shortTag}</span>
                          </div>
                          <span className={`so-radio-check ${isSelected ? 'checked' : ''}`}>
                            {isSelected && <FiCheck size={12} />}
                          </span>
                        </div>
                        <p>{provider.desc}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="so-modal-note">
                <FiShield size={14} />
                <span>
                  Sau khi xác nhận, đơn hàng sẽ tự động chuyển sang trạng thái{' '}
                  <strong>Đang Giao Bưu Tá</strong> để khách hàng theo dõi trực tiếp.
                </span>
              </div>
            </div>

            {/* Footer Modal */}
            <div className="so-modal-footer">
              <button
                type="button"
                className="so-btn-cancel"
                onClick={() => setShippingModalOpen(false)}
                disabled={isConfirmingShipping}
              >
                Hủy Bỏ
              </button>
              <button
                type="button"
                className="so-btn-submit"
                onClick={handleConfirmShipping}
                disabled={isConfirmingShipping}
              >
                {isConfirmingShipping ? (
                  <>
                    <FiLoader size={16} className="so-spin" />
                    <span>Đang Điều Phối...</span>
                  </>
                ) : (
                  <>
                    <FiSend size={15} />
                    <span>Xác Nhận Xuất Kho & Giao Bưu Tá</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SellerOrders;