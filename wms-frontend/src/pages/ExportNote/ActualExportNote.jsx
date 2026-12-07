import { useState, useEffect, useContext } from 'react';
import {
  FiCheckSquare, FiTruck, FiBox, FiClock,
  FiMapPin, FiUser, FiHome, FiList, FiFileText,
  FiShoppingBag, FiShield, FiRefreshCw
} from 'react-icons/fi';
import { wmsCoreService } from '../../services/wmsCoreService';
import { AuthContext } from '../../context/AuthContext';
import './ActualExportNote.css';

const DEFAULT_SHIPPING_OPTIONS = [
  { value: 'CTUT Express Logistics', label: 'Đội Xe Vận Chuyển Nội Bộ CTUT' },
  { value: 'Giao Hàng Tiết Kiệm (GHTK)', label: 'Giao Hàng Tiết Kiệm (GHTK)' },
  { value: 'Viettel Post', label: 'Viettel Post' },
  { value: 'VNPost Nhanh', label: 'VNPost Nhanh' },
];

const ActualExportNote = () => {
  const { user } = useContext(AuthContext);
  const userRole = (user?.role || '').toUpperCase();
  const canWarehouseStaffDispatch = ['ADMIN', 'WAREHOUSE_MANAGER', 'THUKHO', 'MANAGER', 'WAREHOUSE_STAFF', 'NVKHO', 'STAFF'].includes(userRole);

  const [pendingNotes, setPendingNotes] = useState([]);
  const [pendingContracts, setPendingContracts] = useState([]);
  const [shippingByContract, setShippingByContract] = useState({});
  const [shippingOptions, setShippingOptions] = useState(DEFAULT_SHIPPING_OPTIONS);
  const [submittingKey, setSubmittingKey] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    fetchPendingExports();
  }, []);

  const fetchPendingExports = async () => {
    try {
      setIsLoading(true);
      const [notesRes, contractsRes, providersRes] = await Promise.allSettled([
        wmsCoreService.getExportNotes(),
        wmsCoreService.getSupplyContracts(),
        wmsCoreService.getShippers(),
      ]);

      if (notesRes.status === 'fulfilled' && Array.isArray(notesRes.value)) {
        // Lọc CHỈ hiển thị các phiếu xuất đã được duyệt (CHỜ XUẤT KHO) — khớp NoteStatus.isExportApproved
        const readyToExport = notesRes.value.filter(n => {
          const status = (n.trangThai || '').trim().toUpperCase();
          return status === 'CHỜ XUẤT KHO';
        });
        setPendingNotes(readyToExport);
      } else {
        setPendingNotes([]);
      }

      if (contractsRes.status === 'fulfilled' && Array.isArray(contractsRes.value)) {
        // Hiển thị các đơn cung ứng gian hàng đã được Thủ kho duyệt xuống cho Nhân viên kho xuất đi
        const readyContracts = contractsRes.value.filter(
          c => (c.trangThai || '').trim().toUpperCase() === 'THU_KHO_DA_DUYET'
        );
        setPendingContracts(readyContracts);
      } else {
        setPendingContracts([]);
      }

      if (providersRes.status === 'fulfilled' && Array.isArray(providersRes.value) && providersRes.value.length > 0) {
        const dynamicOpts = providersRes.value
          .map(sp => sp.tenDonVi)
          .filter(Boolean)
          .map(name => ({ value: name, label: name }));
        if (dynamicOpts.length > 0) {
          setShippingOptions(dynamicOpts);
        }
      }
    } catch (error) {
      console.warn('Lỗi lấy dữ liệu xuất thực tế:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const readErrorMessage = (err) => {
    const data = err?.response?.data;
    if (typeof data === 'string' && data) return data;
    return data?.message || err?.message || 'Lỗi không xác định';
  };

  const handleConfirmExport = async (id) => {
    if (!canWarehouseStaffDispatch) return;
    if (window.confirm('Xác nhận hàng hóa đã được kiểm đếm, đưa lên xe và rời khỏi kho?')) {
      try {
        setSubmittingKey(`note-${id}`);
        await wmsCoreService.confirmActualExport(id);
        alert('Đã xác nhận xuất kho thành công!');
        fetchPendingExports();
      } catch (err) {
        alert('Lỗi xác nhận: ' + readErrorMessage(err));
      } finally {
        setSubmittingKey('');
      }
    }
  };

  const handleDispatchSupplyContract = async (contract) => {
    if (!canWarehouseStaffDispatch) return;
    const provider = shippingByContract[contract.id] || shippingOptions[0]?.value || 'CTUT Express Logistics';
    if (
      window.confirm(
        `Nhân viên xác nhận lên đơn xuất kho cho hợp đồng ${contract.maHopDong} giao tới ${contract.tenKhoCuaHang} qua ${provider}?`
      )
    ) {
      try {
        setSubmittingKey(`contract-${contract.id}`);
        await wmsCoreService.warehouseStaffDispatchSupplyContract(contract.id, provider);
        alert(`Đã lập phiếu xuất và xuất kho cung ứng cho hợp đồng ${contract.maHopDong}!`);
        fetchPendingExports();
      } catch (err) {
        alert('Lỗi xuất kho cung ứng: ' + readErrorMessage(err));
      } finally {
        setSubmittingKey('');
      }
    }
  };

  const totalPending = pendingContracts.length + pendingNotes.length;

  return (
    <div className="actual-export-container">
      <div className="actual-header actual-header-row">
        <div>
          <h2>Xử Lý Xuất Kho Thực Tế</h2>
          <p>Kiểm đếm hàng hóa tại cửa kho, tiếp nhận lệnh Thủ kho đã duyệt xuống và bàn giao cho đơn vị vận chuyển</p>
        </div>
        <button type="button" className="btn-refresh-actual" onClick={fetchPendingExports} disabled={isLoading}>
          <FiRefreshCw size={15} className={isLoading ? 'spin-icon' : ''} />
          {isLoading ? 'Đang nạp...' : 'Làm mới'}
        </button>
      </div>

      {isLoading ? (
        <p style={{ color: '#64748b' }}>Đang tải danh sách chờ xuất...</p>
      ) : totalPending === 0 ? (
        <div style={{ textAlign: 'center', padding: '60px 20px', background: 'white', borderRadius: '12px', border: '1px dashed #cbd5e1' }}>
          <FiCheckSquare size={48} color="#16a34a" style={{ marginBottom: '16px' }} />
          <h3 style={{ color: '#334155', margin: 0 }}>Không có phiếu xuất hoặc đơn cung ứng nào đang chờ xử lý!</h3>
          <p style={{ color: '#64748b', marginTop: '8px' }}>Tất cả hàng hóa đã được xuất kho hoàn tất.</p>
        </div>
      ) : (
        <>
          {/* 1. CÁC ĐƠN CUNG ỨNG GIAN HÀNG ĐÃ ĐƯỢC THỦ KHO DUYỆT XUỐNG CHO NHÂN VIÊN XUẤT */}
          {pendingContracts.map(c => {
            const selectedProvider = shippingByContract[c.id] || shippingOptions[0]?.value || 'CTUT Express Logistics';
            const isBusy = submittingKey === `contract-${c.id}`;
            return (
              <div key={`contract-${c.id}`} className="actual-card actual-card-supply">
                <div className="card-header-top">
                  <h3><FiShoppingBag size={20} color="#ea580c" /> {c.maHopDong}</h3>
                  <span className="status-badge supply-approved-badge">
                    <FiShield size={13} /> ĐƠN CUNG ỨNG • THỦ KHO ĐÃ DUYỆT
                  </span>
                </div>

                <div className="card-body-grid">
                  <div className="info-group">
                    <div className="info-item">
                      <FiUser size={16} />
                      <div>
                        <span className="info-label">Chủ gian hàng yêu cầu:</span>
                        {c.nguoiYeuCau || 'Chủ gian hàng'}
                      </div>
                    </div>
                    <div className="info-item">
                      <FiClock size={16} />
                      <div>
                        <span className="info-label">Ngày thủ kho duyệt xuống:</span>
                        {c.thuKhoDuyet?.ngayDuyet
                          ? new Date(c.thuKhoDuyet.ngayDuyet).toLocaleString('vi-VN')
                          : (c.ngayTao ? new Date(c.ngayTao).toLocaleString('vi-VN') : '---')}
                      </div>
                    </div>
                    <div className="info-item">
                      <FiShield size={16} />
                      <div>
                        <span className="info-label">Thủ kho duyệt:</span>
                        {c.thuKhoDuyet?.nguoiDuyet || 'Thủ kho'}
                        {c.thuKhoDuyet?.ghiChu ? ` (${c.thuKhoDuyet.ghiChu})` : ''}
                      </div>
                    </div>
                  </div>

                  <div className="info-group">
                    <div className="info-item">
                      <FiHome size={16} />
                      <div>
                        <span className="info-label">Xuất từ kho:</span>
                        {c.khoCungUng || 'Kho Tổng Trung Tâm'}
                      </div>
                    </div>
                    <div className="info-item">
                      <FiShoppingBag size={16} />
                      <div>
                        <span className="info-label">Gian hàng nhận:</span>
                        {c.tenKhoCuaHang} ({c.maKhoCuaHang})
                      </div>
                    </div>
                    <div className="info-item">
                      <FiBox size={16} />
                      <div>
                        <span className="info-label">Tổng giá trị sỉ:</span>
                        <strong style={{ color: '#ea580c' }}>
                          {Number(c.tongTien || 0).toLocaleString('vi-VN')} đ
                        </strong>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="card-products">
                  <h4><FiList size={16} /> Danh sách hàng hóa cung ứng cần xuất ({c.tongSoLuongHang || 0} cái)</h4>
                  <table className="product-table">
                    <thead>
                      <tr>
                        <th>Mã SKU</th>
                        <th>Tên sản phẩm</th>
                        <th>ĐVT</th>
                        <th style={{ textAlign: 'center' }}>Số lượng</th>
                      </tr>
                    </thead>
                    <tbody>
                      {c.danhSachHang && c.danhSachHang.length > 0 ? (
                        c.danhSachHang.map((item, idx) => (
                          <tr key={idx}>
                            <td><strong>{item.sku || '---'}</strong></td>
                            <td>{item.tenHangHoa}</td>
                            <td>{item.donViTinh || 'Cái'}</td>
                            <td style={{ textAlign: 'center', fontWeight: 'bold', color: '#0f172a' }}>
                              {item.soLuong}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan="4" style={{ textAlign: 'center', color: '#94a3b8', fontStyle: 'italic' }}>
                            Không có chi tiết hàng hóa.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="card-footer-bottom card-footer-dispatch">
                  {canWarehouseStaffDispatch ? (
                    <>
                      <div className="dispatch-provider-picker">
                        <label htmlFor={`provider-${c.id}`}>Đơn vị vận chuyển:</label>
                        <select
                          id={`provider-${c.id}`}
                          value={selectedProvider}
                          onChange={(e) => setShippingByContract(prev => ({ ...prev, [c.id]: e.target.value }))}
                          disabled={isBusy}
                        >
                          {shippingOptions.map(opt => (
                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                          ))}
                        </select>
                      </div>
                      <button
                        type="button"
                        className="btn-confirm-actual btn-dispatch-supply"
                        onClick={() => handleDispatchSupplyContract(c)}
                        disabled={isBusy}
                      >
                        <FiTruck size={18} /> {isBusy ? 'Đang xuất kho...' : 'Lên đơn & Xuất kho cung ứng'}
                      </button>
                    </>
                  ) : (
                    <span className="staff-only-hint">
                      ⏳ Thủ kho đã duyệt xuống — chỉ Nhân viên kho mới được bấm xuất hàng đi
                    </span>
                  )}
                </div>
              </div>
            );
          })}

          {/* 2. CÁC PHIẾU XUẤT KHO ĐÃ DUYỆT (CHỜ XUẤT KHO) */}
          {pendingNotes.map(note => {
            const isBusy = submittingKey === `note-${note.id}`;
            return (
              <div key={`note-${note.id}`} className="actual-card">
                <div className="card-header-top">
                  <h3><FiFileText size={20} color="#3b82f6" /> {note.maPhieuXuat || `PX-${note.id}`}</h3>
                  <span className="status-badge">{note.trangThai || 'CHỜ XUẤT KHO'}</span>
                </div>

                <div className="card-body-grid">
                  <div className="info-group">
                    <div className="info-item">
                      <FiBox size={16} />
                      <div>
                        <span className="info-label">Đơn hàng tham chiếu:</span>
                        {note.donHangId || 'Không có'}
                      </div>
                    </div>
                    <div className="info-item">
                      <FiClock size={16} />
                      <div>
                        <span className="info-label">Ngày lập phiếu:</span>
                        {note.ngayXuat ? new Date(note.ngayXuat).toLocaleString('vi-VN') : '---'}
                      </div>
                    </div>
                    <div className="info-item">
                      <FiUser size={16} />
                      <div>
                        <span className="info-label">Người tạo:</span>
                        {note.nguoiTao || 'Hệ thống'}
                      </div>
                    </div>
                  </div>

                  <div className="info-group">
                    <div className="info-item">
                      <FiHome size={16} />
                      <div>
                        <span className="info-label">Xuất từ kho:</span>
                        {note.tenKhoHang || 'Kho trung tâm'}
                      </div>
                    </div>

                    <div className="info-item">
                      <FiShoppingBag size={16} />
                      <div>
                        <span className="info-label">Tên Shop:</span>
                        {(() => {
                          const shop = note.tenShop || note.shopName || note.cuaHang?.tenKho || note.cuaHangNhan?.tenKho;
                          if (!shop || shop === 'chưa cập nhật') return 'Chưa có thông tin';
                          return shop;
                        })()}
                      </div>
                    </div>

                    <div className="info-item">
                      <FiTruck size={16} />
                      <div>
                        <span className="info-label">ĐV Vận chuyển:</span>
                        {note.tenDonViVanChuyen || 'Chưa cập nhật'}
                      </div>
                    </div>

                    <div className="info-item">
                      <FiMapPin size={16} />
                      <div>
                        <span className="info-label">Nơi nhận:</span>
                        {(() => {
                          const address = note.diaChiNhan || note.diaChiGiaoHang || note.diaChi || note.cuaHang?.diaChi || note.cuaHangNhan?.diaChi;
                          if (!address || address.includes('Địa chỉ lấy từ hệ thống')) {
                            return 'Chưa có thông tin địa chỉ';
                          }
                          return address;
                        })()}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="card-products">
                  <h4><FiList size={16} /> Danh sách hàng hóa cần bàn giao</h4>
                  <table className="product-table">
                    <thead>
                      <tr>
                        <th>Mã SKU</th>
                        <th>Tên sản phẩm</th>
                        <th>ĐVT</th>
                        <th style={{ textAlign: 'center' }}>Số lượng</th>
                      </tr>
                    </thead>
                    <tbody>
                      {note.danhSachHangHoa && note.danhSachHangHoa.length > 0 ? (
                        note.danhSachHangHoa.map((item, index) => (
                          <tr key={index}>
                            <td><strong>{item.sku || '---'}</strong></td>
                            <td>{item.tenSanPham}</td>
                            <td>{item.donViTinh || 'Cái'}</td>
                            <td style={{ textAlign: 'center', fontWeight: 'bold', color: '#0f172a' }}>
                              {item.soLuong}
                            </td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan="4" style={{ textAlign: 'center', color: '#94a3b8', fontStyle: 'italic' }}>
                            Không có chi tiết mặt hàng hoặc cần API Join bảng chi tiết.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                <div className="card-footer-bottom">
                  {canWarehouseStaffDispatch ? (
                    <button
                      type="button"
                      className="btn-confirm-actual"
                      onClick={() => handleConfirmExport(note.id)}
                      disabled={isBusy}
                    >
                      <FiCheckSquare size={18} /> {isBusy ? 'Đang xử lý...' : 'Xác nhận xuất hàng'}
                    </button>
                  ) : (
                    <span className="staff-only-hint">
                      ⏳ Chờ Nhân viên kho kiểm đếm &amp; xác nhận xuất hàng
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </>
      )}
    </div>
  );
};

export default ActualExportNote;
