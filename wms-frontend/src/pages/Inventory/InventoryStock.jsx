/**
 * ==============================================================================
 * Module: InventoryStock.jsx
 * Mô tả: Phân hệ Quản lý Tồn Kho & Thẻ Kho Vật Lý (WMS Core).
 * Chức năng: 
 *   - Giám sát số lượng tồn thực tế, khả dụng đặt hàng và cảnh báo cạn kho.
 *   - Tìm kiếm theo SKU/Tên/Kho, lọc trạng thái hàng hóa và định mức an toàn.
 *   - Phân trang hiển thị cố định 10 sản phẩm / trang.
 *   - Nhập thêm số lượng tồn kho nhanh chóng.
 *   - Xem chi tiết biến động lịch sử thẻ kho (Stock Card).
 * ==============================================================================
 */
import { useState, useEffect, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  FiSearch, FiRefreshCw, FiPlus, FiBox, FiCheckCircle, 
  FiMapPin, FiLayers, FiAlertTriangle, FiList, FiX, FiCheck, 
  FiArrowDownRight, FiArrowUpRight,
  FiChevronLeft, FiChevronRight // [PHÂN TRANG] Thêm icon mũi tên trái/phải cho nút chuyển trang
} from 'react-icons/fi';
import { wmsCoreService } from '../../services/wmsCoreService';
import { productService } from '../../services/productService';
import Modal from '../../components/Common/Modal';
import './InventoryStock.css';

// [PHÂN TRANG] Biến cấu hình số lượng sản phẩm hiển thị trên mỗi trang.
// Bạn có thể đổi số 10 thành 15, 20... tùy nhu cầu sau này.
const ITEMS_PER_PAGE = 10;

const InventoryStock = () => {
  const navigate = useNavigate();
  const [inventoryList, setInventoryList] = useState([]);
  const [products, setProducts] = useState([]);
  const [warehouses, setWarehouses] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('ALL'); // 'ALL' | 'LOW' | 'OUT' | 'SAFE'
  const [selectedWarehouse, setSelectedWarehouse] = useState('ALL');
  const [isLoading, setIsLoading] = useState(false);
  const [isBackendConnected, setIsBackendConnected] = useState(false);

  // [PHÂN TRANG] State lưu số trang hiện tại (bắt đầu từ trang 1)
  const [currentPage, setCurrentPage] = useState(1);

  // Modal States
  const [isAdjustModalOpen, setIsAdjustModalOpen] = useState(false);
  const [isCardModalOpen, setIsCardModalOpen] = useState(false);
  const [selectedStock, setSelectedStock] = useState(null);
  const [stockCards, setStockCards] = useState([]);
  const [isLoadingCards, setIsLoadingCards] = useState(false);

  // Form State (Điều chỉnh tăng sau kiểm kê / hoàn trả nội bộ)
  const [formData, setFormData] = useState({
    sanPhamId: '',
    khoHangId: '',
    soLuong: 1,
    loaiDieuChinh: 'KIEM_KE_THUA',
    maChungTu: '',
  });

  const fetchStock = async () => {
    try {
      setIsLoading(true);
      const [invRes, prodRes, whRes] = await Promise.allSettled([
        wmsCoreService.getAllInventory(),
        productService.getAllProducts(),
        wmsCoreService.getWarehouses(),
      ]);

      if (prodRes.status === 'fulfilled' && Array.isArray(prodRes.value)) {
        setProducts(prodRes.value);
      }
      if (whRes.status === 'fulfilled' && Array.isArray(whRes.value)) {
        setWarehouses(whRes.value);
      }

      if (invRes.status === 'fulfilled' && Array.isArray(invRes.value)) {
        setIsBackendConnected(true);
        const mapped = invRes.value.map(inv => ({
          id: inv.id,
          sanPhamId: inv.sanPhamId || inv.sanPham?.id,
          khoHangId: inv.khoHangId || inv.khoHang?.id,
          sku: inv.sku || inv.sanPham?.sku || `SP${inv.id}`,
          tenHangHoa: inv.tenSanPham || inv.sanPham?.tenSanPham || 'Sản phẩm ' + inv.id,
          tenKho: inv.tenKho || inv.khoHang?.tenKho || 'Kho Tổng Trung Tâm',
          donViTinh: inv.donViTinh || inv.sanPham?.donViTinh || 'Cái',
          soLuongThucTe: inv.soLuongThucTe ?? 0,
          soLuongKhaDung: inv.soLuongKhaDung ?? 0,
          soLuongCanhBao: inv.soLuongToiThieu ?? 10,
          soLuongToiDa: inv.soLuongToiDa ?? 1000,
          giaBanHienTai: inv.giaBanHienTai || 0,
        }));
        setInventoryList(mapped);
      } else {
        setInventoryList([]);
      }
    } catch (e) {
      console.warn('Lỗi lấy dữ liệu tồn kho:', e.message);
      setIsBackendConnected(false);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchStock();
  }, []);

  // KPIs
  const stats = useMemo(() => {
    const totalSKUs = inventoryList.length;
    const totalItems = inventoryList.reduce((acc, i) => acc + (i.soLuongThucTe || 0), 0);
    const lowStockCount = inventoryList.filter(i => i.soLuongThucTe > 0 && i.soLuongThucTe <= i.soLuongCanhBao).length;
    const outOfStockCount = inventoryList.filter(i => i.soLuongThucTe <= 0).length;
    const safeStockCount = inventoryList.filter(i => i.soLuongThucTe > i.soLuongCanhBao).length;

    return { totalSKUs, totalItems, lowStockCount, outOfStockCount, safeStockCount };
  }, [inventoryList]);

  // Lọc dữ liệu
  const filteredItems = useMemo(() => {
    return inventoryList.filter(item => {
      const q = searchTerm.toLowerCase();
      const matchSearch = 
        (item.tenHangHoa || '').toLowerCase().includes(q) ||
        (item.sku || '').toLowerCase().includes(q) ||
        (item.tenKho || '').toLowerCase().includes(q);

      if (!matchSearch) return false;

      // Lọc theo kho
      if (selectedWarehouse !== 'ALL' && String(item.khoHangId) !== String(selectedWarehouse)) {
        return false;
      }

      // Lọc theo trạng thái
      if (filterStatus === 'LOW') {
        return item.soLuongThucTe > 0 && item.soLuongThucTe <= item.soLuongCanhBao;
      }
      if (filterStatus === 'OUT') {
        return item.soLuongThucTe <= 0;
      }
      if (filterStatus === 'SAFE') {
        return item.soLuongThucTe > item.soLuongCanhBao;
      }

      return true;
    });
  }, [inventoryList, searchTerm, selectedWarehouse, filterStatus]);

  // [PHÂN TRANG] Tự động quay về trang 1 mỗi khi người dùng thay đổi từ khóa hoặc bộ lọc
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, filterStatus, selectedWarehouse]);

  // [PHÂN TRANG] Tính tổng số trang (ít nhất là 1 trang)
  const totalPages = Math.max(1, Math.ceil(filteredItems.length / ITEMS_PER_PAGE));

  // [PHÂN TRANG] Đảm bảo trang hiện tại không bao giờ vượt quá tổng số trang thực tế
  const safeCurrentPage = Math.min(currentPage, totalPages);

  // [PHÂN TRANG] Cắt lấy đúng 10 sản phẩm cho trang hiện tại
  const paginatedItems = useMemo(() => {
    const startIndex = (safeCurrentPage - 1) * ITEMS_PER_PAGE;
    const endIndex = startIndex + ITEMS_PER_PAGE;
    return filteredItems.slice(startIndex, endIndex);
  }, [filteredItems, safeCurrentPage]);

  // [PHÂN TRANG] Tính số thứ tự sản phẩm bắt đầu và kết thúc để hiển thị ở chân bảng (VD: 1 - 10)
  const startItemIndex = filteredItems.length === 0 ? 0 : (safeCurrentPage - 1) * ITEMS_PER_PAGE + 1;
  const endItemIndex = Math.min(safeCurrentPage * ITEMS_PER_PAGE, filteredItems.length);

  // [PHÂN TRANG] Hàm tạo danh sách số trang hiển thị thông minh (có dấu '...' nếu quá nhiều trang)
  const getPageNumbers = () => {
    if (totalPages <= 5) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }

    const pages = [1];
    if (safeCurrentPage > 3) pages.push('...');

    const start = Math.max(2, safeCurrentPage - 1);
    const end = Math.min(totalPages - 1, safeCurrentPage + 1);
    for (let i = start; i <= end; i++) {
      pages.push(i);
    }

    if (safeCurrentPage < totalPages - 2) pages.push('...');
    pages.push(totalPages);
    return pages;
  };

  // [PHÂN TRANG] Hàm xử lý chuyển trang an toàn
  const handlePageChange = (newPage) => {
    if (newPage >= 1 && newPage <= totalPages) {
      setCurrentPage(newPage);
    }
  };

  // Nếu đang chọn Kho Cửa Hàng khi điều chỉnh kiểm kê, chỉ cho phép chọn các mặt hàng đã từng nhập qua Hợp đồng B2B
  const selectedAdjustWarehouse = useMemo(
    () => warehouses.find(w => String(w.id) === String(formData.khoHangId)),
    [warehouses, formData.khoHangId]
  );
  const isStoreWarehouseSelected =
    (selectedAdjustWarehouse?.loaiHinh || '').toUpperCase() === 'KHO_CUA_HANG';
  const selectableAdjustProducts = useMemo(() => {
    if (!isStoreWarehouseSelected || selectedStock) return products;
    const existingIds = new Set(
      inventoryList
        .filter(inv => String(inv.khoHangId) === String(formData.khoHangId))
        .map(inv => String(inv.sanPhamId))
    );
    return products.filter(p => existingIds.has(String(p.id)));
  }, [isStoreWarehouseSelected, selectedStock, products, inventoryList, formData.khoHangId]);

  const handleOpenAdjust = (stock) => {
    setSelectedStock(stock);
    setFormData({
      sanPhamId: stock.sanPhamId || products[0]?.id || '',
      khoHangId: stock.khoHangId || warehouses[0]?.id || '',
      soLuong: 1,
      loaiDieuChinh: 'KIEM_KE_THUA',
      maChungTu: '',
    });
    setIsAdjustModalOpen(true);
  };

  const handleOpenNewStock = () => {
    setSelectedStock(null);
    const centralWh = warehouses.find(w => (w.loaiHinh || '').toUpperCase() === 'KHO_TONG') || warehouses[0];
    setFormData({
      sanPhamId: products[0]?.id || '',
      khoHangId: centralWh?.id || '',
      soLuong: 1,
      loaiDieuChinh: 'KIEM_KE_THUA',
      maChungTu: '',
    });
    setIsAdjustModalOpen(true);
  };

  const handleOpenCard = async (stock) => {
    setSelectedStock(stock);
    setIsCardModalOpen(true);
    setStockCards([]);
    if (stock.sanPhamId) {
      try {
        setIsLoadingCards(true);
        const res = await wmsCoreService.getStockCards({ 
          hangHoaId: stock.sanPhamId,
          khoId: stock.khoHangId,
          sanPhamId: stock.sanPhamId,
          khoHangId: stock.khoHangId 
        });
        if (Array.isArray(res)) {
          setStockCards(res);
        }
      } catch (err) {
        console.warn('Lỗi tải thẻ kho:', err.message);
      } finally {
        setIsLoadingCards(false);
      }
    }
  };

  const handleSubmitAdjust = async (e) => {
    e.preventDefault();
    if (!formData.sanPhamId || !formData.khoHangId) {
      alert('Vui lòng chọn sản phẩm và kho hàng!');
      return;
    }

    try {
      const payload = {
        sanPhamId: Number(formData.sanPhamId),
        khoHangId: Number(formData.khoHangId),
        soLuong: Number(formData.soLuong),
        loaiDieuChinh: formData.loaiDieuChinh || 'KIEM_KE_THUA',
        maChungTu: formData.maChungTu?.trim() || undefined,
      };

      await wmsCoreService.addStock(payload);
      alert('Đã ghi nhận điều chỉnh kiểm kê (NHẬP BỔ SUNG) thành công!');
      setIsAdjustModalOpen(false);
      fetchStock();
    } catch (err) {
      alert('Không thể điều chỉnh tồn kho: ' + (err.response?.data || err.message));
    }
  };

  // Hàm xử lý khi nhấn nút "+" để yêu cầu nhập hàng
  const handleRequestImport = (item) => {
    const suggestQty = item.soLuongToiDa ? (item.soLuongToiDa - item.soLuongThucTe) : 10;
    const qtyToImport = suggestQty > 0 ? suggestQty : 10;
    
    const isOutOfStock = item.soLuongThucTe <= 0;
    const displayStatus = isOutOfStock ? 'Hết Hàng' : 'Cạn Kho';

    const centralWh = warehouses.find(w => {
      const type = (w.loaiHinh || '').toUpperCase();
      const code = (w.maKho || '').toUpperCase();
      const name = (w.tenKho || '').toUpperCase();
      return type === 'KHO_TONG' || (code.startsWith('KHO-') && !name.includes('SHOP') && !name.includes('STORE'));
    });

    navigate('/import-notes/create', {
      state: {
        requestImportItem: {
          sanPhamId: item.sanPhamId,
          khoHangId: centralWh ? centralWh.id : item.khoHangId,
          soLuong: qtyToImport,
          tonThucTe: item.soLuongThucTe,
          trangThai: displayStatus
        }
      }
    });
  };

  return (
    <div className="inv-page">
      {/* 1. Header tinh gọn */}
      <div className="inv-top-bar">
        <div>
          <h1 className="inv-title">Quản Lý Tồn Kho & Thẻ Kho</h1>
          <p className="inv-subtitle">
            Theo dõi thời gian thực số lượng tồn thực tế, khả dụng và biến động thẻ kho
          </p>
        </div>
        <div className="inv-top-actions">
          <button 
            className="btn-secondary" 
            onClick={fetchStock} 
            disabled={isLoading}
            title="Đồng bộ dữ liệu"
          >
            <FiRefreshCw className={isLoading ? 'spin-icon' : ''} size={14} /> 
            <span>{isBackendConnected ? 'Đã Kết Nối (8081)' : 'Đồng Bộ'}</span>
          </button>
          <button
            className="btn-primary"
            onClick={handleOpenNewStock}
            title="Điều chỉnh tăng sau kiểm kê thực tế hoặc hoàn trả nguyên vẹn vào kho"
          >
            <FiPlus size={16} />
            <span>Điều Chỉnh Kiểm Kê (+)</span>
          </button>
        </div>
      </div>

      {/* 2. KPI Cards gọn gàng, hiệu suất cao */}
      <div className="inv-kpi-grid">
        <div className="inv-kpi-card">
          <div className="inv-kpi-info">
            <span className="inv-kpi-label">Tổng Mặt Hàng (SKU)</span>
            <div className="inv-kpi-val">{stats.totalSKUs}</div>
          </div>
          <div className="inv-kpi-icon icon-box">
            <FiBox size={18} />
          </div>
        </div>

        <div className="inv-kpi-card">
          <div className="inv-kpi-info">
            <span className="inv-kpi-label">Tổng Sản Lượng Tồn</span>
            <div className="inv-kpi-val">{stats.totalItems.toLocaleString('vi-VN')}</div>
          </div>
          <div className="inv-kpi-icon icon-layers">
            <FiLayers size={18} />
          </div>
        </div>

        <div className="inv-kpi-card">
          <div className="inv-kpi-info">
            <span className="inv-kpi-label">Tồn Kho Đủ Định Mức</span>
            <div className="inv-kpi-val text-success">{stats.safeStockCount}</div>
          </div>
          <div className="inv-kpi-icon icon-check">
            <FiCheckCircle size={18} />
          </div>
        </div>

        <div className="inv-kpi-card">
          <div className="inv-kpi-info">
            <span className="inv-kpi-label">Cần Bổ Sung Gấp</span>
            <div className={`inv-kpi-val ${stats.lowStockCount > 0 ? 'text-danger' : 'text-muted'}`}>
              {stats.lowStockCount + stats.outOfStockCount}
            </div>
          </div>
          <div className={`inv-kpi-icon ${stats.lowStockCount > 0 ? 'icon-alert' : 'icon-muted'}`}>
            <FiAlertTriangle size={18} />
          </div>
        </div>
      </div>

      {/* 3. Toolbar: Tìm kiếm + Lọc trạng thái + Lọc kho */}
      <div className="inv-toolbar">
        <div className="inv-search-wrap">
          <FiSearch className="search-icon" size={15} />
          <input 
            type="text" 
            placeholder="Tìm theo SKU, tên sản phẩm hoặc kho..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
          {searchTerm && (
            <button className="clear-search-btn" onClick={() => setSearchTerm('')}>
              <FiX size={14} />
            </button>
          )}
        </div>

        <div className="inv-filter-pills">
          <button 
            className={`pill-btn ${filterStatus === 'ALL' ? 'active' : ''}`}
            onClick={() => setFilterStatus('ALL')}
          >
            Tất Cả ({inventoryList.length})
          </button>
          <button 
            className={`pill-btn ${filterStatus === 'SAFE' ? 'active' : ''}`}
            onClick={() => setFilterStatus('SAFE')}
          >
            An Toàn ({stats.safeStockCount})
          </button>
          <button 
            className={`pill-btn warn ${filterStatus === 'LOW' ? 'active' : ''}`}
            onClick={() => setFilterStatus('LOW')}
          >
            Dưới Ngưỡng ({stats.lowStockCount})
          </button>
          <button 
            className={`pill-btn danger ${filterStatus === 'OUT' ? 'active' : ''}`}
            onClick={() => setFilterStatus('OUT')}
          >
            Hết Hàng ({stats.outOfStockCount})
          </button>
        </div>

        <div className="inv-warehouse-select">
          <select 
            value={selectedWarehouse}
            onChange={(e) => setSelectedWarehouse(e.target.value)}
          >
            <option value="ALL">Tất cả kho bãi ({warehouses.length})</option>
            {warehouses.map(w => (
              <option key={w.id} value={w.id}>{w.tenKho}</option>
            ))}
          </select>
        </div>
      </div>

      {/* 4. Bảng Dữ Liệu Tồn Kho Tinh Gọn */}
      <div className="inv-table-card">
        <table className="inv-data-table">
          <thead>
            <tr>
              <th style={{ width: '130px' }}>Mã SKU</th>
              <th>Tên Hàng Hóa & ĐVT</th>
              <th>Vị Trí Kho Lưu Trữ</th>
              <th style={{ textAlign: 'center', width: '120px' }}>Tồn Thực Tế</th>
              <th style={{ textAlign: 'center', width: '120px' }}>Khả Dụng</th>
              <th style={{ textAlign: 'center', width: '110px' }}>Ngưỡng T.Thiểu</th>
              <th style={{ textAlign: 'center', width: '140px' }}>Trạng Thái Kệ</th>
              <th style={{ textAlign: 'right', width: '110px' }}>Thao Tác</th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan="8" className="empty-cell">
                  <FiRefreshCw className="spin-icon" size={20} />
                  <p>Đang tải dữ liệu tồn kho...</p>
                </td>
              </tr>
            ) : paginatedItems.length === 0 ? (
              <tr>
                <td colSpan="8" className="empty-cell">
                  <FiBox size={32} style={{ opacity: 0.4 }} />
                  <p>Không tìm thấy mặt hàng nào phù hợp với bộ lọc.</p>
                </td>
              </tr>
            ) : (
              /* [PHÂN TRANG] Duyệt qua paginatedItems (tối đa 10 sản phẩm) thay vì filteredItems */
              paginatedItems.map((item) => {
                const isOutOfStock = item.soLuongThucTe <= 0;
                const isUnderMin = !isOutOfStock && item.soLuongThucTe <= item.soLuongCanhBao;
                const isOverMax = item.soLuongThucTe >= item.soLuongToiDa;

                return (
                  <tr key={item.id} className={isOutOfStock ? 'row-out' : isUnderMin ? 'row-warn' : ''}>
                    <td>
                      <span className="sku-pill">{item.sku}</span>
                    </td>
                    <td>
                      <div className="product-info-cell">
                        <span className="product-name">{item.tenHangHoa}</span>
                        <span className="product-unit">ĐVT: {item.donViTinh}</span>
                      </div>
                    </td>
                    <td>
                      <div className="warehouse-cell">
                        <FiMapPin size={13} className="wh-icon" />
                        <span>{item.tenKho}</span>
                      </div>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <span className="stock-qty-actual">{item.soLuongThucTe}</span>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <span className="stock-qty-avail">{item.soLuongKhaDung}</span>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      <span className="stock-qty-min">{item.soLuongCanhBao}</span>
                    </td>
                    <td style={{ textAlign: 'center' }}>
                      {isOutOfStock ? (
                        <span className="status-badge badge-danger">Hết Hàng</span>
                      ) : isUnderMin ? (
                        <span className="status-badge badge-warning">Cạn Kho (Cần Nhập)</span>
                      ) : isOverMax ? (
                        <span className="status-badge badge-info">Quá Tải Kệ</span>
                      ) : (
                        <span className="status-badge badge-success">Đủ Hàng</span>
                      )}
                    </td>
                    <td style={{ textAlign: 'right' }}>
                      <div className="action-btns">
                        {(isOutOfStock || isUnderMin) && (
                          <button 
                            className="btn-icon" 
                            title="Yêu cầu nhập hàng"
                            onClick={() => handleRequestImport(item)}
                          >
                            <FiPlus size={15} />
                          </button>
                        )}
                        <button 
                          className="btn-icon" 
                          title="Xem lịch sử thẻ kho"
                          onClick={() => handleOpenCard(item)}
                        >
                          <FiList size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>

        {/* [PHÂN TRANG] Chân bảng: Hiển thị thông tin số lượng + Cụm nút chuyển trang */}
        <div className="inv-table-footer">
          <span className="inv-footer-info">
            {filteredItems.length === 0 ? (
              <>Đang hiển thị <strong>0</strong> mặt hàng</>
            ) : (
              <>
                Đang hiển thị <strong>{startItemIndex} – {endItemIndex}</strong> trên tổng số{' '}
                <strong>{filteredItems.length}</strong> mặt hàng
                {filteredItems.length !== inventoryList.length && (
                  <> (lọc từ <strong>{inventoryList.length}</strong> mặt hàng)</>
                )}
              </>
            )}
          </span>

          {/* Chỉ hiển thị thanh chuyển trang khi có nhiều hơn 1 trang (> 10 sản phẩm) */}
          {totalPages > 1 && (
            <div className="inv-pagination">
              <button
                type="button"
                className="page-btn page-nav"
                onClick={() => handlePageChange(safeCurrentPage - 1)}
                disabled={safeCurrentPage === 1}
                title="Trang trước"
              >
                <FiChevronLeft size={14} />
                <span>Trước</span>
              </button>

              <div className="page-numbers">
                {getPageNumbers().map((page, index) =>
                  page === '...' ? (
                    <span key={`ellipsis-${index}`} className="page-ellipsis">
                      ...
                    </span>
                  ) : (
                    <button
                      type="button"
                      key={page}
                      className={`page-btn ${safeCurrentPage === page ? 'active' : ''}`}
                      onClick={() => handlePageChange(page)}
                    >
                      {page}
                    </button>
                  )
                )}
              </div>

              <button
                type="button"
                className="page-btn page-nav"
                onClick={() => handlePageChange(safeCurrentPage + 1)}
                disabled={safeCurrentPage === totalPages}
                title="Trang sau"
              >
                <span>Sau</span>
                <FiChevronRight size={14} />
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 5. Modal Điều Chỉnh Tăng Kiểm Kê / Hoàn Trả Nội Bộ */}
      <Modal 
        isOpen={isAdjustModalOpen} 
        onClose={() => setIsAdjustModalOpen(false)}
        title={selectedStock ? `Điều Chỉnh Kiểm Kê: ${selectedStock.tenHangHoa}` : "Điều Chỉnh Tăng Sau Kiểm Kê / Hoàn Trả"}
      >
        <form onSubmit={handleSubmitAdjust} className="inv-modal-form">
          <div
            style={{
              background: '#fffbeb',
              border: '1px solid #fde68a',
              borderRadius: '8px',
              padding: '10px 12px',
              marginBottom: '14px',
              fontSize: '12.5px',
              color: '#92400e',
              lineHeight: 1.5,
            }}
          >
            <strong>Nguyên tắc kiểm kê nội bộ:</strong> Chỉ dùng khi kiểm kê thực tế thừa so với sổ sách hoặc nhập lại hàng hoàn trả nguyên vẹn. Nhập hàng thương mại từ Nhà cung cấp phải qua <em>Phiếu Nhập Kho</em>; Kho cửa hàng chỉ nhận hàng mới qua <em>Hợp đồng cung ứng B2B</em>.
          </div>

          <div className="form-item">
            <label>Kho Lưu Trữ (*)</label>
            <select 
              value={formData.khoHangId} 
              onChange={(e) => {
                const nextWhId = e.target.value;
                setFormData(prev => ({ ...prev, khoHangId: nextWhId, sanPhamId: selectedStock ? prev.sanPhamId : '' }));
              }}
              required
              disabled={!!selectedStock}
            >
              <option value="">-- Chọn kho lưu trữ --</option>
              {warehouses.map(w => (
                <option key={w.id} value={w.id}>
                  {w.tenKho} ({w.maKho}){(w.loaiHinh || '').toUpperCase() === 'KHO_CUA_HANG' ? ' - Kho Cửa Hàng' : ' - Kho Tổng'}
                </option>
              ))}
            </select>
          </div>

          <div className="form-item">
            <label>Sản Phẩm (*)</label>
            <select 
              value={formData.sanPhamId} 
              onChange={(e) => setFormData(prev => ({ ...prev, sanPhamId: e.target.value }))}
              required
              disabled={!!selectedStock}
            >
              <option value="">
                {isStoreWarehouseSelected && selectableAdjustProducts.length === 0
                  ? '-- Cửa hàng chưa có sản phẩm nào từ Hợp đồng B2B --'
                  : '-- Chọn sản phẩm --'}
              </option>
              {selectableAdjustProducts.map(p => (
                <option key={p.id} value={p.id}>
                  {p.tenSanPham || p.tenHangHoa} [{p.sku || `SP${p.id}`}]
                </option>
              ))}
            </select>
          </div>

          <div className="form-item">
            <label>Lý Do Nghiệp Vụ (*)</label>
            <select
              value={formData.loaiDieuChinh}
              onChange={(e) => setFormData(prev => ({ ...prev, loaiDieuChinh: e.target.value }))}
              required
            >
              <option value="KIEM_KE_THUA">Kiểm kê thực tế — Chênh lệch thừa so với sổ sách (KK)</option>
              <option value="HOAN_TRA_NGUYEN_VEN">Hoàn trả nội bộ — Hàng hoàn trả nguyên vẹn vào kho (HT)</option>
            </select>
          </div>

          <div className="form-item">
            <label>Mã Biên Bản / Chứng Từ (tùy chọn)</label>
            <input
              type="text"
              value={formData.maChungTu}
              onChange={(e) => setFormData(prev => ({ ...prev, maChungTu: e.target.value }))}
              placeholder="VD: KK-2026-01 (để trống để tự sinh mã)"
              maxLength={50}
            />
          </div>

          <div className="form-item">
            <label>Số Lượng Điều Chỉnh Tăng (*)</label>
            <input 
              type="number" 
              min="1"
              value={formData.soLuong} 
              onChange={(e) => setFormData(prev => ({ ...prev, soLuong: e.target.value }))}
              required
              placeholder="Nhập số lượng thừa / hoàn trả..."
            />
          </div>

          <div className="modal-actions">
            <button type="button" className="btn-secondary" onClick={() => setIsAdjustModalOpen(false)}>
              Hủy Bỏ
            </button>
            <button type="submit" className="btn-primary">
              <FiCheck size={16} /> Xác Nhận Điều Chỉnh
            </button>
          </div>
        </form>
      </Modal>

      {/* 6. Modal Thẻ Kho Chi Tiết */}
      <Modal 
        isOpen={isCardModalOpen} 
        onClose={() => setIsCardModalOpen(false)}
        title={`Thẻ Kho Vật Lý - ${selectedStock?.sku}`}
      >
        <div className="stock-card-modal">
          <div className="stock-meta-box">
            <div>
              <span className="meta-label">Mặt Hàng</span>
              <strong className="meta-val">{selectedStock?.tenHangHoa}</strong>
            </div>
            <div>
              <span className="meta-label">Kho Lưu Trữ</span>
              <strong className="meta-val">{selectedStock?.tenKho}</strong>
            </div>
            <div>
              <span className="meta-label">Tồn Thực Tế</span>
              <span className="meta-val-badge">{selectedStock?.soLuongThucTe} {selectedStock?.donViTinh}</span>
            </div>
            <div>
              <span className="meta-label">Khả Dụng Bán</span>
              <span className="meta-val-badge green">{selectedStock?.soLuongKhaDung} {selectedStock?.donViTinh}</span>
            </div>
          </div>

          <div className="stock-logs-section">
            <h4>Lịch Sử Biến Động Thẻ Kho</h4>
            {isLoadingCards ? (
              <p className="loading-text"><FiRefreshCw className="spin-icon" size={14} /> Đang tải lịch sử thẻ kho...</p>
            ) : stockCards.length === 0 ? (
              <div className="empty-logs">
                <FiList size={22} />
                <p>Chưa có bản ghi biến động xuất/nhập/điều chuyển trực tiếp cho mặt hàng này tại kho.</p>
                <small>Hệ thống tự động ghi thẻ kho mỗi khi xác nhận Phiếu Nhập, Phiếu Xuất hoặc Điều Chuyển.</small>
              </div>
            ) : (
              <div className="logs-table-wrap">
                <table className="logs-table">
                  <thead>
                    <tr>
                      <th>Thời Gian</th>
                      <th>Loại Giao Dịch</th>
                      <th>Chứng Từ</th>
                      <th style={{ textAlign: 'right' }}>Thay Đổi</th>
                      <th style={{ textAlign: 'right' }}>Tồn Sau</th>
                    </tr>
                  </thead>
                  <tbody>
                    {stockCards.map(c => {
                      const isNhap = (c.loaiGiaoDich || '').toUpperCase().includes('NHẬP') || (c.loaiGiaoDich || '').toUpperCase().includes('NHAP');
                      const qtyChange = c.soLuongBienDong != null ? c.soLuongBienDong : (c.soLuong || 0);
                      const postQty = c.soLuongSauBienDong != null ? c.soLuongSauBienDong : (c.tonCuoiKy ?? '—');
                      return (
                        <tr key={c.id}>
                          <td>{c.ngayTao ? new Date(c.ngayTao).toLocaleString('vi-VN') : '—'}</td>
                          <td>
                            <span className={`log-type ${isNhap ? 'in' : 'out'}`}>
                              {isNhap ? <FiArrowDownRight size={12} /> : <FiArrowUpRight size={12} />}
                              {c.loaiGiaoDich}
                            </span>
                          </td>
                          <td><span className="sku-badge" style={{ fontSize: '11px' }}>{c.maChungTu || '—'}</span></td>
                          <td style={{ textAlign: 'right', fontWeight: 700, color: isNhap ? '#059669' : '#dc2626' }}>
                            {isNhap ? `+${qtyChange}` : `-${qtyChange}`}
                          </td>
                          <td style={{ textAlign: 'right', fontWeight: 700, color: '#0f172a' }}>{postQty}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </Modal>
    </div>
  );
};

export default InventoryStock;