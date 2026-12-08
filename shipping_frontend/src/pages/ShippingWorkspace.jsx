import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  FiPackage,
  FiNavigation,
  FiCheckCircle,
  FiRefreshCw,
  FiSearch,
  FiTruck,
  FiMapPin,
  FiHome,
  FiShoppingBag,
  FiUser,
  FiClock,
  FiShield,
  FiAlertCircle,
  FiX,
  FiPhone,
  FiArrowRight,
  FiCheck,
  FiLayers,
} from 'react-icons/fi';
import { shippingService } from '../services/shippingService';
import './ShippingWorkspace.css';

const PAGE_META = {
  dashboard: {
    badge: 'CONTROL TOWER',
    title: 'Tổng Quan Cầu Nối Vận Chuyển',
    desc: 'Giám sát minh bạch toàn bộ luồng giao nhận giữa Kho Tổng WMS, Chủ Gian Hàng và Khách Hàng E-Commerce.',
  },
  pickup: {
    badge: 'BƯỚC 01 / 03',
    title: 'Xác Nhận Hàng Từ Kho Tổng / Chủ Gian Hàng',
    desc: 'Kiểm đếm kiện hàng và xác nhận tiếp nhận từ Kho Tổng (xuất cung ứng B2B) hoặc từ Chủ Gian Hàng (đơn bán lẻ).',
  },
  delivering: {
    badge: 'BƯỚC 02 / 03',
    title: 'Điều Phối & Giao Hàng',
    desc: 'Xuất phát giao các kiện hàng đã lấy và cập nhật hành trình theo thời gian thực tới Gian hàng hoặc Khách hàng.',
  },
  completed: {
    badge: 'BƯỚC 03 / 03',
    title: 'Xác Nhận Giao Thành Công',
    desc: 'Hoàn tất bàn giao tận nơi và lưu dấu vết thời gian minh bạch cho Kho Tổng, Chủ Gian Hàng và Khách Hàng.',
  },
};

const norm = (s) => String(s || '').trim().toUpperCase();

const mapB2BToShipment = (c, storeMap) => {
  const shipState = norm(c.vanChuyen?.trangThaiVanChuyen);
  let stage = 'WAITING_PICKUP';
  if (c.trangThai === 'HOAN_THANH' || shipState === 'DA_GIAO_THANH_CONG') {
    stage = 'DELIVERED';
  } else if (shipState === 'DANG_GIAO') {
    stage = 'DELIVERING';
  } else if (shipState === 'DA_NHAN_TU_KHO') {
    stage = 'PICKED_UP';
  }

  const destStore = storeMap[String(c.storeId)];
  return {
    key: `B2B-${c.id}`,
    rawId: c.id,
    sourceType: 'WMS_B2B',
    sourceLabel: 'Kho Tổng → Gian Hàng (WMS)',
    code: c.maHopDong,
    trackingCode: c.thongTinXuatKho?.maPhieuXuat || c.maHopDong,
    carrierName: c.thongTinXuatKho?.donViVanChuyen || 'CTUT Express Logistics',
    originName: c.khoCungUng || 'Kho Tổng Trung Tâm',
    originAddress: c.diaChiKhoCungUng || 'Kho Tổng CTUT',
    destName: c.tenKhoCuaHang || `Gian hàng #${c.storeId}`,
    destAddress: destStore?.diaChi || 'Kho gian hàng đối tác',
    destPhone: destStore?.soDienThoai || '',
    totalQty: c.tongSoLuongHang || 0,
    totalAmount: Number(c.tongTien || 0),
    paymentInfo: 'Hợp đồng cung ứng B2B',
    items: (c.danhSachHang || []).map((i) => ({
      sku: i.sku,
      name: i.tenHangHoa,
      qty: i.soLuong,
    })),
    stage,
    contractStatus: c.trangThai,
    createdAt: c.thongTinXuatKho?.ngayXuat || c.ngayTao,
    pickupAt: c.vanChuyen?.ngayNhanHang,
    deliverAt: c.vanChuyen?.ngayBatDauGiao,
    completedAt: c.vanChuyen?.ngayGiaoThanhCong || c.ngayHoanThanh,
    carrierActor: c.vanChuyen?.nguoiXacNhan,
    note: c.vanChuyen?.ghiChu || '',
  };
};

const mapOrderToShipment = (o, storeMap) => {
  const ship = norm(o.trangThaiGiaoHang);
  let stage = 'WAITING_PICKUP';
  if (norm(o.trangThaiDonHang) === 'COMPLETED' || ship === 'DELIVERED') {
    stage = 'DELIVERED';
  } else if (ship === 'DELIVERING' || ship === 'SHIPPING') {
    stage = 'DELIVERING';
  } else if (ship === 'PICKED_UP') {
    stage = 'PICKED_UP';
  }

  const srcStore = storeMap[String(o.cuaHangId)];
  const items = (o.chiTietDonHangs || []).map((d) => ({
    sku: d.maHangHoa,
    name: d.tenHangHoaSnapshot,
    qty: d.soLuong,
  }));
  const totalQty = items.reduce((s, x) => s + Number(x.qty || 0), 0);

  return {
    key: `ORD-${o.id}`,
    rawId: o.id,
    sourceType: 'ECOMMERCE_ORDER',
    sourceLabel: 'Gian Hàng → Khách Hàng (E-Commerce)',
    code: o.maDonHang,
    trackingCode: o.maVanDon || o.maDonHang,
    carrierName: o.donViVanChuyen || 'Chờ bàn giao ĐVVC',
    originName: srcStore?.tenKho || `Gian Hàng #${o.cuaHangId}`,
    originAddress: srcStore?.diaChi || 'Kho gian hàng đối tác',
    destName: `Khách hàng #${o.nguoiDungId}`,
    destAddress: o.diaChiGiaoHang || 'Chưa có địa chỉ',
    destPhone: o.soDienThoai || '',
    totalQty,
    totalAmount: Number(o.tongThanhToan || 0),
    paymentInfo: `${o.phuongThucThanhToan || 'COD'} (${o.trangThaiThanhToan || 'UNPAID'})`,
    items,
    stage,
    contractStatus: o.trangThaiDonHang,
    createdAt: o.createdAt,
    pickupAt: o.vanChuyenNhanNgay,
    deliverAt: o.vanChuyenGiaoNgay,
    completedAt: o.vanChuyenGiaoThanhCongNgay,
    carrierActor: o.vanChuyenNguoiXacNhan,
    note: '',
  };
};

const STAGE_LABEL = {
  WAITING_PICKUP: 'Chờ xác nhận nhận hàng',
  PICKED_UP: 'Đã lấy • Chờ xuất phát',
  DELIVERING: 'Đang giao hàng',
  DELIVERED: 'Đã giao thành công',
};

const formatTime = (iso) => {
  if (!iso) return 'Chưa cập nhật';
  return new Date(iso).toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const ShippingWorkspace = ({ mode = 'dashboard' }) => {
  const navigate = useNavigate();
  const [b2bList, setB2bList] = useState([]);
  const [orderList, setOrderList] = useState([]);
  const [stores, setStores] = useState([]);
  const [shippers, setShippers] = useState([]);
  const [selectedCarrierByKey, setSelectedCarrierByKey] = useState({});
  const [noteByKey, setNoteByKey] = useState({});
  const [sourceFilter, setSourceFilter] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState('');
  const [banner, setBanner] = useState(null);
  const [lastSyncedAt, setLastSyncedAt] = useState(null);

  const fetchAll = async () => {
    setLoading(true);
    try {
      const [b2bRes, ordRes, storeRes, shipperRes] = await Promise.allSettled([
        shippingService.getB2BShipments(),
        shippingService.getEcommerceOrders(),
        shippingService.getStores(),
        shippingService.getShippers(),
      ]);
      setB2bList(b2bRes.status === 'fulfilled' ? b2bRes.value : []);
      setOrderList(ordRes.status === 'fulfilled' ? ordRes.value : []);
      setStores(storeRes.status === 'fulfilled' ? storeRes.value : []);
      setShippers(shipperRes.status === 'fulfilled' ? shipperRes.value : []);
      setLastSyncedAt(new Date());
    } catch (err) {
      setBanner({ type: 'error', text: err?.message || 'Không thể tải dữ liệu vận chuyển!' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchAll();
  }, []);

  const storeMap = useMemo(() => {
    const map = {};
    stores.forEach((s) => {
      map[String(s.id)] = s;
    });
    return map;
  }, [stores]);

  const carrierOptions = useMemo(() => {
    const names = shippers.map((sp) => sp.tenDonVi).filter(Boolean);
    return names.length > 0
      ? names
      : ['CTUT Express Logistics', 'Giao Hàng Tiết Kiệm (GHTK)', 'Giao Hàng Nhanh (GHN)', 'Viettel Post'];
  }, [shippers]);

  const allShipments = useMemo(() => {
    const b2b = b2bList.map((c) => mapB2BToShipment(c, storeMap));
    const ord = orderList.map((o) => mapOrderToShipment(o, storeMap));
    return [...b2b, ...ord].sort((a, b) => {
      const ta = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const tb = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return tb - ta;
    });
  }, [b2bList, orderList, storeMap]);

  const counts = useMemo(
    () => ({
      total: allShipments.length,
      b2b: allShipments.filter((s) => s.sourceType === 'WMS_B2B').length,
      retail: allShipments.filter((s) => s.sourceType === 'ECOMMERCE_ORDER').length,
      waitingPickup: allShipments.filter((s) => s.stage === 'WAITING_PICKUP').length,
      pickedUp: allShipments.filter((s) => s.stage === 'PICKED_UP').length,
      delivering: allShipments.filter((s) => s.stage === 'DELIVERING').length,
      delivered: allShipments.filter((s) => s.stage === 'DELIVERED').length,
    }),
    [allShipments]
  );

  const visibleShipments = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return allShipments.filter((s) => {
      let matchMode = true;
      if (mode === 'pickup') matchMode = s.stage === 'WAITING_PICKUP';
      else if (mode === 'delivering') matchMode = s.stage === 'PICKED_UP' || s.stage === 'DELIVERING';
      else if (mode === 'completed') matchMode = s.stage === 'DELIVERING' || s.stage === 'DELIVERED';

      const matchSource = sourceFilter === 'ALL' || s.sourceType === sourceFilter;
      const matchQuery =
        !q ||
        (s.code || '').toLowerCase().includes(q) ||
        (s.trackingCode || '').toLowerCase().includes(q) ||
        (s.originName || '').toLowerCase().includes(q) ||
        (s.destName || '').toLowerCase().includes(q) ||
        (s.destAddress || '').toLowerCase().includes(q);

      return matchMode && matchSource && matchQuery;
    });
  }, [allShipments, mode, sourceFilter, searchTerm]);

  const readError = (err) => {
    const data = err?.response?.data;
    if (typeof data === 'string' && data) return data;
    return data?.message || err?.message || 'Thao tác thất bại!';
  };

  const handleCarrierAction = async (shipment, action) => {
    const carrier =
      selectedCarrierByKey[shipment.key] ||
      (shipment.carrierName && shipment.carrierName !== 'Chờ bàn giao ĐVVC'
        ? shipment.carrierName
        : carrierOptions[0]);
    const note = noteByKey[shipment.key] || '';

    setBusyKey(shipment.key);
    setBanner(null);
    try {
      if (shipment.sourceType === 'WMS_B2B') {
        await shippingService.updateB2BCarrierStatus(shipment.rawId, action, note);
      } else {
        await shippingService.updateOrderCarrierStatus(shipment.rawId, action, carrier);
      }

      const actionLabel =
        action === 'CONFIRM_PICKUP'
          ? 'Đã xác nhận nhận hàng từ Kho / Shop'
          : action === 'START_DELIVERY'
          ? 'Đã chuyển sang trạng thái Đang giao hàng'
          : 'Đã xác nhận giao hàng thành công';

      setBanner({ type: 'success', text: `${actionLabel} cho mã ${shipment.code}!` });
      await fetchAll();
    } catch (err) {
      setBanner({ type: 'error', text: readError(err) });
    } finally {
      setBusyKey('');
    }
  };

  const meta = PAGE_META[mode] || PAGE_META.dashboard;
  const pct = (n) => (counts.total > 0 ? Math.round((n / counts.total) * 100) : 0);

  return (
    <div className="ship-workspace">
      {/* Header Banner */}
      <section className="ship-hero-card">
        <div className="ship-hero-left">
          <div className="ship-hero-meta-row">
            <span className="hero-step-badge">{meta.badge}</span>
            {lastSyncedAt && (
              <span className="hero-sync-time">
                <FiClock size={12} /> Cập nhật lúc{' '}
                {lastSyncedAt.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
              </span>
            )}
          </div>
          <h1>{meta.title}</h1>
          <p>{meta.desc}</p>
        </div>

        <div className="ship-hero-actions">
          <button type="button" className="ship-refresh-btn" onClick={fetchAll} disabled={loading}>
            <FiRefreshCw size={15} className={loading ? 'spin-icon' : ''} />
            <span>{loading ? 'Đang đồng bộ...' : 'Làm mới dữ liệu'}</span>
          </button>
        </div>
      </section>

      {/* Alert Banner */}
      {banner && (
        <div className={`ship-banner ${banner.type === 'error' ? 'error' : 'success'}`}>
          <div className="banner-left">
            {banner.type === 'error' ? <FiAlertCircle size={18} /> : <FiCheckCircle size={18} />}
            <span>{banner.text}</span>
          </div>
          <button type="button" className="banner-close" onClick={() => setBanner(null)} aria-label="Đóng thông báo">
            <FiX size={16} />
          </button>
        </div>
      )}

      {/* Interactive KPI Cards */}
      <section className="ship-stats-grid" aria-label="Thống kê vận đơn">
        <button
          type="button"
          className={`ship-stat-card orange ${mode === 'pickup' ? 'is-focused' : ''}`}
          onClick={() => navigate('/pickup')}
        >
          <div className="stat-top">
            <div className="stat-icon">
              <FiPackage size={20} />
            </div>
            <span className="stat-pct">{pct(counts.waitingPickup)}%</span>
          </div>
          <div className="stat-body">
            <strong>{counts.waitingPickup}</strong>
            <span>Chờ Xác Nhận Nhận Hàng</span>
          </div>
          <div className="stat-bar">
            <div className="stat-bar-fill" style={{ width: `${pct(counts.waitingPickup)}%` }} />
          </div>
        </button>

        <button
          type="button"
          className={`ship-stat-card blue ${mode === 'delivering' ? 'is-focused' : ''}`}
          onClick={() => navigate('/delivering')}
        >
          <div className="stat-top">
            <div className="stat-icon">
              <FiTruck size={20} />
            </div>
            <span className="stat-pct">{pct(counts.pickedUp)}%</span>
          </div>
          <div className="stat-body">
            <strong>{counts.pickedUp}</strong>
            <span>Đã Lấy • Chờ Xuất Phát</span>
          </div>
          <div className="stat-bar">
            <div className="stat-bar-fill" style={{ width: `${pct(counts.pickedUp)}%` }} />
          </div>
        </button>

        <button
          type="button"
          className={`ship-stat-card amber ${mode === 'delivering' ? 'is-focused' : ''}`}
          onClick={() => navigate('/delivering')}
        >
          <div className="stat-top">
            <div className="stat-icon">
              <FiNavigation size={20} />
            </div>
            <span className="stat-pct">{pct(counts.delivering)}%</span>
          </div>
          <div className="stat-body">
            <strong>{counts.delivering}</strong>
            <span>Đang Giao Hàng</span>
          </div>
          <div className="stat-bar">
            <div className="stat-bar-fill" style={{ width: `${pct(counts.delivering)}%` }} />
          </div>
        </button>

        <button
          type="button"
          className={`ship-stat-card green ${mode === 'completed' ? 'is-focused' : ''}`}
          onClick={() => navigate('/completed')}
        >
          <div className="stat-top">
            <div className="stat-icon">
              <FiCheckCircle size={20} />
            </div>
            <span className="stat-pct">{pct(counts.delivered)}%</span>
          </div>
          <div className="stat-body">
            <strong>{counts.delivered}</strong>
            <span>Giao Thành Công</span>
          </div>
          <div className="stat-bar">
            <div className="stat-bar-fill" style={{ width: `${pct(counts.delivered)}%` }} />
          </div>
        </button>
      </section>

      {/* Filter & Search Toolbar */}
      <section className="ship-toolbar">
        <div className="ship-source-tabs">
          <button
            type="button"
            className={`source-tab ${sourceFilter === 'ALL' ? 'active' : ''}`}
            onClick={() => setSourceFilter('ALL')}
          >
            <FiLayers size={14} />
            <span>Tất cả luồng</span>
            <span className="tab-count">{counts.total}</span>
          </button>
          <button
            type="button"
            className={`source-tab ${sourceFilter === 'WMS_B2B' ? 'active' : ''}`}
            onClick={() => setSourceFilter('WMS_B2B')}
          >
            <FiHome size={14} />
            <span>Kho Tổng → Gian Hàng</span>
            <span className="tab-count">{counts.b2b}</span>
          </button>
          <button
            type="button"
            className={`source-tab ${sourceFilter === 'ECOMMERCE_ORDER' ? 'active' : ''}`}
            onClick={() => setSourceFilter('ECOMMERCE_ORDER')}
          >
            <FiShoppingBag size={14} />
            <span>Gian Hàng → Khách Hàng</span>
            <span className="tab-count">{counts.retail}</span>
          </button>
        </div>

        <div className="ship-search-box">
          <FiSearch size={16} className="search-icon" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Tìm mã đơn, mã vận đơn, kho, gian hàng, địa chỉ..."
          />
          {searchTerm && (
            <button
              type="button"
              className="search-clear"
              onClick={() => setSearchTerm('')}
              aria-label="Xóa từ khóa"
            >
              <FiX size={14} />
            </button>
          )}
        </div>
      </section>

      {/* Shipment List / Empty State */}
      {loading ? (
        <div className="ship-empty-box loading">
          <div className="empty-icon-ring loading">
            <FiRefreshCw size={28} className="spin-icon" />
          </div>
          <h3>Đang đồng bộ dữ liệu vận chuyển</h3>
          <p>Đang lấy danh sách phiếu xuất từ WMS Core và đơn hàng từ Order Service...</p>
        </div>
      ) : visibleShipments.length === 0 ? (
        <div className="ship-empty-box">
          <div className="empty-icon-ring">
            <FiCheckCircle size={30} />
          </div>
          <h3>Không có vận đơn nào cần xử lý ở mục này</h3>
          <p>
            {searchTerm || sourceFilter !== 'ALL'
              ? 'Không tìm thấy vận đơn khớp với bộ lọc hoặc từ khóa hiện tại.'
              : 'Mọi kiện hàng ở bước này đã được xử lý xong. Kiện hàng mới từ Kho Tổng hoặc Chủ Gian Hàng sẽ tự động đồng bộ về đây.'}
          </p>

          <div className="empty-actions">
            {(searchTerm || sourceFilter !== 'ALL') && (
              <button
                type="button"
                className="empty-btn secondary"
                onClick={() => {
                  setSearchTerm('');
                  setSourceFilter('ALL');
                }}
              >
                Xóa bộ lọc tìm kiếm
              </button>
            )}
            {mode !== 'dashboard' && counts.total > 0 && (
              <button type="button" className="empty-btn primary" onClick={() => navigate('/dashboard')}>
                <span>Xem tất cả vận đơn ({counts.total})</span>
                <FiArrowRight size={15} />
              </button>
            )}
            {mode !== 'completed' && counts.delivered > 0 && (
              <button type="button" className="empty-btn secondary" onClick={() => navigate('/completed')}>
                <span>Đơn đã giao thành công ({counts.delivered})</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="ship-list">
          {visibleShipments.map((s) => {
            const isBusy = busyKey === s.key;
            const currentCarrier =
              selectedCarrierByKey[s.key] ||
              (s.carrierName && s.carrierName !== 'Chờ bàn giao ĐVVC' ? s.carrierName : carrierOptions[0]);

            const step1Done = Boolean(s.pickupAt) || s.stage !== 'WAITING_PICKUP';
            const step2Done = Boolean(s.deliverAt) || s.stage === 'DELIVERING' || s.stage === 'DELIVERED';
            const step3Done = Boolean(s.completedAt) || s.stage === 'DELIVERED';

            return (
              <article key={s.key} className={`ship-card ${s.sourceType === 'WMS_B2B' ? 'b2b' : 'retail'}`}>
                {/* Card Header */}
                <div className="ship-card-head">
                  <div className="ship-card-title">
                    <span className={`flow-pill ${s.sourceType === 'WMS_B2B' ? 'b2b' : 'retail'}`}>
                      {s.sourceType === 'WMS_B2B' ? <FiHome size={12} /> : <FiShoppingBag size={12} />}
                      <span>{s.sourceLabel}</span>
                    </span>
                    <h3 className="waybill-code">{s.code}</h3>
                    {s.trackingCode && s.trackingCode !== s.code && (
                      <span className="tracking-chip">Phiếu: {s.trackingCode}</span>
                    )}
                  </div>

                  <span className={`stage-badge stage-${s.stage.toLowerCase()}`}>
                    <span className="stage-dot" />
                    {STAGE_LABEL[s.stage]}
                  </span>
                </div>

                {/* Route Strip */}
                <div className="ship-route-grid">
                  <div className="route-endpoint origin">
                    <div className="endpoint-head">
                      <span className="endpoint-dot origin" />
                      <span>ĐIỂM LẤY HÀNG</span>
                    </div>
                    <strong>{s.originName}</strong>
                    <small>
                      <FiMapPin size={12} />
                      <span>{s.originAddress}</span>
                    </small>
                  </div>

                  <div className="route-connector">
                    <div className="connector-line" />
                    <div className="connector-badge">
                      <FiTruck size={13} />
                      <span>{s.carrierName}</span>
                    </div>
                    <div className="connector-line" />
                  </div>

                  <div className="route-endpoint dest">
                    <div className="endpoint-head">
                      <span className="endpoint-dot dest" />
                      <span>ĐIỂM GIAO HÀNG</span>
                    </div>
                    <strong>{s.destName}</strong>
                    <small>
                      <FiMapPin size={12} />
                      <span>{s.destAddress}</span>
                    </small>
                    {s.destPhone && (
                      <small className="endpoint-phone">
                        <FiPhone size={12} />
                        <span>{s.destPhone}</span>
                      </small>
                    )}
                  </div>
                </div>

                {/* Manifest & Financials */}
                <div className="ship-items-summary">
                  <div className="items-chips">
                    {s.items.map((it, idx) => (
                      <span key={idx} className="item-chip">
                        <code>{it.sku || 'SP'}</code>
                        <span className="item-name">{it.name}</span>
                        <span className="item-qty">×{it.qty}</span>
                      </span>
                    ))}
                  </div>

                  <div className="ship-financial">
                    <span className="payment-tag">{s.paymentInfo}</span>
                    <strong className="amount-val">{s.totalAmount.toLocaleString('vi-VN')} đ</strong>
                  </div>
                </div>

                {/* Visual 3-Step Transparency Stepper */}
                <div className="ship-stepper-wrap">
                  <div className="ship-stepper">
                    <div className={`stepper-node ${step1Done ? 'done' : 'active'}`}>
                      <div className="node-circle">
                        {step1Done ? <FiCheck size={12} /> : <span>1</span>}
                      </div>
                      <div className="node-text">
                        <strong>1. Xác nhận nhận hàng</strong>
                        <small>{formatTime(s.pickupAt)}</small>
                      </div>
                    </div>

                    <div className={`stepper-line ${step2Done ? 'done' : ''}`} />

                    <div className={`stepper-node ${step2Done ? 'done' : step1Done ? 'active' : ''}`}>
                      <div className="node-circle">
                        {step2Done ? <FiCheck size={12} /> : <span>2</span>}
                      </div>
                      <div className="node-text">
                        <strong>2. Đang giao hàng</strong>
                        <small>{formatTime(s.deliverAt)}</small>
                      </div>
                    </div>

                    <div className={`stepper-line ${step3Done ? 'done' : ''}`} />

                    <div className={`stepper-node ${step3Done ? 'done' : step2Done ? 'active' : ''}`}>
                      <div className="node-circle">
                        {step3Done ? <FiCheck size={12} /> : <span>3</span>}
                      </div>
                      <div className="node-text">
                        <strong>3. Giao thành công</strong>
                        <small>{formatTime(s.completedAt)}</small>
                      </div>
                    </div>
                  </div>

                  {s.carrierActor && (
                    <div className="tl-actor-pill">
                      <FiShield size={13} />
                      <span>Xác nhận bởi:</span>
                      <strong>{s.carrierActor}</strong>
                    </div>
                  )}
                </div>

                {/* Action Footer */}
                <div className="ship-card-actions">
                  {s.stage === 'WAITING_PICKUP' && (
                    <>
                      {s.sourceType === 'ECOMMERCE_ORDER' ? (
                        <select
                          className="carrier-select"
                          value={currentCarrier}
                          onChange={(e) =>
                            setSelectedCarrierByKey((prev) => ({ ...prev, [s.key]: e.target.value }))
                          }
                          disabled={isBusy}
                        >
                          {carrierOptions.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <input
                          type="text"
                          className="carrier-note-input"
                          placeholder="Ghi chú biên bản nhận hàng tại Kho Tổng..."
                          value={noteByKey[s.key] || ''}
                          onChange={(e) =>
                            setNoteByKey((prev) => ({ ...prev, [s.key]: e.target.value }))
                          }
                          disabled={isBusy}
                        />
                      )}
                      <button
                        type="button"
                        className="btn-ship-action pickup"
                        onClick={() => handleCarrierAction(s, 'CONFIRM_PICKUP')}
                        disabled={isBusy}
                      >
                        <FiPackage size={16} />
                        <span>{isBusy ? 'Đang xác nhận...' : 'Xác nhận đã nhận hàng'}</span>
                      </button>
                    </>
                  )}

                  {s.stage === 'PICKED_UP' && (
                    <button
                      type="button"
                      className="btn-ship-action deliver"
                      onClick={() => handleCarrierAction(s, 'START_DELIVERY')}
                      disabled={isBusy}
                    >
                      <FiNavigation size={16} />
                      <span>{isBusy ? 'Đang cập nhật...' : 'Bắt đầu giao hàng'}</span>
                    </button>
                  )}

                  {s.stage === 'DELIVERING' && (
                    <button
                      type="button"
                      className="btn-ship-action complete"
                      onClick={() => handleCarrierAction(s, 'CONFIRM_DELIVERED')}
                      disabled={isBusy}
                    >
                      <FiCheckCircle size={16} />
                      <span>{isBusy ? 'Đang hoàn tất...' : 'Xác nhận giao thành công'}</span>
                    </button>
                  )}

                  {s.stage === 'DELIVERED' && (
                    <div className="delivered-note">
                      <FiCheckCircle size={15} />
                      <span>
                        {s.sourceType === 'WMS_B2B' && s.contractStatus !== 'HOAN_THANH'
                          ? 'Đã giao thành công tới Gian hàng • Đang chờ Chủ shop xác nhận nhập kho'
                          : 'Hoàn tất quy trình vận chuyển minh bạch'}
                      </span>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ShippingWorkspace;
