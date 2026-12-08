/**
 * ==============================================================================
 * Module: MyOrders.jsx
 * Mô tả: Trang Quản lý Đơn Mua Của Khách Hàng (đã sửa lỗi DataCloneError khi
 *        chuyển sang trang Đánh Giá và đồng bộ ảnh sản phẩm thật).
 * ==============================================================================
 */
import { useState, useEffect, useContext, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { marketplaceService } from '../services/marketplaceService';
import { authService } from '../services/authService';
import { reviewService } from '../services/reviewService';
import { CartContext } from '../context/CartContext';
import {
  FiPackage,
  FiTruck,
  FiClock,
  FiCheckCircle,
  FiXCircle,
  FiAlertCircle,
  FiRotateCcw,
  FiShoppingBag,
  FiStar,
  FiSearch,
  FiCreditCard,
  FiExternalLink,
  FiBox,
  FiMessageSquare,
  FiHome,
  FiHash,
  FiChevronRight,
} from 'react-icons/fi';
import './MyOrders.css';

// ==============================================================================
// THAM SỐ CÓ THỂ ĐIỀU CHỈNH
// Tự động khớp localhost hoặc IP mạng LAN đang mở trên trình duyệt
// ==============================================================================
const resolveOrderImageBaseUrl = () => {
  const envUrl =
    import.meta?.env?.VITE_API_URL ||
    import.meta?.env?.VITE_BACKEND_URL ||
    import.meta?.env?.VITE_API_GATEWAY_URL;
  const host =
    typeof window !== 'undefined' && window.location?.hostname
      ? window.location.hostname
      : 'localhost';
  if (!envUrl) return `http://${host}:8080`;
  if (host !== 'localhost' && host !== '127.0.0.1' && envUrl.includes('localhost')) {
    return `http://${host}:8080`;
  }
  return envUrl;
};

const API_BASE_URL = resolveOrderImageBaseUrl()
  .replace(/\/api\/?$/i, '')
  .replace(/\/+$/, '');

const STATUS_TABS = [
  { id: 'ALL', label: 'Tất Cả Đơn' },
  { id: 'PENDING', label: 'Chờ Xác Nhận' },
  { id: 'CONFIRMED', label: 'Đang Xử Lý' },
  { id: 'SHIPPING', label: 'Đang Giao' },
  { id: 'COMPLETED', label: 'Hoàn Thành' },
  { id: 'CANCELLED', label: 'Đã Hủy' },
];

// ==============================================================================
// CÁC HÀM HỖ TRỢ XỬ LÝ DỮ LIỆU, HÌNH ẢNH & BỘ NHỚ LỊCH SỬ TRÌNH DUYỆT
// ==============================================================================

// Chuẩn hóa chuỗi khóa để đối chiếu ID / SKU không phân biệt hoa thường
const norm = (val) => (val === undefined || val === null ? '' : String(val).trim().toUpperCase());

// Bóc mảng dữ liệu an toàn từ phản hồi API
const unwrapList = (res) => {
  if (Array.isArray(res)) return res;
  if (Array.isArray(res?.content)) return res.content;
  if (Array.isArray(res?.data)) return res.data;
  if (Array.isArray(res?.data?.content)) return res.data.content;
  if (Array.isArray(res?.items)) return res.items;
  return [];
};

// Chuẩn hóa URL ảnh: giữ nguyên link http/https/base64, nối domain cho link tương đối
const normalizeImageUrl = (rawUrl) => {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  let url = rawUrl.trim();
  if (!url) return '';

  url = url.replace(/\\/g, '/');

  if (/^(https?:\/\/|data:image\/|blob:)/i.test(url)) {
    return url;
  }

  const cleanPath = url.startsWith('/') ? url : `/${url}`;
  return `${API_BASE_URL}${cleanPath}`;
};

// Lấy chuỗi URL hợp lệ đầu tiên từ string, mảng, object hoặc chuỗi JSON
const pickUrlFromValue = (val) => {
  if (!val) return '';

  if (typeof val === 'string') {
    const trimmed = val.trim();
    if (!trimmed) return '';

    if (trimmed.startsWith('[') || trimmed.startsWith('{')) {
      try {
        return pickUrlFromValue(JSON.parse(trimmed));
      } catch {
        // Không phải chuỗi JSON thì dùng nguyên chuỗi
      }
    }
    return trimmed;
  }

  if (Array.isArray(val)) {
    for (const entry of val) {
      const found = pickUrlFromValue(entry);
      if (found) return found;
    }
    return '';
  }

  if (typeof val === 'object') {
    const objectKeys = ['url', 'imageUrl', 'image_url', 'hinhAnh', 'duongDan', 'path', 'src'];
    for (const key of objectKeys) {
      if (typeof val[key] === 'string' && val[key].trim()) {
        return val[key].trim();
      }
    }
  }

  return '';
};

// Trích xuất URL ảnh từ chi tiết đơn hàng hoặc thông tin sản phẩm khớp được
const extractImageUrl = (item, catalogProduct) => {
  const sources = [
    item,
    item?.sanPham,
    item?.product,
    catalogProduct,
    catalogProduct?.sanPham,
  ].filter(Boolean);

  const imageFields = [
    'hinhAnhSnapshot',
    'hinhAnh',
    'anhDaiDien',
    'hinhAnhChinh',
    'hinhAnhSanPham',
    'thumbnail',
    'imageUrl',
    'image_url',
    'image',
    'img',
    'danhSachAnh',
    'images',
  ];

  for (const source of sources) {
    for (const field of imageFields) {
      const candidate = pickUrlFromValue(source[field]);
      if (candidate) {
        return normalizeImageUrl(candidate);
      }
    }
  }

  return '';
};

/**
 * Làm sạch đối tượng trước khi truyền qua navigate(..., { state })
 * giúp loại bỏ hoàn toàn Promise hoặc Function để tránh lỗi DataCloneError.
 */
const sanitizeForRouterState = (obj) => {
  try {
    return JSON.parse(
      JSON.stringify(obj, (_key, value) => {
        if (typeof value === 'function') return undefined;
        if (value && typeof value.then === 'function') return undefined;
        return value;
      })
    );
  } catch {
    return {
      id: obj?.id,
      maDonHang: obj?.maDonHang,
      cuaHangId: obj?.cuaHangId,
      tenShop: obj?.tenShop,
      tongThanhToan: obj?.tongThanhToan,
      resolvedItems: Array.isArray(obj?.resolvedItems) ? obj.resolvedItems : [],
    };
  }
};

// Component hiển thị ảnh sản phẩm thật kèm khung dự phòng nếu thiếu hoặc lỗi ảnh
const ProductThumbnail = ({ src, alt }) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [src]);

  if (!src || imgError) {
    return (
      <div className="prod-thumb-fallback" aria-label={alt}>
        <FiBox size={24} />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt || 'Sản phẩm'}
      onError={() => setImgError(true)}
      loading="lazy"
    />
  );
};

// ==============================================================================
// COMPONENT CHÍNH: MyOrders
// ==============================================================================
const MyOrders = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [cancellingId, setCancellingId] = useState(null);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);
  const [selectedOrderToCancel, setSelectedOrderToCancel] = useState(null);
  const [alertNotice, setAlertNotice] = useState('');

  const { addToCart } = useContext(CartContext);
  const navigate = useNavigate();

  /**
   * Đối chiếu danh sách đơn hàng với dữ liệu sản phẩm, gian hàng và trạng thái đánh giá thật.
   */
  const enrichOrdersWithCatalog = async (rawOrders) => {
    if (!Array.isArray(rawOrders) || rawOrders.length === 0) return [];

    // 1. Tải song song danh mục sản phẩm gốc, sản phẩm đang bán và danh sách gian hàng
    const [masterRes, marketRes, storesRes] = await Promise.allSettled([
      typeof marketplaceService.getMasterProducts === 'function'
        ? marketplaceService.getMasterProducts()
        : Promise.resolve([]),
      typeof marketplaceService.getMarketplaceProducts === 'function'
        ? marketplaceService.getMarketplaceProducts()
        : Promise.resolve([]),
      typeof marketplaceService.getStores === 'function'
        ? marketplaceService.getStores()
        : Promise.resolve([]),
    ]);

    const masterList = masterRes.status === 'fulfilled' ? unwrapList(masterRes.value) : [];
    const marketList = marketRes.status === 'fulfilled' ? unwrapList(marketRes.value) : [];
    const storesList = storesRes.status === 'fulfilled' ? unwrapList(storesRes.value) : [];

    // 2. Tạo bảng tra cứu nhanh theo ID, SKU và Tên sản phẩm
    const productById = new Map();
    const productBySku = new Map();
    const productByName = new Map();

    const registerProduct = (p) => {
      if (!p || typeof p !== 'object') return;

      const pid = p.sanPhamId ?? p.id;
      const sku = p.sku || p.maHangHoa || p.maSanPham;
      const name = p.tenSanPham || p.tenHangHoa || p.name;

      const existing =
        (sku && productBySku.get(norm(sku))) ||
        (pid !== undefined && productById.get(norm(pid))) ||
        (name && productByName.get(norm(name))) ||
        {};

      const merged = {
        ...existing,
        ...p,
        id: p.sanPhamId || existing.id || p.id,
        sanPhamId: p.sanPhamId || existing.sanPhamId || p.id,
        hinhAnh: extractImageUrl(p, existing) || existing.hinhAnh || p.hinhAnh || '',
      };

      if (pid !== undefined && pid !== null) productById.set(norm(pid), merged);
      if (p.id !== undefined && p.id !== null) productById.set(norm(p.id), merged);
      if (sku) productBySku.set(norm(sku), merged);
      if (name) productByName.set(norm(name), merged);
    };

    masterList.forEach(registerProduct);
    marketList.forEach(registerProduct);

    // 3. Tải thêm sản phẩm của từng gian hàng nếu trong đơn có mặt hàng chưa khớp được
    const hasUnmatchedItems = rawOrders.some((order) =>
      (order.chiTietDonHangs || order.danhSachHang || []).some((item) => {
        const skuKey = norm(item.maHangHoa || item.sku);
        const nameKey = norm(item.tenHangHoaSnapshot || item.tenSanPham);
        const idKey = norm(item.sanPhamId);
        return (
          (!skuKey || !productBySku.has(skuKey)) &&
          (!nameKey || !productByName.has(nameKey)) &&
          (!idKey || !productById.has(idKey))
        );
      })
    );

    if (hasUnmatchedItems && typeof marketplaceService.getProductsByStore === 'function') {
      const storeIds = [
        ...new Set(rawOrders.map((o) => o.cuaHangId).filter((id) => id !== undefined && id !== null)),
      ];
      const storeProdResults = await Promise.allSettled(
        storeIds.map((sid) => marketplaceService.getProductsByStore(sid))
      );
      storeProdResults.forEach((res) => {
        if (res.status === 'fulfilled') {
          unwrapList(res.value).forEach(registerProduct);
        }
      });
    }

    // 4. Lập bản đồ tra cứu Gian hàng
    const storeById = new Map();
    storesList.forEach((s) => {
      const sid = s?.id ?? s?.cuaHangId ?? s?.khoHangId;
      if (sid !== undefined) storeById.set(norm(sid), s);
    });

    const missingStoreIds = [
      ...new Set(
        rawOrders
          .map((o) => o.cuaHangId)
          .filter((id) => id !== undefined && id !== null && !storeById.has(norm(id)))
      ),
    ];

    if (missingStoreIds.length > 0 && typeof marketplaceService.getStoreById === 'function') {
      await Promise.allSettled(
        missingStoreIds.map(async (sid) => {
          const storeData = await marketplaceService.getStoreById(sid);
          if (storeData) storeById.set(norm(sid), storeData);
        })
      );
    }

    // 5. Gắn ảnh thật, ID sản phẩm, tên shop và chờ lấy danh sách đánh giá (await)
    return await Promise.all(
      rawOrders.map(async (order) => {
        const rawItems = order.chiTietDonHangs || order.danhSachHang || [];
        let fallbackStoreNameFromProduct = '';

        const resolvedItems = rawItems.map((item) => {
          const matchedProduct =
            productBySku.get(norm(item.maHangHoa || item.sku)) ||
            productById.get(norm(item.sanPhamId)) ||
            productByName.get(norm(item.tenHangHoaSnapshot || item.tenSanPham));

          if (!fallbackStoreNameFromProduct) {
            fallbackStoreNameFromProduct =
              matchedProduct?.tenGianHang ||
              matchedProduct?.tenCuaHang ||
              matchedProduct?.tenShop ||
              matchedProduct?.tenKho ||
              '';
          }

          const resolvedProductId =
            matchedProduct?.sanPhamId || matchedProduct?.id || item.sanPhamId || null;

          const resolvedName =
            item.tenHangHoaSnapshot ||
            matchedProduct?.tenSanPham ||
            matchedProduct?.tenHangHoa ||
            'Sản phẩm chính hãng CTUT';

          const resolvedSku =
            item.maHangHoa || matchedProduct?.sku || matchedProduct?.maHangHoa || 'Đang cập nhật';

          const resolvedImage = extractImageUrl(item, matchedProduct);

          return {
            ...item,
            sanPhamId: resolvedProductId,
            tenHangHoaSnapshot: resolvedName,
            maHangHoa: resolvedSku,
            resolvedImage,
            thuongHieu: matchedProduct?.thuongHieu || matchedProduct?.brand || '',
            danhMuc: matchedProduct?.tenDanhMuc || matchedProduct?.danhMuc || '',
          };
        });

        const matchedStore = storeById.get(norm(order.cuaHangId));
        const resolvedStoreName =
          matchedStore?.tenGianHang ||
          matchedStore?.tenCuaHang ||
          matchedStore?.tenShop ||
          matchedStore?.tenKho ||
          matchedStore?.name ||
          (order.tenShop && !order.tenShop.startsWith('Gian Hàng Shop #') ? order.tenShop : '') ||
          order.tenCuaHang ||
          fallbackStoreNameFromProduct ||
          `Gian Hàng #${order.cuaHangId || 1}`;

        // ĐÃ SỬA: Dùng await để nhận mảng đánh giá thật, tránh lưu nhầm Promise vào order
        let orderReviews = [];
        try {
          if (typeof reviewService?.getReviewsByOrder === 'function') {
            const rawReviews = await reviewService.getReviewsByOrder(order.id, order.maDonHang);
            orderReviews = Array.isArray(rawReviews) ? rawReviews : [];
          }
        } catch (revErr) {
          console.warn('[MyOrders] Không tải được danh sách đánh giá:', revErr);
          orderReviews = [];
        }

        return {
          ...order,
          tenShop: resolvedStoreName,
          resolvedItems,
          isReviewed: orderReviews.length > 0,
          orderReviews,
        };
      })
    );
  };

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const currentCustomer = authService.getCurrentCustomer();
      const data = await marketplaceService.getUserOrders(currentCustomer?.id);
      const enriched = await enrichOrdersWithCatalog(unwrapList(data));
      setOrders(enriched);
    } catch (e) {
      console.error('Lỗi tải danh sách đơn hàng:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchOrders();
  }, []);

  const handleOpenCancelModal = (order) => {
    setSelectedOrderToCancel(order);
    setCancelModalOpen(true);
  };

  const handleConfirmCancel = async () => {
    if (!selectedOrderToCancel) return;
    setCancellingId(selectedOrderToCancel.id);
    try {
      await marketplaceService.cancelOrder(selectedOrderToCancel.id);
      setAlertNotice(`Đã hủy thành công đơn hàng #${selectedOrderToCancel.maDonHang}`);
      setCancelModalOpen(false);
      setSelectedOrderToCancel(null);
      await fetchOrders();
    } catch (err) {
      alert('Không thể hủy đơn hàng: ' + (err.message || 'Vui lòng thử lại'));
    } finally {
      setCancellingId(null);
      setTimeout(() => setAlertNotice(''), 3500);
    }
  };

  const handleReorder = (order) => {
    const orderItems = order.resolvedItems || order.chiTietDonHangs || order.danhSachHang || [];
    if (orderItems.length > 0) {
      orderItems.forEach((item) => {
        addToCart(
          {
            id: item.sanPhamId,
            sanPhamId: item.sanPhamId,
            sku: item.maHangHoa,
            tenSanPham: item.tenHangHoaSnapshot,
            hinhAnh: item.resolvedImage,
            giaBanHienTai: item.giaMuaSnapshot,
            khoHangId: order.cuaHangId,
            tenShop: order.tenShop,
          },
          item.soLuong || 1
        );
      });
      navigate('/cart');
    }
  };

  // ĐÃ SỬA: Làm sạch object order trước khi truyền qua state của React Router
  const handleGoToReview = (order) => {
    const orderKey = order.id || order.maDonHang;
    if (!orderKey) {
      alert('Không tìm thấy mã đơn hàng để đánh giá!');
      return;
    }

    const cleanOrder = sanitizeForRouterState(order);
    navigate(`/orders/${encodeURIComponent(orderKey)}/review`, {
      state: { order: cleanOrder },
    });
  };

  const isOrderPaid = (order) => {
    const status = norm(order?.trangThaiThanhToan);
    return ['PAID', 'ĐÃ THANH TOÁN', 'SUCCESS'].includes(status);
  };

  const isOrderCompleted = (order) => {
    const status = norm(order?.trangThaiDonHang);
    return ['COMPLETED', 'HOAN_THANH'].includes(status);
  };

  const matchesTab = (order, tabId) => {
    const status = norm(order?.trangThaiDonHang);
    const shipStatus = norm(order?.trangThaiGiaoHang);
    if (tabId === 'ALL') return true;
    if (tabId === 'SHIPPING') {
      return status === 'SHIPPING' || status === 'DANG_GIAO' || shipStatus === 'DELIVERING';
    }
    if (tabId === 'COMPLETED') {
      return status === 'COMPLETED' || status === 'HOAN_THANH';
    }
    if (tabId === 'CANCELLED') {
      return status === 'CANCELLED' || status === 'DA_HUY';
    }
    return status === tabId;
  };

  const filteredOrders = useMemo(() => {
    const keyword = searchTerm.trim().toLowerCase();
    return orders.filter((order) => {
      if (!matchesTab(order, activeTab)) return false;
      if (!keyword) return true;

      const matchCode = String(order.maDonHang || '').toLowerCase().includes(keyword);
      const matchShop = String(order.tenShop || '').toLowerCase().includes(keyword);
      const matchItem = (order.resolvedItems || []).some(
        (it) =>
          String(it.tenHangHoaSnapshot || '').toLowerCase().includes(keyword) ||
          String(it.maHangHoa || '').toLowerCase().includes(keyword)
      );
      return matchCode || matchShop || matchItem;
    });
  }, [orders, activeTab, searchTerm]);

  const orderStats = useMemo(() => {
    return {
      total: orders.length,
      shipping: orders.filter((o) => matchesTab(o, 'SHIPPING')).length,
      completed: orders.filter((o) => matchesTab(o, 'COMPLETED')).length,
    };
  }, [orders]);

  const getStatusBadge = (status) => {
    switch (norm(status)) {
      case 'PENDING':
        return (
          <span className="status-badge badge-pending">
            <FiClock size={14} /> Chờ xác nhận
          </span>
        );
      case 'CONFIRMED':
        return (
          <span className="status-badge badge-confirmed">
            <FiPackage size={14} /> Đang chuẩn bị hàng
          </span>
        );
      case 'SHIPPING':
      case 'DELIVERING':
      case 'DANG_GIAO':
        return (
          <span className="status-badge badge-shipping">
            <FiTruck size={14} /> Đang vận chuyển
          </span>
        );
      case 'COMPLETED':
      case 'HOAN_THANH':
        return (
          <span className="status-badge badge-completed">
            <FiCheckCircle size={14} /> Giao thành công
          </span>
        );
      case 'CANCELLED':
      case 'DA_HUY':
        return (
          <span className="status-badge badge-cancelled">
            <FiXCircle size={14} /> Đã hủy
          </span>
        );
      default:
        return (
          <span className="status-badge badge-pending">
            <FiClock size={14} /> {status || 'Đang xử lý'}
          </span>
        );
    }
  };

  return (
    <div className="my-orders-page">
      <div className="container">
        {/* Thông báo thao tác */}
        {alertNotice && (
          <div className="orders-toast-alert">
            <FiCheckCircle size={18} />
            <span>{alertNotice}</span>
          </div>
        )}

        {/* Header tổng quan */}
        <div className="orders-hero-card">
          <div className="orders-header-top">
            <div className="orders-title-wrap">
              <div className="orders-main-icon-box">
                <FiPackage size={26} />
              </div>
              <div>
                <h2>Đơn Mua Của Tôi</h2>
                <p>Theo dõi tiến độ vận chuyển, quản lý đơn hàng và đánh giá sản phẩm tại CTUT Gear</p>
              </div>
            </div>
            <Link to="/" className="btn-continue-shopping-top">
              <FiShoppingBag size={16} />
              <span>Tiếp Tục Mua Sắm</span>
            </Link>
          </div>

          {/* Thanh thống kê nhanh & tìm kiếm */}
          <div className="orders-toolbar-row">
            <div className="orders-kpi-strip">
              <div className="kpi-chip">
                <span className="kpi-label">Tổng đơn hàng</span>
                <strong className="kpi-value">{orderStats.total}</strong>
              </div>
              <div className="kpi-chip">
                <span className="kpi-label">Đang giao</span>
                <strong className="kpi-value kpi-indigo">{orderStats.shipping}</strong>
              </div>
              <div className="kpi-chip">
                <span className="kpi-label">Hoàn thành</span>
                <strong className="kpi-value kpi-emerald">{orderStats.completed}</strong>
              </div>
            </div>

            <div className="orders-search-box">
              <FiSearch className="search-icon" size={16} />
              <input
                type="text"
                placeholder="Tìm theo mã đơn, tên sản phẩm, SKU hoặc tên shop..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>
        </div>

        {/* Thanh Tabs lọc trạng thái */}
        <div className="status-tabs-bar">
          {STATUS_TABS.map((tab) => {
            const count = orders.filter((o) => matchesTab(o, tab.id)).length;
            return (
              <button
                key={tab.id}
                type="button"
                className={`tab-item-btn ${activeTab === tab.id ? 'active' : ''}`}
                onClick={() => setActiveTab(tab.id)}
              >
                <span>{tab.label}</span>
                {count > 0 && <span className="tab-count-pill">{count}</span>}
              </button>
            );
          })}
        </div>

        {/* Danh sách đơn hàng */}
        {loading ? (
          <div className="orders-loading-card">
            <div className="spinner"></div>
            <p>Đang đồng bộ thông tin đơn hàng và gian hàng...</p>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="orders-empty-state">
            <div className="empty-icon-circle">
              <FiShoppingBag size={36} />
            </div>
            <h3>Không tìm thấy đơn hàng phù hợp</h3>
            <p>
              {searchTerm
                ? `Không có đơn hàng nào khớp với từ khóa "${searchTerm}".`
                : 'Bạn chưa có đơn hàng nào ở trạng thái này. Hãy khám phá các thiết bị công nghệ mới nhất!'}
            </p>
            <Link to="/" className="btn-go-shopping">
              Khám Phá Sản Phẩm
            </Link>
          </div>
        ) : (
          <div className="orders-list">
            {filteredOrders.map((order) => {
              const items = order.resolvedItems || [];
              const firstItem = items[0];
              const reviewTargetProductUrl = firstItem?.sanPhamId
                ? `/products/${firstItem.sanPhamId}?tab=reviews`
                : `/stores/${order.cuaHangId || 1}`;

              return (
                <article key={order.id || order.maDonHang} className="order-card-item">
                  {/* Header thẻ đơn hàng */}
                  <div className="order-card-header">
                    <div className="order-header-left">
                      <Link
                        to={`/stores/${order.cuaHangId || 1}`}
                        className="order-shop-link"
                        title="Xem gian hàng"
                      >
                        <span className="shop-icon-badge">
                          <FiHome size={14} />
                        </span>
                        <span className="order-shop-name">{order.tenShop}</span>
                        <FiChevronRight size={14} className="shop-chevron" />
                      </Link>

                      <span className="header-divider" />

                      <span className="order-code-badge">
                        <FiHash size={13} />
                        <span>Mã đơn:</span>
                        <strong>{order.maDonHang}</strong>
                      </span>

                      {order.maGiaoDichGoc && (
                        <span className="order-session-badge">Phiên: {order.maGiaoDichGoc}</span>
                      )}
                    </div>

                    <div className="order-header-right">
                      {order.isReviewed && (
                        <span className="reviewed-status-pill">
                          <FiStar size={12} className="star-filled-icon" /> Đã đánh giá
                        </span>
                      )}
                      {getStatusBadge(order.trangThaiDonHang)}
                    </div>
                  </div>

                  {/* Danh sách sản phẩm thật trong đơn */}
                  <div className="order-products-container">
                    {items.map((prod, idx) => {
                      const productLink = prod.sanPhamId ? `/products/${prod.sanPhamId}` : null;
                      const unitPrice = Number(prod.giaMuaSnapshot || 0);
                      const qty = Number(prod.soLuong || 1);
                      const lineTotal = unitPrice * qty;

                      return (
                        <div key={`${prod.maHangHoa || idx}-${idx}`} className="order-prod-row">
                          <div className="prod-thumb">
                            {productLink ? (
                              <Link to={productLink} className="prod-thumb-link">
                                <ProductThumbnail
                                  src={prod.resolvedImage}
                                  alt={prod.tenHangHoaSnapshot}
                                />
                              </Link>
                            ) : (
                              <ProductThumbnail
                                src={prod.resolvedImage}
                                alt={prod.tenHangHoaSnapshot}
                              />
                            )}
                          </div>

                          <div className="prod-details">
                            {productLink ? (
                              <Link to={productLink} className="prod-name-link">
                                <h4 className="prod-name">{prod.tenHangHoaSnapshot}</h4>
                              </Link>
                            ) : (
                              <h4 className="prod-name">{prod.tenHangHoaSnapshot}</h4>
                            )}

                            <div className="prod-meta-tags">
                              <span className="meta-pill">SKU: {prod.maHangHoa}</span>
                              {prod.thuongHieu && (
                                <span className="meta-pill meta-pill-brand">{prod.thuongHieu}</span>
                              )}
                              <span className="meta-qty">Số lượng: x{qty}</span>
                            </div>
                          </div>

                          <div className="prod-price-col">
                            <span className="unit-price-clean">
                              Đơn giá: {unitPrice.toLocaleString('vi-VN')} đ
                            </span>
                            <span className="line-total">
                              {lineTotal.toLocaleString('vi-VN')} đ
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Footer thông tin vận chuyển, thanh toán và nút thao tác */}
                  <div className="order-card-footer">
                    <div className="footer-meta-info">
                      <div className="meta-line">
                        <FiTruck size={14} className="meta-icon" />
                        <span>Đơn vị vận chuyển:</span>
                        <strong>{order.donViVanChuyen || 'GHTK'}</strong>
                      </div>
                      <div className="meta-line">
                        <FiCreditCard size={14} className="meta-icon" />
                        <span>Thanh toán:</span>
                        <span className={isOrderPaid(order) ? 'pay-badge-paid' : 'pay-badge-unpaid'}>
                          {isOrderPaid(order) ? (
                            <>
                              <FiCheckCircle size={13} /> Đã thanh toán
                            </>
                          ) : (
                            <>
                              <FiClock size={13} /> Chờ thanh toán
                            </>
                          )}
                          {' · '}
                          {order.phuongThucThanhToan || 'COD'}
                        </span>
                      </div>
                      {order.createdAt && (
                        <div className="meta-line text-muted">
                          <FiClock size={14} className="meta-icon" />
                          <span>Đặt lúc: {new Date(order.createdAt).toLocaleString('vi-VN')}</span>
                        </div>
                      )}
                    </div>

                    <div className="footer-payment-actions">
                      <div className="order-total-block">
                        <span className="total-label">Tổng thanh toán</span>
                        <span className="total-amount-strong">
                          {Number(order.tongThanhToan || 0).toLocaleString('vi-VN')} đ
                        </span>
                      </div>

                      <div className="actions-buttons-row">
                        {(norm(order.trangThaiDonHang) === 'PENDING' || !order.trangThaiDonHang) && (
                          <button
                            type="button"
                            className="btn-cancel-order"
                            onClick={() => handleOpenCancelModal(order)}
                            disabled={cancellingId === order.id}
                          >
                            <FiXCircle size={15} />
                            <span>Hủy Đơn</span>
                          </button>
                        )}

                        <button
                          type="button"
                          className="btn-reorder"
                          onClick={() => handleReorder(order)}
                          title="Thêm sản phẩm vào giỏ hàng để mua lại"
                        >
                          <FiRotateCcw size={15} />
                          <span>Mua Lại</span>
                        </button>

                        {isOrderCompleted(order) &&
                          (order.isReviewed ? (
                            <Link to={reviewTargetProductUrl} className="btn-view-review">
                              <FiMessageSquare size={15} />
                              <span>Xem Đánh Giá</span>
                              <FiExternalLink size={13} />
                            </Link>
                          ) : (
                            <button
                              type="button"
                              className="btn-rate-order"
                              onClick={() => handleGoToReview(order)}
                            >
                              <FiStar size={15} />
                              <span>Đánh Giá</span>
                            </button>
                          ))}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Modal xác nhận hủy đơn */}
        {cancelModalOpen && selectedOrderToCancel && (
          <div className="modal-backdrop-overlay" onClick={() => setCancelModalOpen(false)}>
            <div className="cancel-confirm-modal" onClick={(e) => e.stopPropagation()}>
              <div className="modal-icon-alert">
                <FiAlertCircle size={40} />
              </div>
              <h3>Xác Nhận Hủy Đơn Hàng?</h3>
              <p>
                Bạn có chắc chắn muốn hủy đơn hàng <strong>#{selectedOrderToCancel.maDonHang}</strong> từ{' '}
                <strong>{selectedOrderToCancel.tenShop}</strong> không? Thao tác này không thể hoàn tác.
              </p>
              <div className="modal-actions-buttons">
                <button
                  type="button"
                  className="btn-abort"
                  onClick={() => setCancelModalOpen(false)}
                >
                  Giữ Lại Đơn
                </button>
                <button
                  type="button"
                  className="btn-confirm-delete"
                  onClick={handleConfirmCancel}
                  disabled={cancellingId === selectedOrderToCancel.id}
                >
                  {cancellingId === selectedOrderToCancel.id ? 'Đang Xử Lý...' : 'Đồng Ý Hủy Đơn'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default MyOrders;