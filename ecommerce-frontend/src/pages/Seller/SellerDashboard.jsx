/**
 * ==============================================================================
 * Module: SellerDashboard.jsx
 * Mô tả: Trang Tổng Quan Kênh Người Bán với 5 chỉ số KPI thật (ô Tổng Số Lượng
 *        Đã Bán đồng bộ trực tiếp từ dữ liệu Quản Lý Đơn Hàng) và 4 biểu đồ tương tác.
 * ==============================================================================
 */
import { useState, useEffect, useMemo } from 'react';
import { useOutletContext, Link } from 'react-router-dom';
import { marketplaceService } from '../../services/marketplaceService';
import {
  FiDollarSign,
  FiShoppingBag,
  FiBox,
  FiCheckCircle,
  FiClock,
  FiTruck,
  FiAlertTriangle,
  FiArrowRight,
  FiTrendingUp,
  FiBarChart2,
  FiPieChart,
  FiCreditCard,
  FiAward,
  FiRefreshCw,
  FiActivity,
  FiPackage,
} from 'react-icons/fi';
import './SellerDashboard.css';

// ==============================================================================
// THAM SỐ CẤU HÌNH CÓ THỂ ĐIỀU CHỈNH
// ==============================================================================
const LOW_STOCK_DEFAULT_THRESHOLD = 5; // Ngưỡng cảnh báo sắp hết hàng mặc định
const TOP_PRODUCTS_LIMIT = 5;          // Số sản phẩm hiển thị trong bảng xếp hạng bán chạy
const RECENT_ORDERS_LIMIT = 6;         // Số đơn hàng hiển thị trong bảng đơn gần đây

// true  -> Chỉ tính "Tổng Số Lượng Đã Bán" từ đơn Giao Thành Công (COMPLETED) bên Quản Lý Đơn Hàng
// false -> Tính cả đơn Đã Tiếp Nhận, Đang Giao và Giao Thành Công (loại trừ Chờ Tiếp Nhận & Đã Hủy)
const SOLD_QTY_COMPLETED_ONLY = true;

// ==============================================================================
// CÁC HÀM TIỆN ÍCH XỬ LÝ DỮ LIỆU ĐƠN HÀNG (ĐỒNG BỘ VỚI SellerOrders.jsx)
// ==============================================================================

const norm = (val) => (val === undefined || val === null ? '' : String(val).trim().toUpperCase());

const isCancelledOrder = (order) => {
  const status = norm(order?.trangThaiDonHang);
  return status === 'CANCELLED' || status === 'DA_HUY';
};

const isCompletedOrder = (order) => {
  const status = norm(order?.trangThaiDonHang);
  return status === 'COMPLETED' || status === 'HOAN_THANH';
};

const isShippingOrder = (order) => {
  // Không đếm vào "Đang giao" nếu đơn đã hoàn thành hoặc đã hủy
  if (isCompletedOrder(order) || isCancelledOrder(order)) return false;
  const status = norm(order?.trangThaiDonHang);
  const shipStatus = norm(order?.trangThaiGiaoHang);
  return status === 'SHIPPING' || status === 'DANG_GIAO' || shipStatus === 'DELIVERING';
};

const isPendingOrder = (order) => {
  const status = norm(order?.trangThaiDonHang);
  return !status || status === 'PENDING' || status === 'CHO_XAC_NHAN';
};

const isPaidOrder = (order) => {
  const payStatus = norm(order?.trangThaiThanhToan);
  return ['PAID', 'ĐÃ THANH TOÁN', 'DA_THANH_TOAN', 'SUCCESS'].includes(payStatus);
};

// Trích xuất mảng mặt hàng trong 1 đơn hàng (hỗ trợ nhiều tên trường từ API)
const getOrderLineItems = (order) => {
  if (Array.isArray(order?.chiTietDonHangs)) return order.chiTietDonHangs;
  if (Array.isArray(order?.danhSachHang)) return order.danhSachHang;
  if (Array.isArray(order?.items)) return order.items;
  if (Array.isArray(order?.orderItems)) return order.orderItems;
  if (Array.isArray(order?.chiTietDonHang)) return order.chiTietDonHang;
  return [];
};

// Tính tổng số lượng sản phẩm của 1 đơn hàng từ dữ liệu Quản Lý Đơn Hàng
const getOrderItemQuantity = (order) => {
  const items = getOrderLineItems(order);
  if (items.length > 0) {
    const qty = items.reduce((sum, item) => sum + Number(item?.soLuong ?? item?.quantity ?? 1), 0);
    return { qty, hasItemDetail: true };
  }

  // Trường hợp API gắn sẵn tổng số lượng ngay trên object đơn hàng
  const directQty = Number(order?.tongSoLuong ?? order?.soLuongSanPham ?? order?.soLuong ?? 0);
  if (directQty > 0) {
    return { qty: directQty, hasItemDetail: true };
  }

  // Nếu API getStoreOrders không kèm danh sách sản phẩm thì đếm 1 theo từng đơn
  return { qty: 1, hasItemDetail: false };
};

// Trích xuất ngày tạo đơn an toàn
const parseOrderDate = (order) => {
  const raw =
    order?.createdAt ||
    order?.ngayTao ||
    order?.ngayDatHang ||
    order?.ngayDat ||
    order?.orderDate;
  if (!raw) return null;
  const d = new Date(raw);
  return Number.isNaN(d.getTime()) ? null : d;
};

// Rút gọn trục Y doanh thu (VD: 12.500.000 -> 12.5tr)
const formatCompactVnd = (amount) => {
  const val = Number(amount) || 0;
  if (val >= 1_000_000_000) return `${(val / 1_000_000_000).toFixed(1)}tỷ`;
  if (val >= 1_000_000) return `${(val / 1_000_000).toFixed(1)}tr`;
  if (val >= 1_000) return `${Math.round(val / 1_000)}k`;
  return String(Math.round(val));
};

// Chuẩn hóa nhãn phương thức thanh toán
const getPaymentMethodInfo = (rawMethod) => {
  const code = norm(rawMethod);
  if (!code || code.includes('COD') || code.includes('TIEN_MAT')) {
    return { key: 'COD', label: 'Thanh toán khi nhận (COD)', color: '#f59e0b' };
  }
  if (code.includes('WALLET') || code.includes('VI') || code.includes('CTUT')) {
    return { key: 'WALLET', label: 'Ví CTUT Pay', color: '#ea580c' };
  }
  if (code.includes('MOMO')) {
    return { key: 'MOMO', label: 'Ví MoMo', color: '#db2777' };
  }
  if (code.includes('QR') || code.includes('BANK') || code.includes('VNPAY') || code.includes('CHUYEN')) {
    return { key: 'BANK_QR', label: 'Chuyển khoản / VietQR', color: '#2563eb' };
  }
  if (code.includes('CRYPTO')) {
    return { key: 'CRYPTO', label: 'Crypto / Web3', color: '#7c3aed' };
  }
  return { key: code, label: rawMethod, color: '#0d9488' };
};

// Định dạng nhãn trạng thái đơn hàng cho bảng
const getOrderStatusMeta = (order) => {
  if (isCompletedOrder(order)) return { label: 'Hoàn thành', cls: 'st-completed' };
  if (isCancelledOrder(order)) return { label: 'Đã hủy', cls: 'st-cancelled' };
  if (isShippingOrder(order)) return { label: 'Đang giao', cls: 'st-shipping' };
  if (isPendingOrder(order)) return { label: 'Chờ xác nhận', cls: 'st-pending' };
  return { label: 'Đang xử lý', cls: 'st-confirmed' };
};

// ==============================================================================
// COMPONENT BIỂU ĐỒ TRÒN (DONUT CHART) SVG THUẦN CÓ TƯƠNG TÁC HOVER
// ==============================================================================
const DonutChartCard = ({ title, subtitle, icon: Icon, segments, emptyText, centerUnit }) => {
  const [hoveredKey, setHoveredKey] = useState(null);

  const total = segments.reduce((sum, s) => sum + s.value, 0);
  const activeSegment = segments.find((s) => s.key === hoveredKey) || null;

  const radius = 56;
  const circumference = 2 * Math.PI * radius;

  let cumulativeLength = 0;
  const arcs = segments
    .filter((s) => s.value > 0)
    .map((seg) => {
      const ratio = total > 0 ? seg.value / total : 0;
      const arcLength = ratio * circumference;
      const offset = -cumulativeLength;
      cumulativeLength += arcLength;
      return {
        ...seg,
        percent: Math.round(ratio * 100),
        arcLength,
        offset,
      };
    });

  return (
    <div className="analytics-card">
      <div className="analytics-card-header">
        <div className="analytics-title-wrap">
          <span className="analytics-icon-box">
            <Icon size={16} />
          </span>
          <div>
            <h3>{title}</h3>
            <p>{subtitle}</p>
          </div>
        </div>
      </div>

      {total === 0 ? (
        <div className="chart-empty-state">
          <FiPieChart size={28} />
          <span>{emptyText || 'Chưa có dữ liệu thống kê.'}</span>
        </div>
      ) : (
        <div className="donut-layout">
          <div className="donut-svg-wrap">
            <svg viewBox="0 0 144 144" className="donut-svg" aria-label={title}>
              <circle
                cx="72"
                cy="72"
                r={radius}
                fill="none"
                stroke="#f1f5f9"
                strokeWidth="18"
              />
              <g transform="rotate(-90 72 72)">
                {arcs.map((arc) => {
                  const isHovered = hoveredKey === arc.key;
                  return (
                    <circle
                      key={arc.key}
                      cx="72"
                      cy="72"
                      r={radius}
                      fill="none"
                      stroke={arc.color}
                      strokeWidth={isHovered ? 22 : 18}
                      strokeDasharray={`${arc.arcLength} ${Math.max(0, circumference - arc.arcLength)}`}
                      strokeDashoffset={arc.offset}
                      className="donut-slice"
                      onMouseEnter={() => setHoveredKey(arc.key)}
                      onMouseLeave={() => setHoveredKey(null)}
                    />
                  );
                })}
              </g>
            </svg>

            <div className="donut-center-label">
              {activeSegment ? (
                <>
                  <strong>{activeSegment.value}</strong>
                  <span>
                    {Math.round((activeSegment.value / total) * 100)}% · {activeSegment.shortLabel || activeSegment.label}
                  </span>
                </>
              ) : (
                <>
                  <strong>{total}</strong>
                  <span>{centerUnit || 'Tổng số'}</span>
                </>
              )}
            </div>
          </div>

          <ul className="donut-legend-list">
            {segments.map((seg) => {
              const pct = total > 0 ? Math.round((seg.value / total) * 100) : 0;
              const isHovered = hoveredKey === seg.key;
              return (
                <li
                  key={seg.key}
                  className={`donut-legend-item ${isHovered ? 'highlighted' : ''}`}
                  onMouseEnter={() => seg.value > 0 && setHoveredKey(seg.key)}
                  onMouseLeave={() => setHoveredKey(null)}
                >
                  <span className="legend-dot" style={{ backgroundColor: seg.color }} />
                  <span className="legend-name">{seg.label}</span>
                  <strong className="legend-val">{seg.value}</strong>
                  <span className="legend-pct">{pct}%</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
};

// ==============================================================================
// COMPONENT CHÍNH: SellerDashboard
// ==============================================================================
const SellerDashboard = () => {
  const { storeId, currentStore } = useOutletContext();
  const [orders, setOrders] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [chartRange, setChartRange] = useState('7D'); // '7D' (7 ngày gần đây) | '6M' (6 tháng gần đây)
  const [hoveredBarIdx, setHoveredBarIdx] = useState(null);

  const fetchDashboardData = async () => {
    if (!storeId) return;
    setLoading(true);
    try {
      const [ordersData, invData] = await Promise.all([
        marketplaceService.getStoreOrders(storeId),
        marketplaceService.getSellerInventory(storeId),
      ]);
      setOrders(Array.isArray(ordersData) ? ordersData : []);
      setInventory(Array.isArray(invData) ? invData : []);
    } catch (err) {
      console.error('Lỗi tải dữ liệu Dashboard seller:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, [storeId]);

  // ==================== 1. TÍNH TOÁN 5 CHỈ SỐ KPI THẬT ====================
  const stats = useMemo(() => {
    const validOrders = orders.filter((o) => !isCancelledOrder(o));
    const totalRevenue = validOrders.reduce((sum, o) => sum + Number(o.tongThanhToan || 0), 0);

    const pendingOrders = orders.filter(isPendingOrder);
    const shippingOrders = orders.filter(isShippingOrder);
    const completedOrders = orders.filter(isCompletedOrder);
    const cancelledOrders = orders.filter(isCancelledOrder);

    // Lấy 100% nguồn đơn hàng từ Quản Lý Đơn Hàng (không fallback sang kho inventory)
    const soldSourceOrders = SOLD_QTY_COMPLETED_ONLY
      ? completedOrders
      : orders.filter((o) => !isCancelledOrder(o) && !isPendingOrder(o));

    let hasLineItems = false;
    let totalQuantitySold = 0;

    soldSourceOrders.forEach((order) => {
      const { qty, hasItemDetail } = getOrderItemQuantity(order);
      if (hasItemDetail) hasLineItems = true;
      totalQuantitySold += qty;
    });

    // Số đơn chưa hoàn tất (đang chờ tiếp nhận / soạn kho / đang giao)
    const inProgressCount = Math.max(0, validOrders.length - completedOrders.length);

    const publishedProds = inventory.filter((i) => i.dangBan === true);
    const lowStockProds = inventory.filter(
      (i) => Number(i.soLuongThucTe ?? 0) <= Number(i.soLuongToiThieu || LOW_STOCK_DEFAULT_THRESHOLD)
    );

    const avgOrderValue = validOrders.length > 0 ? Math.round(totalRevenue / validOrders.length) : 0;
    const paidValidCount = validOrders.filter(isPaidOrder).length;

    return {
      validOrders,
      totalRevenue,
      totalQuantitySold,
      soldSourceCount: soldSourceOrders.length,
      inProgressCount,
      hasLineItems,
      pendingCount: pendingOrders.length,
      shippingCount: shippingOrders.length,
      completedCount: completedOrders.length,
      cancelledCount: cancelledOrders.length,
      publishedCount: publishedProds.length,
      lowStockProds,
      avgOrderValue,
      paidValidCount,
    };
  }, [orders, inventory]);

  // ==================== 2. DỮ LIỆU BIỂU ĐỒ CỘT DOANH THU ====================
  const revenueSeries = useMemo(() => {
    const now = new Date();
    const buckets = [];

    if (chartRange === '7D') {
      for (let i = 6; i >= 0; i -= 1) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
          d.getDate()
        ).padStart(2, '0')}`;
        const label = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(
          2,
          '0'
        )}`;
        buckets.push({ key, label, fullLabel: `Ngày ${label}/${d.getFullYear()}`, revenue: 0, orders: 0, qty: 0 });
      }
    } else {
      for (let i = 5; i >= 0; i -= 1) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const label = `T${d.getMonth() + 1}/${String(d.getFullYear()).slice(-2)}`;
        buckets.push({
          key,
          label,
          fullLabel: `Tháng ${d.getMonth() + 1}/${d.getFullYear()}`,
          revenue: 0,
          orders: 0,
          qty: 0,
        });
      }
    }

    const bucketMap = new Map(buckets.map((b) => [b.key, b]));

    stats.validOrders.forEach((order) => {
      const d = parseOrderDate(order);
      if (!d) return;

      const key =
        chartRange === '7D'
          ? `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
              d.getDate()
            ).padStart(2, '0')}`
          : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

      const bucket = bucketMap.get(key);
      if (bucket) {
        bucket.revenue += Number(order.tongThanhToan || 0);
        bucket.orders += 1;
        const { qty } = getOrderItemQuantity(order);
        bucket.qty += qty;
      }
    });

    const maxRevenue = Math.max(...buckets.map((b) => b.revenue), 0);
    const periodRevenue = buckets.reduce((s, b) => s + b.revenue, 0);
    const periodOrders = buckets.reduce((s, b) => s + b.orders, 0);

    return { buckets, maxRevenue, periodRevenue, periodOrders };
  }, [stats.validOrders, chartRange]);

  // ==================== 3. BIỂU ĐỒ TRÒN TRẠNG THÁI ĐƠN HÀNG ====================
  const orderStatusSegments = useMemo(() => {
    const processingCount = orders.filter(
      (o) =>
        !isPendingOrder(o) &&
        !isShippingOrder(o) &&
        !isCompletedOrder(o) &&
        !isCancelledOrder(o)
    ).length;

    return [
      { key: 'COMPLETED', label: 'Hoàn thành', shortLabel: 'Hoàn thành', value: stats.completedCount, color: '#10b981' },
      { key: 'SHIPPING', label: 'Đang giao vận', shortLabel: 'Đang giao', value: stats.shippingCount, color: '#6366f1' },
      { key: 'PROCESSING', label: 'Đang xử lý', shortLabel: 'Xử lý', value: processingCount, color: '#3b82f6' },
      { key: 'PENDING', label: 'Chờ tiếp nhận', shortLabel: 'Chờ duyệt', value: stats.pendingCount, color: '#f59e0b' },
      { key: 'CANCELLED', label: 'Đã hủy', shortLabel: 'Đã hủy', value: stats.cancelledCount, color: '#ef4444' },
    ];
  }, [orders, stats]);

  // ==================== 4. BIỂU ĐỒ TRÒN PHƯƠNG THỨC THANH TOÁN ====================
  const paymentSegments = useMemo(() => {
    const methodMap = new Map();

    stats.validOrders.forEach((order) => {
      const info = getPaymentMethodInfo(order.phuongThucThanhToan);
      if (!methodMap.has(info.key)) {
        methodMap.set(info.key, {
          key: info.key,
          label: info.label,
          shortLabel: info.key,
          value: 0,
          color: info.color,
        });
      }
      methodMap.get(info.key).value += 1;
    });

    return Array.from(methodMap.values()).sort((a, b) => b.value - a.value);
  }, [stats.validOrders]);

  // ==================== 5. TOP SẢN PHẨM BÁN CHẠY ====================
  const topSellingProducts = useMemo(() => {
    const prodMap = new Map();

    // Tổng hợp từ chi tiết đơn hàng hợp lệ bên Quản Lý Đơn Hàng
    stats.validOrders.forEach((order) => {
      const items = getOrderLineItems(order);
      items.forEach((item) => {
        const key = String(item.maHangHoa || item.sku || item.sanPhamId || item.tenHangHoaSnapshot || '');
        if (!key) return;
        const name = item.tenHangHoaSnapshot || item.tenSanPham || `Sản phẩm ${key}`;
        const qty = Number(item.soLuong ?? item.quantity ?? 1);
        const rev = Number(item.giaMuaSnapshot ?? item.giaBan ?? 0) * qty;

        if (!prodMap.has(key)) {
          prodMap.set(key, { key, name, sku: item.maHangHoa || item.sku || '', qty: 0, revenue: 0 });
        }
        const entry = prodMap.get(key);
        entry.qty += qty;
        entry.revenue += rev;
      });
    });

    const sorted = Array.from(prodMap.values())
      .sort((a, b) => b.qty - a.qty || b.revenue - a.revenue)
      .slice(0, TOP_PRODUCTS_LIMIT);

    const maxQty = Math.max(...sorted.map((p) => p.qty), 1);
    return { items: sorted, maxQty };
  }, [stats.validOrders]);

  // Sắp xếp đơn hàng mới nhất lên đầu
  const recentOrders = useMemo(() => {
    return [...orders]
      .sort((a, b) => {
        const tA = parseOrderDate(a)?.getTime() || Number(a.id || 0);
        const tB = parseOrderDate(b)?.getTime() || Number(b.id || 0);
        return tB - tA;
      })
      .slice(0, RECENT_ORDERS_LIMIT);
  }, [orders]);

  return (
    <div className="seller-dashboard-page">
      {/* ==================== BANNER CHÀO MỪNG CHUYÊN NGHIỆP ==================== */}
      <section className="dashboard-welcome-banner">
        <div className="welcome-content">
          <span className="welcome-kicker">
            <FiActivity size={13} /> Trung tâm phân tích & vận hành
          </span>
          <h2>Tổng Quan Kinh Doanh — {currentStore?.tenKho || 'CTUT Gear'}</h2>
          <p>
            Theo dõi doanh thu, sản lượng bán ra, tiến độ giao vận và sức khỏe tồn kho theo thời gian thực.
          </p>
        </div>

        <div className="welcome-actions">
          <button
            type="button"
            className="btn-refresh-dashboard"
            onClick={fetchDashboardData}
            disabled={loading}
            title="Cập nhật lại số liệu mới nhất"
          >
            <FiRefreshCw size={15} className={loading ? 'spin-icon' : ''} />
            <span>Làm Mới</span>
          </button>
          <Link to="/seller/products" className="btn-go-publish">
            <FiBox size={16} />
            <span>Đăng Bán Sản Phẩm Mới</span>
          </Link>
        </div>
      </section>

      {/* ==================== 5 Ô CHỈ SỐ KPI ==================== */}
      <section className="kpi-metrics-grid">
        {/* 1. Doanh thu tích lũy */}
        <div className="kpi-card accent-emerald">
          <div className="kpi-card-top">
            <span className="kpi-label">Doanh Thu Tích Lũy</span>
            <div className="kpi-icon bg-emerald">
              <FiDollarSign size={18} />
            </div>
          </div>
          <strong className="kpi-val">{Number(stats.totalRevenue).toLocaleString('vi-VN')} đ</strong>
          <small className="kpi-sub">
            Từ <strong>{stats.validOrders.length}</strong> đơn hợp lệ · TB {stats.avgOrderValue.toLocaleString('vi-VN')} đ/đơn
          </small>
        </div>

        {/* 2. Tổng số lượng đã bán (Đồng bộ 100% từ Quản Lý Đơn Hàng) */}
        <div className="kpi-card accent-rose">
          <div className="kpi-card-top">
            <span className="kpi-label">Tổng Số Lượng Đã Bán</span>
            <div className="kpi-icon bg-rose">
              <FiTrendingUp size={18} />
            </div>
          </div>
          <strong className="kpi-val">
            {Number(stats.totalQuantitySold).toLocaleString('vi-VN')}{' '}
            <span className="kpi-unit">
              {stats.totalQuantitySold === 0 || stats.hasLineItems ? 'sản phẩm' : 'đơn'}
            </span>
          </strong>
          <small className="kpi-sub">
            {SOLD_QTY_COMPLETED_ONLY ? (
              <>
                Từ <strong>{stats.completedCount}</strong> đơn giao thành công
                {stats.inProgressCount > 0 ? ` · ${stats.inProgressCount} đơn chưa hoàn tất` : ''}
              </>
            ) : (
              <>
                Từ <strong>{stats.soldSourceCount}</strong> đơn đã tiếp nhận/hoàn tất
              </>
            )}
          </small>
        </div>

        {/* 3. Đơn chờ tiếp nhận */}
        <div className="kpi-card accent-amber">
          <div className="kpi-card-top">
            <span className="kpi-label">Đơn Chờ Tiếp Nhận</span>
            <div className="kpi-icon bg-amber">
              <FiClock size={18} />
            </div>
          </div>
          <strong className="kpi-val">
            {stats.pendingCount} <span className="kpi-unit">đơn</span>
          </strong>
          <small className="kpi-sub text-warn">Cần shop xác nhận & soạn kho</small>
        </div>

        {/* 4. Đang giao vận */}
        <div className="kpi-card accent-indigo">
          <div className="kpi-card-top">
            <span className="kpi-label">Đang Giao Vận</span>
            <div className="kpi-icon bg-indigo">
              <FiTruck size={18} />
            </div>
          </div>
          <strong className="kpi-val">
            {stats.shippingCount} <span className="kpi-unit">kiện</span>
          </strong>
          <small className="kpi-sub">{stats.completedCount} đơn đã giao thành công</small>
        </div>

        {/* 5. Sản phẩm đang mở bán */}
        <div className="kpi-card accent-blue">
          <div className="kpi-card-top">
            <span className="kpi-label">Sản Phẩm Mở Bán</span>
            <div className="kpi-icon bg-blue">
              <FiBox size={18} />
            </div>
          </div>
          <strong className="kpi-val">
            {stats.publishedCount} <span className="kpi-unit">/ {inventory.length} SKU</span>
          </strong>
          <small className="kpi-sub">Đang hiển thị trực tiếp trên sàn</small>
        </div>
      </section>

      {/* ==================== HÀNG BIỂU ĐỒ 1: CỘT DOANH THU + TRÒN TRẠNG THÁI ĐƠN ==================== */}
      <section className="charts-primary-grid">
        {/* Biểu đồ Cột: Biến Động Doanh Thu */}
        <div className="analytics-card revenue-chart-card">
          <div className="analytics-card-header">
            <div className="analytics-title-wrap">
              <span className="analytics-icon-box icon-orange">
                <FiBarChart2 size={16} />
              </span>
              <div>
                <h3>Biến Động Doanh Thu</h3>
                <p>
                  Tổng kỳ chọn:{' '}
                  <strong>{revenueSeries.periodRevenue.toLocaleString('vi-VN')} đ</strong> (
                  {revenueSeries.periodOrders} đơn hợp lệ)
                </p>
              </div>
            </div>

            <div className="chart-range-tabs" role="tablist">
              <button
                type="button"
                className={chartRange === '7D' ? 'active' : ''}
                onClick={() => setChartRange('7D')}
              >
                7 ngày qua
              </button>
              <button
                type="button"
                className={chartRange === '6M' ? 'active' : ''}
                onClick={() => setChartRange('6M')}
              >
                6 tháng qua
              </button>
            </div>
          </div>

          {loading ? (
            <div className="chart-empty-state">Đang tổng hợp biểu đồ doanh thu...</div>
          ) : (
            <div className="bar-chart-shell">
              {/* Trục tung Y */}
              <div className="bar-chart-yaxis">
                <span>{formatCompactVnd(revenueSeries.maxRevenue)}</span>
                <span>{formatCompactVnd(revenueSeries.maxRevenue * 0.66)}</span>
                <span>{formatCompactVnd(revenueSeries.maxRevenue * 0.33)}</span>
                <span>0</span>
              </div>

              {/* Khung cột & đường kẻ ngang */}
              <div className="bar-chart-plot">
                <div className="bar-chart-gridlines">
                  <span />
                  <span />
                  <span />
                  <span />
                </div>

                <div className="bar-chart-columns">
                  {revenueSeries.buckets.map((b, idx) => {
                    const heightPct =
                      revenueSeries.maxRevenue > 0
                        ? (b.revenue / revenueSeries.maxRevenue) * 100
                        : 0;
                    const isHovered = hoveredBarIdx === idx;

                    return (
                      <div
                        key={b.key}
                        className={`bar-col-item ${isHovered ? 'hovered' : ''}`}
                        onMouseEnter={() => setHoveredBarIdx(idx)}
                        onMouseLeave={() => setHoveredBarIdx(null)}
                      >
                        {/* Tooltip chi tiết khi di chuột */}
                        {isHovered && (
                          <div className="bar-tooltip">
                            <span className="tt-date">{b.fullLabel}</span>
                            <strong className="tt-rev">
                              {b.revenue.toLocaleString('vi-VN')} đ
                            </strong>
                            <small className="tt-sub">
                              {b.orders} đơn · {b.qty} sản phẩm
                            </small>
                          </div>
                        )}

                        <div className="bar-track">
                          <div
                            className={`bar-fill ${b.revenue === 0 ? 'bar-zero' : ''}`}
                            style={{
                              height: b.revenue > 0 ? `${Math.max(heightPct, 6)}%` : '3px',
                            }}
                          />
                        </div>
                        <span className="bar-xlabel">{b.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Biểu đồ Tròn 1: Cơ cấu Trạng Thái Đơn Hàng */}
        <DonutChartCard
          title="Cơ Cấu Trạng Thái Đơn Hàng"
          subtitle="Phân bổ toàn bộ đơn hàng theo tiến độ xử lý"
          icon={FiPieChart}
          segments={orderStatusSegments}
          emptyText="Gian hàng chưa có đơn hàng nào để phân tích."
          centerUnit="Tổng đơn"
        />
      </section>

      {/* ==================== HÀNG BIỂU ĐỒ 2: THANH TOÁN + TOP SẢN PHẨM BÁN CHẠY ==================== */}
      <section className="charts-secondary-grid">
        {/* Biểu đồ Tròn 2: Cơ cấu Phương Thức Thanh Toán */}
        <DonutChartCard
          title="Phương Thức Thanh Toán"
          subtitle={`Đã thanh toán trước: ${stats.paidValidCount}/${stats.validOrders.length} đơn hợp lệ`}
          icon={FiCreditCard}
          segments={paymentSegments}
          emptyText="Chưa có giao dịch thanh toán hợp lệ."
          centerUnit="Đơn hợp lệ"
        />

        {/* Biểu đồ Cột Ngang: Top 5 Sản Phẩm Bán Chạy */}
        <div className="analytics-card">
          <div className="analytics-card-header">
            <div className="analytics-title-wrap">
              <span className="analytics-icon-box icon-indigo">
                <FiAward size={16} />
              </span>
              <div>
                <h3>Top Sản Phẩm Bán Chạy</h3>
                <p>Xếp hạng theo số lượng sản phẩm đã bán thực tế</p>
              </div>
            </div>
            <Link to="/seller/products" className="link-view-all-sm">
              Kho hàng <FiArrowRight size={13} />
            </Link>
          </div>

          {topSellingProducts.items.length === 0 ? (
            <div className="chart-empty-state">
              <FiPackage size={28} />
              <span>Chưa phát sinh sản lượng bán cho từng sản phẩm.</span>
            </div>
          ) : (
            <div className="top-products-list">
              {topSellingProducts.items.map((prod, idx) => {
                const widthPct = Math.max(
                  Math.round((prod.qty / topSellingProducts.maxQty) * 100),
                  8
                );
                return (
                  <div key={prod.key} className="top-prod-row">
                    <div className="top-prod-head">
                      <div className="top-prod-title">
                        <span className={`rank-badge rank-${idx + 1}`}>{idx + 1}</span>
                        <span className="top-prod-name" title={prod.name}>
                          {prod.name}
                        </span>
                      </div>
                      <div className="top-prod-nums">
                        <strong>{prod.qty.toLocaleString('vi-VN')} đã bán</strong>
                        {prod.revenue > 0 && (
                          <span>{formatCompactVnd(prod.revenue)}đ</span>
                        )}
                      </div>
                    </div>
                    <div className="top-prod-bar-track">
                      <div
                        className="top-prod-bar-fill"
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* ==================== CẢNH BÁO TỒN KHO THẤP ==================== */}
      {stats.lowStockProds.length > 0 && (
        <section className="low-stock-alert-box">
          <div className="alert-header-row">
            <div className="alert-title">
              <FiAlertTriangle size={17} />
              <span>Cảnh báo tồn kho sắp hết ({stats.lowStockProds.length} mặt hàng)</span>
            </div>
            <Link to="/seller/contracts" className="btn-restock-link">
              Tạo Hợp Đồng Nhập Thêm <FiArrowRight size={14} />
            </Link>
          </div>
          <p>
            Các mặt hàng dưới đây đã chạm ngưỡng tồn kho an toàn. Hãy lập hợp đồng cung ứng bổ sung từ Kho Tổng để tránh gián đoạn đơn hàng.
          </p>
          <div className="low-stock-tags">
            {stats.lowStockProds.slice(0, 6).map((p) => (
              <span key={p.id} className="low-prod-pill">
                <FiBox size={12} /> {p.tenSanPham}: <strong>còn {p.soLuongThucTe}</strong>
              </span>
            ))}
          </div>
        </section>
      )}

      {/* ==================== BẢNG ĐƠN HÀNG GẦN ĐÂY ==================== */}
      <section className="recent-orders-card">
        <div className="card-header-flex">
          <div className="analytics-title-wrap">
            <span className="analytics-icon-box">
              <FiShoppingBag size={16} />
            </span>
            <div>
              <h3>Đơn Hàng Gần Đây Của Gian Hàng</h3>
              <p>Danh sách các đơn hàng mới nhất cần theo dõi và chuẩn bị xuất kho</p>
            </div>
          </div>
          <Link to="/seller/orders" className="link-view-all">
            <span>Xem Tất Cả Đơn Hàng</span>
            <FiArrowRight size={15} />
          </Link>
        </div>

        {loading ? (
          <div className="dashboard-loading">Đang tải danh sách đơn hàng...</div>
        ) : recentOrders.length === 0 ? (
          <div className="no-data-notice">Gian hàng chưa có đơn hàng nào từ khách.</div>
        ) : (
          <div className="table-responsive">
            <table className="seller-simple-table">
              <thead>
                <tr>
                  <th>Mã Đơn</th>
                  <th>Khách Hàng</th>
                  <th>Tổng Tiền</th>
                  <th>ĐVVC</th>
                  <th>Thanh Toán</th>
                  <th>Trạng Thái</th>
                  <th>Hành Động</th>
                </tr>
              </thead>
              <tbody>
                {recentOrders.map((ord) => {
                  const st = getOrderStatusMeta(ord);
                  const paid = isPaidOrder(ord);
                  return (
                    <tr key={ord.id || ord.maDonHang}>
                      <td>
                        <strong className="order-code-cell">{ord.maDonHang}</strong>
                      </td>
                      <td>
                        <div className="customer-name-cell">{ord.hoTen || 'Khách Vãng Lai'}</div>
                        <small className="text-muted">{ord.soDienThoai || '—'}</small>
                      </td>
                      <td>
                        <strong className="text-danger">
                          {Number(ord.tongThanhToan || 0).toLocaleString('vi-VN')} đ
                        </strong>
                      </td>
                      <td>
                        <span className="carrier-chip">{ord.donViVanChuyen || 'GHTK'}</span>
                      </td>
                      <td>
                        <span className={`badge-payment ${paid ? 'paid' : 'unpaid'}`}>
                          {paid ? <FiCheckCircle size={13} /> : <FiClock size={13} />}
                          <span>{paid ? 'Đã Thanh Toán' : ord.phuongThucThanhToan || 'COD'}</span>
                        </span>
                      </td>
                      <td>
                        <span className={`badge-ord-status ${st.cls}`}>{st.label}</span>
                      </td>
                      <td>
                        <Link to="/seller/orders" className="btn-detail-sm">
                          Xử Lý
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};

export default SellerDashboard;