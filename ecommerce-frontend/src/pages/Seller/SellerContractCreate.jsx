// src/pages/Seller/SellerContractCreate.jsx
import React, { useState, useEffect, useMemo } from 'react';
import { useNavigate, useOutletContext, Link } from 'react-router-dom';
import { marketplaceService } from '../../services/marketplaceService';
import { 
  FiArrowLeft, FiPackage, FiShoppingBag, FiCheck, FiSend, 
  FiAlertCircle, FiSearch, FiTruck, FiShield, FiFileText, FiPlus, FiMinus, FiTrash2,
  FiFilter, FiRotateCcw, FiTrendingUp
} from 'react-icons/fi';
import './SellerContractCreate.css';

// Tính mức phụ phí xuất kho 1% - 5% tùy thời điểm (đồng bộ công thức với SupplyContractService)
const getTimeMarkupPercent = (productId) => {
  const hourSlot = Math.floor(Date.now() / (1000 * 60 * 60));
  const idPart = Number(productId || 0);
  return ((hourSlot + idPart) % 5) + 1;
};

// Suy luận loại sản phẩm khi danh mục trong DB chưa được gán
const resolveProductType = (rawCategory, productName) => {
  if (rawCategory && String(rawCategory).trim() && rawCategory !== 'Thiết bị công nghệ') {
    return String(rawCategory).trim();
  }
  const name = (productName || '').toLowerCase();
  if (name.includes('laptop')) return 'Laptop';
  if (name.includes('bàn phím') || name.includes('keyboard')) return 'Bàn phím';
  if (name.includes('chuột') || name.includes('mouse')) return 'Chuột';
  if (name.includes('màn hình') || name.includes('monitor')) return 'Màn hình';
  if (name.includes('tai nghe') || name.includes('headset')) return 'Tai nghe';
  if (name.includes('ssd') || name.includes('ram') || name.includes('card') || name.includes('vga')) return 'Linh kiện PC';
  return 'Thiết bị công nghệ';
};

const SellerContractCreate = () => {
  const { storeId, currentStore, currentSeller } = useOutletContext();
  const navigate = useNavigate();

  const [step, setStep] = useState(1); // 1: Chọn sản phẩm, 2: Xem xét điều khoản & Gửi yêu cầu
  const [centralWarehouse, setCentralWarehouse] = useState(null);
  const [masterProducts, setMasterProducts] = useState([]);
  const [loadingWarehouse, setLoadingWarehouse] = useState(true);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  // Bộ lọc
  const [productSearch, setProductSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [supplierFilter, setSupplierFilter] = useState('ALL');

  // Danh sách hàng được chọn: { [sanPhamId]: quantity }
  const [selectedItems, setSelectedItems] = useState({});

  // 1. Tải thông tin Kho Tổng Trung Tâm
  useEffect(() => {
    const initData = async () => {
      setLoadingWarehouse(true);
      try {
        const wh = await marketplaceService.getSingleCentralWarehouse();
        setCentralWarehouse(wh);
        const whId = wh?.id || 1;
        await loadWarehouseInventory(whId);
      } catch (err) {
        console.warn('Lỗi nạp kho tổng:', err);
        await loadWarehouseInventory(1);
      } finally {
        setLoadingWarehouse(false);
      }
    };

    initData();
  }, []);

  // 2. Tải danh sách sản phẩm thực tế trong Kho Tổng + thông tin NCC & giá nhập gốc
  const loadWarehouseInventory = async (whId) => {
    setLoadingProducts(true);
    try {
      const [inventoryList, masterCatalog, suppliersList] = await Promise.all([
        marketplaceService.getWarehouseInventory(whId),
        marketplaceService.getMasterProducts(),
        marketplaceService.getSuppliers(),
      ]);

      const productMap = new Map((masterCatalog || []).map((mp) => [Number(mp.id), mp]));
      const supplierMap = new Map((suppliersList || []).map((s) => [Number(s.id), s.tenNhaCungCap]));

      const mapped = (inventoryList || []).map((p) => {
        const spId = Number(p.sanPhamId || p.id);
        const master = productMap.get(spId);
        const qty = p.soLuongKhaDung !== undefined
          ? p.soLuongKhaDung
          : (p.soLuongTonKho !== undefined ? p.soLuongTonKho : (p.soLuongThucTe || 0));
        const tenHangHoa = p.tenSanPham || p.tenHangHoa || master?.tenSanPham || 'Sản phẩm kho tổng';
        const giaBan = Number(p.giaBan || p.giaBanHienTai || master?.giaBan || 0);
        const baseGiaNhap = Number(master?.giaNhap || p.giaNhap || 0);
        const hasRealCost = baseGiaNhap > 0;
        const markupPercent = hasRealCost ? getTimeMarkupPercent(spId) : 0;
        const donGiaHopDong = hasRealCost
          ? Math.round(baseGiaNhap * (1 + markupPercent / 100))
          : (giaBan > 0 ? Math.round(giaBan * 0.9) : 0);

        const nccId = master?.nhaCungCapId ?? p.nhaCungCapId ?? null;
        const tenNhaCungCap = (nccId && supplierMap.get(Number(nccId)))
          || (nccId ? `Nhà cung cấp #${nccId}` : 'Kho Tổng CTUT');
        const loaiSanPham = resolveProductType(p.danhMuc || master?.tenDanhMuc, tenHangHoa);

        return {
          id: spId,
          sanPhamId: spId,
          sku: p.sku || master?.sku || `SP00${spId}`,
          tenHangHoa,
          donViTinh: p.donViTinh || master?.donViTinh || 'Cái',
          giaBan,
          giaNhapGoc: hasRealCost ? baseGiaNhap : donGiaHopDong,
          giaHopDong: donGiaHopDong,
          markupPercent,
          soLuongTonKho: qty,
          danhMuc: loaiSanPham,
          nhaCungCapId: nccId,
          tenNhaCungCap,
          hinhAnh: p.hinhAnh || master?.hinhAnh || '',
        };
      });
      setMasterProducts(mapped);
    } catch (err) {
      console.error('Lỗi tải sản phẩm trong kho:', err);
      setMasterProducts([]);
    } finally {
      setLoadingProducts(false);
    }
  };

  // Danh sách loại sản phẩm & nhà cung cấp duy nhất
  const categories = useMemo(() => {
    const set = new Set();
    masterProducts.forEach((p) => {
      if (p.danhMuc) set.add(p.danhMuc);
    });
    return ['ALL', ...Array.from(set)];
  }, [masterProducts]);

  const suppliers = useMemo(() => {
    const set = new Set();
    masterProducts.forEach((p) => {
      if (p.tenNhaCungCap) set.add(p.tenNhaCungCap);
    });
    return ['ALL', ...Array.from(set)];
  }, [masterProducts]);

  // Lọc sản phẩm
  const filteredProducts = useMemo(() => {
    const q = productSearch.toLowerCase().trim();
    return masterProducts.filter((p) => {
      const matchSearch = !q ||
        (p.tenHangHoa || '').toLowerCase().includes(q) ||
        (p.sku || '').toLowerCase().includes(q) ||
        (p.tenNhaCungCap || '').toLowerCase().includes(q);
      const matchCategory = categoryFilter === 'ALL' || p.danhMuc === categoryFilter;
      const matchSupplier = supplierFilter === 'ALL' || p.tenNhaCungCap === supplierFilter;
      return matchSearch && matchCategory && matchSupplier;
    });
  }, [masterProducts, productSearch, categoryFilter, supplierFilter]);

  const hasActiveFilters = productSearch.trim() !== '' || categoryFilter !== 'ALL' || supplierFilter !== 'ALL';
  const resetFilters = () => {
    setProductSearch('');
    setCategoryFilter('ALL');
    setSupplierFilter('ALL');
  };

  // Thay đổi số lượng nhập
  const handleQtyChange = (prodId, val, maxStock) => {
    const num = parseInt(val, 10);
    if (isNaN(num) || num <= 0) {
      const next = { ...selectedItems };
      delete next[prodId];
      setSelectedItems(next);
    } else {
      const bounded = Math.min(num, maxStock > 0 ? maxStock : num);
      setSelectedItems((prev) => ({
        ...prev,
        [prodId]: bounded,
      }));
    }
  };

  const handleQuickAdd = (prodId, currentQty, maxStock, delta) => {
    const current = currentQty || 0;
    const nextVal = current + delta;
    handleQtyChange(prodId, nextVal, maxStock);
  };

  // Danh sách các mặt hàng đã chọn
  const selectedItemsList = useMemo(() => {
    return Object.keys(selectedItems).map((id) => {
      const prod = masterProducts.find((p) => Number(p.id) === Number(id));
      const qty = selectedItems[id];
      const wholesalePrice = prod?.giaHopDong ?? prod?.giaNhapGoc ?? (prod?.giaBan ? Math.round(prod.giaBan * 0.9) : 1000000);
      return {
        sanPhamId: Number(id),
        sku: prod?.sku || `SP00${id}`,
        tenHangHoa: prod?.tenHangHoa || 'Sản phẩm',
        donViTinh: prod?.donViTinh || 'Cái',
        soLuong: qty,
        donGiaSi: wholesalePrice,
        markupPercent: prod?.markupPercent || 0,
        thanhTien: wholesalePrice * qty,
        hinhAnh: prod?.hinhAnh || '',
        danhMuc: prod?.danhMuc || '',
        tenNhaCungCap: prod?.tenNhaCungCap || '',
        maxStock: prod?.soLuongTonKho || 0,
      };
    });
  }, [selectedItems, masterProducts]);

  const totalQuantity = selectedItemsList.reduce((sum, item) => sum + item.soLuong, 0);
  const totalAmount = selectedItemsList.reduce((sum, item) => sum + item.thanhTien, 0);

  // Gửi yêu cầu hợp đồng nhập hàng
  const handleSubmitContract = async () => {
    if (selectedItemsList.length === 0) {
      setErrorMessage('Vui lòng chọn ít nhất 1 mặt hàng để gửi yêu cầu nhập!');
      return;
    }

    if (!storeId) {
      setErrorMessage('Không xác định được gian hàng của bạn. Vui lòng thử lại!');
      return;
    }

    setIsSubmitting(true);
    setErrorMessage('');

    try {
      const payload = {
        storeId: Number(storeId),
        khoTongId: centralWarehouse?.id || null,
        nguoiYeuCau: currentSeller?.hoTen || currentSeller?.taiKhoan || 'Chủ Gian Hàng',
        chucVuYeuCau: 'Chủ Cửa Hàng / Đại Diện Gian Hàng',
        danhSachHang: selectedItemsList.map((i) => ({
          sanPhamId: i.sanPhamId,
          soLuong: i.soLuong,
        })),
      };

      const res = await marketplaceService.createSupplyContractRequest(payload);
      const code = res?.maHopDong || 'HĐ Mới';

      navigate('/seller/contracts', {
        state: {
          justCreated: true,
          message: `🎉 Đã tạo thành công hợp đồng nhập hàng ${code}! Hệ thống đã tự động duyệt để bạn ký số ngay và chuyển Kho Tổng.`
        }
      });
    } catch (err) {
      console.error('Lỗi gửi yêu cầu hợp đồng:', err);
      setErrorMessage(err.message || 'Lỗi gửi yêu cầu hợp đồng đến hệ thống!');
      setIsSubmitting(false);
    }
  };

  return (
    <div className="contract-create-page">
      {/* Top Header & Navigation */}
      <div className="create-page-header">
        <Link to="/seller/contracts" className="btn-back-link">
          <FiArrowLeft size={18} /> Danh sách hợp đồng
        </Link>
        <div className="header-titles">
          <h1>Lập Yêu Cầu Hợp Đồng Nhập Hàng</h1>
          <p>Nhập hàng từ Kho Tổng Trung Tâm (Bên A) về Kho Gian Hàng Độc Lập (Bên B)</p>
        </div>
      </div>

      {/* Stepper Chỉ báo tiến trình */}
      <div className="stepper-container">
        <div className={`step-item ${step === 1 ? 'active' : 'completed'}`} onClick={() => setStep(1)}>
          <div className="step-circle">{step > 1 ? <FiCheck size={16} /> : '1'}</div>
          <div className="step-text">
            <strong>Bước 1: Chọn Hàng Hóa</strong>
            <small>Chọn danh sách sản phẩm & số lượng</small>
          </div>
        </div>
        <div className="step-line"></div>
        <div className={`step-item ${step === 2 ? 'active' : ''}`} onClick={() => selectedItemsList.length > 0 && setStep(2)}>
          <div className="step-circle">2</div>
          <div className="step-text">
            <strong>Bước 2: Xem Xét Hợp Đồng</strong>
            <small>Kiểm tra điều khoản & Xác nhận gửi</small>
          </div>
        </div>
      </div>

      {/* Thông báo lỗi nếu có */}
      {errorMessage && (
        <div className="contract-create-alert error">
          <FiAlertCircle size={18} />
          <span>{errorMessage}</span>
        </div>
      )}

      {/* BƯỚC 1: CHỌN SẢN PHẨM TỪ KHO TỔNG */}
      {step === 1 && (
        <div className="create-step-layout">
          {/* Cột Trái: Danh mục sản phẩm Kho Tổng */}
          <div className="products-selection-panel">
            {/* Filter Bar */}
            <div className="panel-filter-bar">
              <div className="filter-top-row">
                <div className="search-box">
                  <FiSearch className="search-icon" size={17} />
                  <input
                    type="text"
                    placeholder="Tìm theo tên sản phẩm, mã SKU, nhà cung cấp..."
                    value={productSearch}
                    onChange={(e) => setProductSearch(e.target.value)}
                  />
                </div>

                <div className="filter-selects-row">
                  <div className="filter-select-wrap">
                    <FiFilter size={14} className="filter-select-icon" />
                    <select
                      aria-label="Lọc theo loại sản phẩm"
                      value={categoryFilter}
                      onChange={(e) => setCategoryFilter(e.target.value)}
                    >
                      <option value="ALL">Tất cả loại ({masterProducts.length})</option>
                      {categories
                        .filter((c) => c !== 'ALL')
                        .map((cat) => (
                          <option key={cat} value={cat}>
                            {cat}
                          </option>
                        ))}
                    </select>
                  </div>

                  <div className="filter-select-wrap">
                    <FiTruck size={14} className="filter-select-icon" />
                    <select
                      aria-label="Lọc theo nhà cung cấp"
                      value={supplierFilter}
                      onChange={(e) => setSupplierFilter(e.target.value)}
                    >
                      <option value="ALL">Tất cả nhà cung cấp</option>
                      {suppliers
                        .filter((s) => s !== 'ALL')
                        .map((sup) => (
                          <option key={sup} value={sup}>
                            {sup}
                          </option>
                        ))}
                    </select>
                  </div>

                  {hasActiveFilters && (
                    <button type="button" className="btn-reset-filters" onClick={resetFilters}>
                      <FiRotateCcw size={13} /> Đặt lại
                    </button>
                  )}
                </div>
              </div>

              <div className="category-tabs">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    className={`cat-pill ${categoryFilter === cat ? 'active' : ''}`}
                    onClick={() => setCategoryFilter(cat)}
                  >
                    {cat === 'ALL' ? 'Tất cả loại' : cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Warehouse source badge */}
            <div className="source-warehouse-banner">
              <FiTruck size={18} color="#2563eb" />
              <div className="source-banner-text">
                <strong>Nguồn cung ứng:</strong> {centralWarehouse?.tenKho || 'Kho Tổng Trung Tâm (KHO_TONG)'} • 
                <span className="address-text"> {centralWarehouse?.diaChi || 'Cần Thơ'}</span>
              </div>
              <span className="markup-info-pill" title="Giá xuất kho tăng 1% - 5% tùy thời điểm để Kho Tổng duy trì lợi tức vận hành">
                <FiTrendingUp size={13} /> Giá nhập gồm phụ phí xuất kho +1% – 5%
              </span>
            </div>

            {/* Products Table/Grid */}
            {loadingProducts ? (
              <div className="loading-state">
                <div className="spinner"></div>
                <p>Đang tải danh sách hàng hóa khả dụng trong Kho Tổng...</p>
              </div>
            ) : filteredProducts.length === 0 ? (
              <div className="empty-products-state">
                <FiPackage size={42} color="#94a3b8" />
                <h4>Không tìm thấy sản phẩm phù hợp</h4>
                <p>Vui lòng thử đổi từ khóa, loại sản phẩm hoặc nhà cung cấp khác.</p>
                {hasActiveFilters && (
                  <button type="button" className="btn-reset-filters" onClick={resetFilters} style={{ marginTop: '12px' }}>
                    <FiRotateCcw size={13} /> Xem tất cả sản phẩm
                  </button>
                )}
              </div>
            ) : (
              <div className="products-table-wrap">
                <div className="table-meta-bar">
                  <span>Hiển thị <strong>{filteredProducts.length}</strong> / {masterProducts.length} sản phẩm trong Kho Tổng</span>
                </div>
                <table className="products-table">
                  <thead>
                    <tr>
                      <th>Sản phẩm</th>
                      <th>Loại / Nhà cung cấp</th>
                      <th>Giá nhập hợp đồng (B2B)</th>
                      <th>Khả dụng Kho Tổng</th>
                      <th style={{ width: '180px', textAlign: 'center' }}>Số lượng yêu cầu</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredProducts.map((p) => {
                      const qty = selectedItems[p.id] || 0;
                      const isOutOfStock = p.soLuongTonKho <= 0;

                      return (
                        <tr key={p.id} className={qty > 0 ? 'selected-row' : ''}>
                          <td>
                            <div className="product-info-cell">
                              <div className="prod-thumbnail">
                                {p.hinhAnh ? (
                                  <img src={p.hinhAnh} alt={p.tenHangHoa} />
                                ) : (
                                  <FiPackage size={20} color="#94a3b8" />
                                )}
                              </div>
                              <div>
                                <strong className="prod-name">{p.tenHangHoa}</strong>
                                <span className="prod-sku">SKU: {p.sku} • {p.donViTinh}</span>
                              </div>
                            </div>
                          </td>
                          <td>
                            <div className="type-supplier-col">
                              <span className="category-pill">{p.danhMuc}</span>
                              <span className="supplier-pill">{p.tenNhaCungCap}</span>
                            </div>
                          </td>
                          <td>
                            <div className="price-cell-wrap">
                              <strong className="wholesale-price">
                                {(p.giaHopDong || 0).toLocaleString('vi-VN')} đ
                              </strong>
                              {p.markupPercent > 0 && (
                                <span className="markup-badge">+{p.markupPercent}% xuất kho</span>
                              )}
                            </div>
                            {p.giaNhapGoc > 0 && p.markupPercent > 0 && (
                              <small className="retail-ref">
                                Giá gốc kho: {p.giaNhapGoc.toLocaleString('vi-VN')} đ
                              </small>
                            )}
                            {p.giaBan > 0 && (
                              <small className="retail-ref">
                                Giá bán lẻ: {p.giaBan.toLocaleString('vi-VN')} đ
                              </small>
                            )}
                          </td>
                          <td>
                            <span className={`stock-badge ${isOutOfStock ? 'empty' : 'available'}`}>
                              {isOutOfStock ? 'Hết hàng' : `Còn ${p.soLuongTonKho} ${p.donViTinh}`}
                            </span>
                          </td>
                          <td>
                            <div className="quantity-controller">
                              <button
                                type="button"
                                className="qty-btn"
                                onClick={() => handleQuickAdd(p.id, qty, p.soLuongTonKho, -1)}
                                disabled={qty <= 0}
                              >
                                <FiMinus size={14} />
                              </button>
                              <input
                                type="number"
                                min="0"
                                max={p.soLuongTonKho}
                                value={qty || ''}
                                placeholder="0"
                                onChange={(e) => handleQtyChange(p.id, e.target.value, p.soLuongTonKho)}
                                disabled={isOutOfStock}
                              />
                              <button
                                type="button"
                                className="qty-btn"
                                onClick={() => handleQuickAdd(p.id, qty, p.soLuongTonKho, 1)}
                                disabled={isOutOfStock || qty >= p.soLuongTonKho}
                              >
                                <FiPlus size={14} />
                              </button>
                              {p.soLuongTonKho > 0 && (
                                <button
                                  type="button"
                                  className="max-btn"
                                  title="Chọn tối đa tồn kho"
                                  onClick={() => handleQtyChange(p.id, p.soLuongTonKho, p.soLuongTonKho)}
                                >
                                  Tối đa
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Cột Phải: Bảng tóm tắt đơn yêu cầu nhập hàng (Sticky) */}
          <div className="order-summary-panel">
            <div className="summary-card">
              <div className="summary-card-header">
                <h3>
                  <FiShoppingBag size={18} color="#2563eb" /> Giỏ Hàng Yêu Cầu
                </h3>
                <span className="items-count-pill">{selectedItemsList.length} mặt hàng</span>
              </div>

              {/* Thông tin 2 bên đối tác */}
              <div className="parties-summary-box">
                <div className="party-row">
                  <span className="party-label">Bên Cung Ứng (A):</span>
                  <strong>{centralWarehouse?.tenKho || 'Kho Tổng Trung Tâm'}</strong>
                </div>
                <div className="party-row">
                  <span className="party-label">Bên Tiếp Nhận (B):</span>
                  <strong>{currentStore?.tenKho || 'Gian hàng của bạn'} (#{storeId})</strong>
                </div>
              </div>

              {/* Danh sách các mặt hàng đã chọn */}
              <div className="selected-items-scroll">
                {selectedItemsList.length === 0 ? (
                  <div className="no-items-selected">
                    <FiPackage size={32} color="#cbd5e1" />
                    <p>Chưa có sản phẩm nào được chọn. Nhập số lượng ở cột bên trái để thêm vào danh sách.</p>
                  </div>
                ) : (
                  selectedItemsList.map((item) => (
                    <div key={item.sanPhamId} className="summary-item-row">
                      <div className="summary-item-details">
                        <div className="summary-item-title">{item.tenHangHoa}</div>
                        <div className="summary-item-sub">
                          {item.soLuong} {item.donViTinh} × {item.donGiaSi.toLocaleString('vi-VN')} đ
                        </div>
                      </div>
                      <div className="summary-item-right">
                        <strong>{item.thanhTien.toLocaleString('vi-VN')} đ</strong>
                        <button
                          type="button"
                          className="remove-item-btn"
                          onClick={() => handleQtyChange(item.sanPhamId, 0, item.maxStock)}
                          title="Xóa mặt hàng này"
                        >
                          <FiTrash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Tổng kết tiền */}
              <div className="summary-totals-box">
                <div className="total-row">
                  <span>Tổng số lượng sản phẩm:</span>
                  <strong>{totalQuantity} kiện / cái</strong>
                </div>
                <div className="total-row highlight">
                  <span>Tổng giá trị hợp đồng sỉ:</span>
                  <strong className="grand-total">{totalAmount.toLocaleString('vi-VN')} đ</strong>
                </div>
              </div>

              {/* Action Button */}
              <button
                type="button"
                className="btn-continue-step"
                disabled={selectedItemsList.length === 0}
                onClick={() => setStep(2)}
              >
                Tiếp Tục: Xem Hợp Đồng & Gửi Yêu Cầu <FiSend size={16} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* BƯỚC 2: XEM TRƯỚC VĂN BẢN HỢP ĐỒNG & XÁC NHẬN GỬI */}
      {step === 2 && (
        <div className="contract-preview-step">
          {/* Legal Document Card */}
          <div className="legal-contract-document">
            {/* Quốc hiệu & Tiêu ngữ */}
            <div className="doc-national-header">
              <h4>CỘNG HÒA XÃ HỘI CHỦ NGHĨA VIỆT NAM</h4>
              <p>Độc lập - Tự do - Hạnh phúc</p>
              <div className="doc-divider"></div>
            </div>

            {/* Tên Hợp Đồng */}
            <div className="doc-title-block">
              <h2>HỢP ĐỒNG CUNG ỨNG NỘI BỘ & ĐIỀU CHUYỂN HÀNG HÓA</h2>
              <span className="doc-sub">
                (Phân hệ B2B: Kho Tổng Trung Tâm CTUT WMS ➔ Gian Hàng Sàn TMĐT)
              </span>
              <div className="doc-meta-badge">
                Mã dự kiến: HDCU-{new Date().getFullYear()}/{currentStore?.maKho || 'STORE'}-AUTO
              </div>
            </div>

            {/* Thông tin Bên A và Bên B */}
            <div className="doc-parties-grid">
              <div className="doc-party-card">
                <div className="party-badge">BÊN A (BÊN CUNG ỨNG - KHO TỔNG)</div>
                <table className="party-table">
                  <tbody>
                    <tr>
                      <td>Đơn vị cung ứng:</td>
                      <td><strong>{centralWarehouse?.tenKho || 'Kho Tổng Trung Tâm CTUT Gear'}</strong></td>
                    </tr>
                    <tr>
                      <td>Mã kho nguồn:</td>
                      <td><code>{centralWarehouse?.maKho || 'KHO_TONG'}</code></td>
                    </tr>
                    <tr>
                      <td>Địa chỉ kho:</td>
                      <td>{centralWarehouse?.diaChi || '256 Nguyễn Văn Cừ, An Hòa, Cần Thơ'}</td>
                    </tr>
                    <tr>
                      <td>Hotline hỗ trợ:</td>
                      <td>{centralWarehouse?.soDienThoai || '1900 6868'}</td>
                    </tr>
                    <tr>
                      <td>Đại diện ký kết:</td>
                      <td>Ban Quản Trị Hệ Thống & Thủ Kho Tổng</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="doc-party-card">
                <div className="party-badge b">BÊN B (BÊN MUA HÀNG - GIAN HÀNG)</div>
                <table className="party-table">
                  <tbody>
                    <tr>
                      <td>Gian hàng nhận hàng:</td>
                      <td><strong>{currentStore?.tenKho || 'Gian hàng của bạn'}</strong></td>
                    </tr>
                    <tr>
                      <td>Mã kho gian hàng:</td>
                      <td><code>{currentStore?.maKho || `STORE-${storeId}`}</code></td>
                    </tr>
                    <tr>
                      <td>Địa chỉ cửa hàng:</td>
                      <td>{currentStore?.diaChi || currentSeller?.diaChi || 'Việt Nam'}</td>
                    </tr>
                    <tr>
                      <td>Người đại diện pháp luật:</td>
                      <td><strong>{currentSeller?.hoTen || currentSeller?.taiKhoan || 'Chủ Gian Hàng'}</strong></td>
                    </tr>
                    <tr>
                      <td>Số điện thoại liên hệ:</td>
                      <td>{currentSeller?.soDienThoai || currentStore?.soDienThoai || 'Chưa cập nhật'}</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Bảng chi tiết mặt hàng */}
            <div className="doc-table-section">
              <h4>ĐIỀU 1: DANH MỤC HÀNG HÓA & ĐƠN GIÁ CUNG ỨNG NỘI BỘ</h4>
              <table className="doc-items-table">
                <thead>
                  <tr>
                    <th>STT</th>
                    <th>Mã SKU</th>
                    <th>Tên Hàng Hóa / Thiết Bị</th>
                    <th>ĐVT</th>
                    <th style={{ textAlign: 'center' }}>Số Lượng</th>
                    <th style={{ textAlign: 'right' }}>Đơn Giá Sỉ (VNĐ)</th>
                    <th style={{ textAlign: 'right' }}>Thành Tiền (VNĐ)</th>
                  </tr>
                </thead>
                <tbody>
                  {selectedItemsList.map((item, idx) => (
                    <tr key={item.sanPhamId}>
                      <td style={{ textAlign: 'center' }}>{idx + 1}</td>
                      <td><code>{item.sku}</code></td>
                      <td><strong>{item.tenHangHoa}</strong></td>
                      <td>{item.donViTinh}</td>
                      <td style={{ textAlign: 'center' }}><strong>{item.soLuong}</strong></td>
                      <td style={{ textAlign: 'right' }}>{item.donGiaSi.toLocaleString('vi-VN')} đ</td>
                      <td style={{ textAlign: 'right' }}><strong>{item.thanhTien.toLocaleString('vi-VN')} đ</strong></td>
                    </tr>
                  ))}
                  <tr className="doc-total-row">
                    <td colSpan="4" style={{ textAlign: 'right' }}><strong>TỔNG CỘNG:</strong></td>
                    <td style={{ textAlign: 'center' }}><strong>{totalQuantity}</strong></td>
                    <td colSpan="2" style={{ textAlign: 'right', color: '#dc2626', fontSize: '16px' }}>
                      <strong>{totalAmount.toLocaleString('vi-VN')} VNĐ</strong>
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Điều khoản */}
            <div className="doc-terms-section">
              <h4>ĐIỀU 2: PHƯƠNG THỨC XỬ LÝ & BẢO ĐẢM</h4>
              <ol>
                <li><strong>Quy trình phê duyệt tự động:</strong> Sau khi lập yêu cầu, hệ thống tự động duyệt và lưu lịch sử kiểm soát cho Admin để Chủ Cửa Hàng ký số điện tử ngay, sau đó chuyển lệnh xuất kho sang Kho Tổng cho Thủ kho duyệt xuất hàng.</li>
                <li><strong>Điều chuyển kho:</strong> Khi hoàn tất thủ tục ký số và duyệt chuyển kho, Kho Tổng sẽ xuất phiếu điều chuyển, trừ tồn kho trung tâm và giao hàng đến điểm kho của Shop.</li>
                <li><strong>Ghi nhận thẻ kho:</strong> Sau khi Shop bấm xác nhận nhận đủ hàng, hệ thống sẽ tự động cập nhật số lượng tồn khả dụng vào kho của Shop và ghi lịch sử thẻ kho minh bạch.</li>
              </ol>
            </div>

            {/* Chữ ký dự kiến */}
            <div className="doc-signature-preview-grid">
              <div className="sig-preview-col">
                <strong>ĐẠI DIỆN BÊN A</strong>
                <small>Ban Quản Trị Hệ Thống</small>
                <div className="sig-box-placeholder pending">
                  <FiShield size={24} color="#94a3b8" />
                  <span>Tự động duyệt theo cấu hình Admin</span>
                </div>
              </div>
              <div className="sig-preview-col">
                <strong>ĐẠI DIỆN BÊN B</strong>
                <small>{currentSeller?.hoTen || currentSeller?.taiKhoan || 'Chủ Cửa Hàng'}</small>
                <div className="sig-box-placeholder pending">
                  <FiFileText size={24} color="#2563eb" />
                  <span>Sẽ ký số điện tử tại Bước 3</span>
                </div>
              </div>
            </div>
          </div>

          {/* Bottom Action Control Bar */}
          <div className="doc-actions-bottom-bar">
            <button
              type="button"
              className="btn-back-step"
              onClick={() => setStep(1)}
              disabled={isSubmitting}
            >
              <FiArrowLeft size={16} /> Quay Lại Chỉnh Sửa Sản Phẩm
            </button>

            <button
              type="button"
              className="btn-submit-contract"
              onClick={handleSubmitContract}
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                <>
                  <div className="btn-spinner"></div> Đang gửi yêu cầu...
                </>
              ) : (
                <>
                  <FiSend size={16} /> Xác Nhận Lập Hợp Đồng & Chờ Ký Số
                </>
              )}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default SellerContractCreate;
