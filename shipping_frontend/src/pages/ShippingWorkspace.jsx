import { useState, useEffect, useMemo } from 'react';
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
  FiArrowRight,
  FiShield,
} from 'react-icons/fi';
import { shippingService } from '../services/shippingService';
import './ShippingWorkspace.css';

const PAGE_META = {
  dashboard: {
    title: 'Tổng Quan Cầu Nối Vận Chuyển',
    desc: 'Theo dõi minh bạch toàn bộ luồng giao hàng giữa Kho Tổng WMS ➔ Chủ Gian Hàng ➔ Khách Hàng E-Commerce.',
  },
  pickup: {
    title: '1. Xác Nhận Hàng Từ Kho Tổng / Chủ Gian Hàng',
    desc: 'Kiểm đếm và xác nhận đã tiếp nhận hàng hóa từ Kho Tổng (xuất cung ứng B2B) hoặc từ Chủ Gian Hàng (đơn bán lẻ).',
  },
  delivering: {
    title: '2. Điều Phối & Giao Hàng',
    desc: 'Chuyển các kiện hàng đã lấy sang trạng thái Đang giao và theo dõi hành trình tới Gian hàng hoặc Khách hàng.',
  },
  completed: {
    title: '3. Xác Nhận Giao Thành Công',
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
    sourceLabel: 'Kho Tổng ➔ Gian Hàng (WMS)',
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
    sourceLabel: 'Gian Hàng ➔ Khách Hàng (E-Commerce)',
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
  WAITING_PICKUP: 'Chờ ĐVVC xác nhận nhận hàng',
  PICKED_UP: 'Đã nhận hàng • Chờ đi giao',
  DELIVERING: 'Đang giao hàng',
  DELIVERED: 'Đã giao thành công',
};

const formatTime = (iso) => {
  if (!iso) return '---';
  return new Date(iso).toLocaleString('vi-VN');
};

const ShippingWorkspace = ({ mode = 'dashboard' }) => {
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

  return (
    <div className="ship-workspace">
      <div className="ship-header-row">
        <div>
          <h1>{meta.title}</h1>
          <p>{meta.desc}</p>
        </div>
        <button type="button" className="ship-refresh-btn" onClick={fetchAll} disabled={loading}>
          <FiRefreshCw size={15} className={loading ? 'spin-icon' : ''} />
          {loading ? 'Đang tải...' : 'Làm mới dữ liệu'}
        </button>
      </div>

      {banner && (
        <div className={`ship-banner ${banner.type === 'error' ? 'error' : 'success'}`}>
          <FiCheckCircle size={17} />
          <span>{banner.text}</span>
        </div>
      )}

      {/* Thanh thống kê tổng hợp minh bạch */}
      <div className="ship-stats-grid">
        <div className="ship-stat-card orange">
          <div className="stat-icon"><FiPackage size={20} /></div>
          <div>
            <span>Chờ Xác Nhận Nhận Hàng</span>
            <strong>{counts.waitingPickup}</strong>
          </div>
        </div>
        <div className="ship-stat-card blue">
          <div className="stat-icon"><FiTruck size={20} /></div>
          <div>
            <span>Đã Lấy • Chờ Xuất Phát</span>
            <strong>{counts.pickedUp}</strong>
          </div>
        </div>
        <div className="ship-stat-card amber">
          <div className="stat-icon"><FiNavigation size={20} /></div>
          <div>
            <span>Đang Giao Hàng</span>
            <strong>{counts.delivering}</strong>
          </div>
        </div>
        <div className="ship-stat-card green">
          <div className="stat-icon"><FiCheckCircle size={20} /></div>
          <div>
            <span>Giao Thành Công</span>
            <strong>{counts.delivered}</strong>
          </div>
        </div>
      </div>

      {/* Bộ lọc nguồn cầu nối (WMS B2B vs E-Commerce Shop) */}
      <div className="ship-toolbar">
        <div className="ship-source-tabs">
          <button
            type="button"
            className={`source-tab ${sourceFilter === 'ALL' ? 'active' : ''}`}
            onClick={() => setSourceFilter('ALL')}
          >
            Tất cả luồng ({allShipments.length})
          </button>
          <button
            type="button"
            className={`source-tab ${sourceFilter === 'WMS_B2B' ? 'active' : ''}`}
            onClick={() => setSourceFilter('WMS_B2B')}
          >
            <FiHome size={14} /> Kho Tổng ➔ Gian Hàng (WMS)
          </button>
          <button
            type="button"
            className={`source-tab ${sourceFilter === 'ECOMMERCE_ORDER' ? 'active' : ''}`}
            onClick={() => setSourceFilter('ECOMMERCE_ORDER')}
          >
            <FiShoppingBag size={14} /> Gian Hàng ➔ Khách Hàng (E-Commerce)
          </button>
        </div>

        <div className="ship-search-box">
          <FiSearch size={16} />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Tìm mã đơn, mã vận đơn, kho, gian hàng, địa chỉ..."
          />
        </div>
      </div>

      {/* Danh sách vận đơn */}
      {loading ? (
        <div className="ship-empty-box">
          <FiRefreshCw size={28} className="spin-icon" />
          <p>Đang đồng bộ vận đơn từ WMS &amp; Order Service...</p>
        </div>
      ) : visibleShipments.length === 0 ? (
        <div className="ship-empty-box">
          <FiCheckCircle size={40} color="#16a34a" />
          <h3>Không có vận đơn nào ở mục này</h3>
          <p>Các kiện hàng mới từ Kho Tổng hoặc Chủ Gian Hàng sẽ tự động đồng bộ về đây.</p>
        </div>
      ) : (
        <div className="ship-list">
          {visibleShipments.map((s) => {
            const isBusy = busyKey === s.key;
            const currentCarrier =
              selectedCarrierByKey[s.key] ||
              (s.carrierName && s.carrierName !== 'Chờ bàn giao ĐVVC' ? s.carrierName : carrierOptions[0]);

            return (
              <div key={s.key} className={`ship-card ${s.sourceType === 'WMS_B2B' ? 'b2b' : 'retail'}`}>
                <div className="ship-card-head">
                  <div className="ship-card-title">
                    <span className={`flow-pill ${s.sourceType === 'WMS_B2B' ? 'b2b' : 'retail'}`}>
                      {s.sourceLabel}
                    </span>
                    <h3>{s.code}</h3>
                    {s.trackingCode && s.trackingCode !== s.code && (
                      <span className="tracking-chip">Vận đơn / Phiếu: {s.trackingCode}</span>
                    )}
                  </div>
                  <span className={`stage-badge stage-${s.stage.toLowerCase()}`}>
                    {STAGE_LABEL[s.stage]}
                  </span>
                </div>

                {/* Hành trình 2 đầu: Điểm lấy -> Điểm giao */}
                <div className="ship-route-grid">
                  <div className="route-endpoint">
                    <div className="endpoint-head"><FiHome size={15} /> ĐIỂM LẤY HÀNG</div>
                    <strong>{s.originName}</strong>
                    <small><FiMapPin size={12} /> {s.originAddress}</small>
                  </div>

                  <div className="route-arrow">
                    <FiArrowRight size={20} />
                    <span>{s.carrierName}</span>
                  </div>

                  <div className="route-endpoint">
                    <div className="endpoint-head"><FiUser size={15} /> ĐIỂM GIAO HÀNG</div>
                    <strong>{s.destName}</strong>
                    <small><FiMapPin size={12} /> {s.destAddress}</small>
                    {s.destPhone && <small>SĐT: {s.destPhone}</small>}
                  </div>
                </div>

                {/* Danh sách sản phẩm + giá trị */}
                <div className="ship-items-summary">
                  <div className="items-chips">
                    {s.items.map((it, idx) => (
                      <span key={idx} className="item-chip">
                        <strong>{it.sku || 'SP'}</strong> • {it.name} × {it.qty}
                      </span>
                    ))}
                  </div>
                  <div className="ship-financial">
                    <span>{s.paymentInfo}</span>
                    <strong>{s.totalAmount.toLocaleString('vi-VN')} đ</strong>
                  </div>
                </div>

                {/* Timeline minh bạch 3 bước */}
                <div className="ship-timeline">
                  <div className={`tl-step ${s.pickupAt || s.stage !== 'WAITING_PICKUP' ? 'done' : ''}`}>
                    <FiPackage size={13} />
                    <span>1. Nhận hàng: {formatTime(s.pickupAt)}</span>
                  </div>
                  <div className={`tl-step ${s.deliverAt || s.stage === 'DELIVERING' || s.stage === 'DELIVERED' ? 'done' : ''}`}>
                    <FiNavigation size={13} />
                    <span>2. Giao hàng: {formatTime(s.deliverAt)}</span>
                  </div>
                  <div className={`tl-step ${s.completedAt || s.stage === 'DELIVERED' ? 'done' : ''}`}>
                    <FiCheckCircle size={13} />
                    <span>3. Thành công: {formatTime(s.completedAt)}</span>
                  </div>
                  {s.carrierActor && (
                    <div className="tl-actor">
                      <FiShield size={13} /> ĐVVC xác nhận: <strong>{s.carrierActor}</strong>
                    </div>
                  )}
                </div>

                {/* Thao tác theo từng giai đoạn */}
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
                            <option key={c} value={c}>{c}</option>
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
                        {isBusy ? 'Đang xác nhận...' : 'Xác nhận đã nhận hàng'}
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
                      {isBusy ? 'Đang cập nhật...' : 'Bắt đầu giao hàng'}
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
                      {isBusy ? 'Đang hoàn tất...' : 'Xác nhận giao thành công'}
                    </button>
                  )}

                  {s.stage === 'DELIVERED' && (
                    <span className="delivered-note">
                      <FiClock size={14} />
                      {s.sourceType === 'WMS_B2B' && s.contractStatus !== 'HOAN_THANH'
                        ? 'Đã giao thành công tới Gian hàng (chờ Chủ shop xác nhận nhập kho)'
                        : 'Hoàn tất vận chuyển minh bạch'}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ShippingWorkspace;
