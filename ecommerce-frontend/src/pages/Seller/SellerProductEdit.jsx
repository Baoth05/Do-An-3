// src/pages/Seller/SellerProductEdit.jsx
import { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate, useOutletContext, useParams } from 'react-router-dom';
import { marketplaceService } from '../../services/marketplaceService';
import { readImageFilesAsDataUrls } from '../../utils/imageHelpers';
import {
  FiAlertTriangle,
  FiArrowLeft,
  FiBell,
  FiCheck,
  FiCheckCircle,
  FiChevronLeft,
  FiChevronRight,
  FiCpu,
  FiExternalLink,
  FiEye,
  FiEyeOff,
  FiFileText,
  FiGlobe,
  FiImage,
  FiLink,
  FiLoader,
  FiPackage,
  FiPlus,
  FiRotateCcw,
  FiSave,
  FiShoppingBag,
  FiSliders,
  FiStar,
  FiTag,
  FiTrash2,
  FiTrendingDown,
  FiTrendingUp,
  FiUploadCloud,
  FiX,
} from 'react-icons/fi';
import './SellerProductEdit.css';

const FALLBACK_IMAGE = 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=600';

const SellerProductEdit = () => {
  const { inventoryId } = useParams();
  const navigate = useNavigate();
  const { storeId } = useOutletContext();

  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [alertNotice, setAlertNotice] = useState('');

  const [dangBan, setDangBan] = useState(true);
  const [giaBanHienTai, setGiaBanHienTai] = useState('');
  const [soLuongCanhBao, setSoLuongCanhBao] = useState(5);
  const [images, setImages] = useState([]);
  const [coverImage, setCoverImage] = useState('');
  const [newImageUrls, setNewImageUrls] = useState('');
  const [moTaSanPham, setMoTaSanPham] = useState('');
  const [thongSoKyThuat, setThongSoKyThuat] = useState('');
  const [uploadingImages, setUploadingImages] = useState(false);

  useEffect(() => {
    const loadProduct = async () => {
      setLoading(true);
      setErrorMsg('');
      try {
        let data = null;
        try {
          data = await marketplaceService.getSellerInventoryItem(inventoryId);
        } catch {
          if (storeId) {
            const list = await marketplaceService.getSellerInventory(storeId);
            data = list.find((entry) => String(entry.id) === String(inventoryId)) || null;
          }
        }
        if (!data) {
          setErrorMsg('Không tìm thấy sản phẩm trong kho của gian hàng.');
          return;
        }
        setItem(data);
        setDangBan(data.dangBan !== undefined ? Boolean(data.dangBan) : true);
        setGiaBanHienTai(data.giaBanHienTai ?? data.giaBan ?? '');
        setSoLuongCanhBao(data.soLuongToiThieu ?? 5);

        const gallery =
          Array.isArray(data.danhSachHinhAnh) && data.danhSachHinhAnh.length > 0
            ? [...new Set(data.danhSachHinhAnh.filter(Boolean))]
            : data.hinhAnh
            ? [data.hinhAnh]
            : [];
        setImages(gallery);
        setCoverImage(data.hinhAnhRieng || gallery[0] || data.hinhAnh || '');
        setMoTaSanPham(data.moTaSanPham ?? data.moTa ?? '');
        setThongSoKyThuat(data.thongSoKyThuat ?? '');
      } catch (err) {
        setErrorMsg(err?.response?.data || err?.message || 'Lỗi tải thông tin sản phẩm');
      } finally {
        setLoading(false);
      }
    };
    loadProduct();
  }, [inventoryId, storeId]);

  // Tách danh sách thông số kỹ thuật theo định dạng "Tên: Giá trị" để xem trước trực quan
  const parsedSpecs = useMemo(() => {
    return thongSoKyThuat
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const colonIdx = line.indexOf(':');
        if (colonIdx === -1) {
          return { label: line, value: '' };
        }
        return {
          label: line.slice(0, colonIdx).trim(),
          value: line.slice(colonIdx + 1).trim(),
        };
      });
  }, [thongSoKyThuat]);

  const handleFileUpload = async (e) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;
    setUploadingImages(true);
    try {
      const encoded = await readImageFilesAsDataUrls(files);
      setImages((prev) => {
        const merged = [...new Set([...prev, ...encoded])];
        if (!coverImage && merged.length > 0) setCoverImage(merged[0]);
        return merged;
      });
    } catch (err) {
      alert(err.message);
    } finally {
      setUploadingImages(false);
      e.target.value = '';
    }
  };

  const handleAddImageUrls = () => {
    const candidates = newImageUrls
      .split(/\r?\n/)
      .map((u) => u.trim())
      .filter(Boolean);
    if (candidates.length === 0) return;
    setImages((prev) => {
      const merged = [...new Set([...prev, ...candidates])];
      if (!coverImage && merged.length > 0) setCoverImage(merged[0]);
      return merged;
    });
    setNewImageUrls('');
  };

  const handleSetCover = (url) => {
    setCoverImage(url);
    setImages((prev) => [url, ...prev.filter((u) => u !== url)]);
  };

  const handleMoveImage = (index, direction) => {
    const target = index + direction;
    if (target < 0 || target >= images.length) return;
    setImages((prev) => {
      const copy = [...prev];
      [copy[index], copy[target]] = [copy[target], copy[index]];
      return copy;
    });
  };

  const handleRemoveImage = (url) => {
    setImages((prev) => {
      const next = prev.filter((u) => u !== url);
      if (coverImage === url) {
        setCoverImage(next[0] || '');
      }
      return next;
    });
  };

  const handleResetMasterImage = () => {
    const master = item?.hinhAnhGoc ? [item.hinhAnhGoc] : [];
    setImages(master);
    setCoverImage(master[0] || '');
  };

  const handleImageError = (e) => {
    e.currentTarget.src = FALLBACK_IMAGE;
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!item) return;
    const price = Number(giaBanHienTai);
    if (!Number.isFinite(price) || price <= 0) {
      alert('Giá bán lẻ phải lớn hơn 0!');
      return;
    }

    setSaving(true);
    try {
      const orderedImages = coverImage
        ? [coverImage, ...images.filter((img) => img !== coverImage)]
        : images;

      const updated = await marketplaceService.publishProductToMarketplace(item.id, {
        dangBan,
        giaBanHienTai: price,
        soLuongCanhBao: Number(soLuongCanhBao) || 0,
        hinhAnhRieng: orderedImages[0] || '',
        danhSachHinhAnh: orderedImages,
        moTaSanPham,
        thongSoKyThuat,
      });

      setItem(updated);
      setAlertNotice('Đã lưu thiết lập đăng bán & bộ sưu tập hình ảnh thành công!');
      setTimeout(() => setAlertNotice(''), 3500);
    } catch (err) {
      alert('Lỗi lưu thông tin: ' + (err?.message || 'Không rõ'));
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="seller-product-edit-page">
        <div className="seller-edit-loading">
          <FiLoader className="spe-spin-icon" size={32} />
          <p>Đang tải chi tiết sản phẩm trong kho...</p>
        </div>
      </div>
    );
  }

  if (errorMsg || !item) {
    return (
      <div className="seller-product-edit-page">
        <div className="seller-edit-error">
          <div className="spe-error-icon">
            <FiAlertTriangle size={28} />
          </div>
          <h3>Không thể mở trang chỉnh sửa</h3>
          <p>{errorMsg || 'Sản phẩm không tồn tại.'}</p>
          <button
            type="button"
            className="btn-back-products"
            onClick={() => navigate('/seller/products')}
          >
            <FiArrowLeft /> Quay lại Hàng Hóa & Đăng Bán
          </button>
        </div>
      </div>
    );
  }

  const basePrice = Number(item.giaBan || 0);
  const currentPriceNum = Number(giaBanHienTai || 0);
  const diffPercent =
    basePrice > 0 && currentPriceNum > 0
      ? Math.round(((currentPriceNum - basePrice) / basePrice) * 100)
      : null;

  const unitLabel = item.donViTinh || 'Cái';
  const availableQty = Number(item.soLuongKhaDung ?? 0);
  const warnThreshold = Number(soLuongCanhBao || 0);
  const isLowStock = warnThreshold > 0 && availableQty <= warnThreshold;

  return (
    <div className="seller-product-edit-page">
      {/* Thông báo nổi khi lưu thành công */}
      {alertNotice && (
        <div className="seller-toast-alert" role="status">
          <FiCheckCircle size={18} />
          <span>{alertNotice}</span>
          <button
            type="button"
            className="toast-close-btn"
            onClick={() => setAlertNotice('')}
            aria-label="Đóng thông báo"
          >
            <FiX size={15} />
          </button>
        </div>
      )}

      {/* Thanh tiêu đề (Topbar) */}
      <header className="edit-page-topbar">
        <div className="topbar-left">
          <button
            type="button"
            className="btn-back-breadcrumb"
            onClick={() => navigate('/seller/products')}
          >
            <FiArrowLeft size={15} />
            <span>Hàng Hóa & Đăng Bán</span>
            <span className="breadcrumb-sep">/</span>
            <span className="breadcrumb-current">Chỉnh sửa sản phẩm</span>
          </button>

          <div className="topbar-title-block">
            <h2>{item.tenSanPham}</h2>
            <div className="edit-sku-row">
              <code className="sku-badge">SKU: {item.sku}</code>
              <span className="cat-pill">
                <FiTag size={12} /> {item.danhMuc || 'Thiết bị'}
              </span>
              {dangBan ? (
                <span className="status-pill-on">
                  <span className="status-dot" />
                  <FiEye size={13} /> Đang Mở Bán
                </span>
              ) : (
                <span className="status-pill-off">
                  <span className="status-dot" />
                  <FiEyeOff size={13} /> Tạm Ẩn Trong Kho
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="topbar-right">
          {item.sanPhamId && dangBan && (
            <Link
              to={`/products/${item.sanPhamId}`}
              target="_blank"
              rel="noreferrer"
              className="btn-preview-market"
            >
              <FiExternalLink size={15} /> Xem Trên Sàn
            </Link>
          )}
          <button
            type="submit"
            form="seller-product-edit-form"
            className="btn-save-product-main"
            disabled={saving}
          >
            {saving ? <FiLoader className="spe-spin-icon" size={16} /> : <FiSave size={16} />}
            <span>{saving ? 'Đang Lưu...' : 'Lưu Thay Đổi'}</span>
          </button>
        </div>
      </header>

      {/* Thanh chỉ số tồn kho & giá tham chiếu */}
      <section className="edit-stock-strip" aria-label="Thống kê kho hàng">
        <div className="strip-stat">
          <div className="stat-icon-box stat-blue">
            <FiPackage size={20} />
          </div>
          <div className="stat-content">
            <span>Tồn Thực Tế Trên Kệ</span>
            <strong>
              {item.soLuongThucTe ?? 0} <small>{unitLabel}</small>
            </strong>
          </div>
        </div>

        <div className={`strip-stat ${isLowStock ? 'stat-warning-border' : ''}`}>
          <div className={`stat-icon-box ${isLowStock ? 'stat-amber' : 'stat-emerald'}`}>
            {isLowStock ? <FiAlertTriangle size={20} /> : <FiCheckCircle size={20} />}
          </div>
          <div className="stat-content">
            <div className="stat-label-row">
              <span>Khả Dụng Bán Ngay</span>
              {isLowStock && <em className="low-stock-chip">Sắp hết</em>}
            </div>
            <strong>
              {availableQty} <small>{unitLabel}</small>
            </strong>
          </div>
        </div>

        <div className="strip-stat">
          <div className="stat-icon-box stat-violet">
            <FiShoppingBag size={20} />
          </div>
          <div className="stat-content">
            <span>Đã Bán Thành Công</span>
            <strong>
              {item.soLuongDaBan ?? 0} <small>{unitLabel}</small>
            </strong>
          </div>
        </div>

        <div className="strip-stat">
          <div className="stat-icon-box stat-slate">
            <FiTag size={20} />
          </div>
          <div className="stat-content">
            <span>Giá Tham Chiếu Kho Tổng</span>
            <strong>
              {basePrice > 0 ? `${basePrice.toLocaleString('vi-VN')} ₫` : 'Chưa đặt'}
            </strong>
          </div>
        </div>
      </section>

      {/* Bố cục 2 cột chính */}
      <form id="seller-product-edit-form" onSubmit={handleSave} className="edit-layout-grid">
        {/* CỘT TRÁI: Hình ảnh & Nội dung hiển thị */}
        <div className="edit-main-column">
          {/* Card 1: Thư viện hình ảnh */}
          <section className="edit-card">
            <div className="edit-card-header">
              <div className="card-title-group">
                <div className="card-icon-badge badge-blue">
                  <FiImage size={18} />
                </div>
                <div>
                  <h3>
                    Bộ Sưu Tập Hình Ảnh Sản Phẩm
                    <span className="count-pill">{images.length} ảnh</span>
                  </h3>
                  <p>
                    Thêm nhiều góc chụp, ảnh mở hộp hoặc ảnh thực tế tại shop. Ảnh được chọn làm bìa sẽ hiển thị ngoài trang chủ.
                  </p>
                </div>
              </div>
              {item.hinhAnhGoc && (
                <button
                  type="button"
                  className="btn-reset-master"
                  onClick={handleResetMasterImage}
                >
                  <FiRotateCcw size={14} /> Khôi phục ảnh gốc
                </button>
              )}
            </div>

            {/* Khu vực Preview Ảnh Bìa + Upload */}
            <div className="gallery-upload-row">
              <div className="primary-cover-preview">
                <span className="cover-top-badge">
                  <FiStar size={11} /> Ảnh Bìa Chính
                </span>
                <img
                  src={coverImage || images[0] || FALLBACK_IMAGE}
                  alt={item.tenSanPham}
                  onError={handleImageError}
                />
                <span className="cover-caption">Hiển thị trên thẻ sản phẩm</span>
              </div>

              <div className="upload-controls-box">
                <label className={`upload-dropzone-btn ${uploadingImages ? 'is-uploading' : ''}`}>
                  <div className="dropzone-icon-circle">
                    {uploadingImages ? (
                      <FiLoader className="spe-spin-icon" size={22} />
                    ) : (
                      <FiUploadCloud size={22} />
                    )}
                  </div>
                  <div className="dropzone-text">
                    <strong>
                      {uploadingImages ? 'Đang xử lý ảnh tải lên...' : 'Tải Nhiều Ảnh Từ Máy Tính'}
                    </strong>
                    <span>Hỗ trợ JPG, PNG, WEBP — chọn cùng lúc nhiều ảnh, tự động tối ưu dung lượng</span>
                  </div>
                  <input
                    type="file"
                    multiple
                    accept="image/*"
                    onChange={handleFileUpload}
                    disabled={uploadingImages}
                  />
                </label>

                <div className="url-add-box">
                  <div className="url-input-wrapper">
                    <FiLink className="url-input-icon" size={16} />
                    <textarea
                      rows="2"
                      placeholder="Hoặc dán 1 hay nhiều đường dẫn ảnh URL (mỗi dòng 1 link)..."
                      value={newImageUrls}
                      onChange={(e) => setNewImageUrls(e.target.value)}
                    />
                  </div>
                  <button
                    type="button"
                    className="btn-add-url"
                    onClick={handleAddImageUrls}
                    disabled={!newImageUrls.trim()}
                  >
                    <FiPlus size={16} /> Thêm Link
                  </button>
                </div>
              </div>
            </div>

            {/* Lưới ảnh đã thêm */}
            {images.length === 0 ? (
              <div className="empty-gallery-hint">
                <FiImage size={26} />
                <p>Chưa có ảnh nào trong bộ sưu tập. Hãy tải ảnh từ máy hoặc dán URL để khách hàng nhìn rõ sản phẩm hơn.</p>
              </div>
            ) : (
              <div className="gallery-section-list">
                <div className="gallery-list-header">
                  <span>Thứ tự hiển thị trên trang chi tiết</span>
                  <small>Dùng mũi tên để sắp xếp vị trí ảnh</small>
                </div>
                <div className="gallery-grid">
                  {images.map((imgUrl, idx) => {
                    const isCover = (coverImage && coverImage === imgUrl) || (!coverImage && idx === 0);
                    return (
                      <div
                        key={`${idx}-${imgUrl.slice(0, 32)}`}
                        className={`gallery-tile ${isCover ? 'is-cover' : ''}`}
                      >
                        <div className="tile-thumb">
                          <img
                            src={imgUrl}
                            alt={`Ảnh ${idx + 1}`}
                            onError={handleImageError}
                          />
                          {isCover && (
                            <span className="tile-cover-badge">
                              <FiStar size={11} /> Bìa
                            </span>
                          )}
                          <span className="tile-index-badge">#{idx + 1}</span>
                        </div>
                        <div className="tile-actions">
                          <div className="tile-move-group">
                            <button
                              type="button"
                              title="Di chuyển sang trái"
                              onClick={() => handleMoveImage(idx, -1)}
                              disabled={idx === 0}
                            >
                              <FiChevronLeft size={14} />
                            </button>
                            <button
                              type="button"
                              title="Di chuyển sang phải"
                              onClick={() => handleMoveImage(idx, 1)}
                              disabled={idx === images.length - 1}
                            >
                              <FiChevronRight size={14} />
                            </button>
                          </div>

                          <div className="tile-right-group">
                            {!isCover && (
                              <button
                                type="button"
                                className="btn-set-cover"
                                title="Đặt làm ảnh đại diện chính"
                                onClick={() => handleSetCover(imgUrl)}
                              >
                                <FiStar size={12} /> Bìa
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn-remove-img"
                              title="Xóa ảnh này"
                              onClick={() => handleRemoveImage(imgUrl)}
                            >
                              <FiTrash2 size={13} />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </section>

          {/* Card 2: Mô tả & Thông số kỹ thuật */}
          <section className="edit-card">
            <div className="edit-card-header">
              <div className="card-title-group">
                <div className="card-icon-badge badge-indigo">
                  <FiFileText size={18} />
                </div>
                <div>
                  <h3>Nội Dung Giới Thiệu & Thông Số Của Shop</h3>
                  <p>
                    Tùy biến phần giới thiệu sản phẩm, quà tặng kèm hoặc cấu hình chi tiết để tăng tỷ lệ chốt đơn.
                  </p>
                </div>
              </div>
            </div>

            <div className="form-group-edit">
              <div className="label-row">
                <label htmlFor="spe-desc-input">
                  Mô Tả Sản Phẩm & Ưu Đãi Riêng Của Gian Hàng
                </label>
                <div className="label-right-meta">
                  <span className="char-counter">{moTaSanPham.length} ký tự</span>
                  {item.moTaGoc && moTaSanPham !== item.moTaGoc && (
                    <button
                      type="button"
                      className="btn-inline-link"
                      onClick={() => setMoTaSanPham(item.moTaGoc)}
                    >
                      <FiRotateCcw size={12} /> Dùng mô tả gốc Kho Tổng
                    </button>
                  )}
                </div>
              </div>
              <textarea
                id="spe-desc-input"
                rows="5"
                value={moTaSanPham}
                onChange={(e) => setMoTaSanPham(e.target.value)}
                placeholder="Mô tả chi tiết tình trạng hàng, phụ kiện trong hộp, quà tặng kèm hoặc cam kết bảo hành riêng của shop..."
              />
            </div>

            <div className="form-group-edit">
              <div className="label-row">
                <label htmlFor="spe-specs-input" className="label-with-icon">
                  <FiCpu size={14} /> Thông Số Kỹ Thuật / Điểm Nổi Bật
                </label>
                <span className="char-counter">
                  {parsedSpecs.length > 0 ? `${parsedSpecs.length} thông số` : 'Mỗi dòng 1 mục: Tên: Giá trị'}
                </span>
              </div>
              <textarea
                id="spe-specs-input"
                rows="5"
                value={thongSoKyThuat}
                onChange={(e) => setThongSoKyThuat(e.target.value)}
                placeholder={'Ví dụ:\nCPU: Intel Core 5 205H\nRAM: 16GB DDR5\nSSD: 512GB NVMe\nBảo hành: 24 tháng chính hãng tại shop'}
              />

              {/* Khung xem trước thông số tự động */}
              {parsedSpecs.length > 0 && (
                <div className="specs-live-preview">
                  <div className="specs-preview-title">Xem trước bảng thông số hiển thị</div>
                  <div className="specs-preview-grid">
                    {parsedSpecs.map((spec, i) => (
                      <div key={i} className="spec-preview-row">
                        <span className="spec-key">{spec.label}</span>
                        <span className="spec-val">{spec.value || '—'}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </section>
        </div>

        {/* CỘT PHẢI: Trạng thái mở bán, Giá & Cảnh báo tồn kho */}
        <aside className="edit-side-column">
          <section className="edit-card sticky-side-card">
            <div className="edit-card-header compact-header">
              <div className="card-title-group">
                <div className="card-icon-badge badge-emerald">
                  <FiSliders size={17} />
                </div>
                <div>
                  <h3>Thiết Lập Kinh Doanh</h3>
                  <p>Quản lý hiển thị, giá bán và cảnh báo kho</p>
                </div>
              </div>
            </div>

            {/* Trạng thái mở bán */}
            <div className="form-group-edit">
              <label>Trạng Thái Mở Bán Trên Sàn TMĐT</label>
              <div className="publish-radio-stack">
                <label className={`radio-choice-card ${dangBan ? 'active-publish' : ''}`}>
                  <input
                    type="radio"
                    name="dangBan"
                    checked={dangBan === true}
                    onChange={() => setDangBan(true)}
                  />
                  <div className="choice-icon-wrap choice-on">
                    <FiGlobe size={16} />
                  </div>
                  <div className="choice-text">
                    <strong>Đang Mở Bán Công Khai</strong>
                    <span>Hiển thị trên trang chủ Sàn & trang Gian hàng</span>
                  </div>
                  <span className="choice-check-indicator">
                    {dangBan && <FiCheck size={12} />}
                  </span>
                </label>

                <label className={`radio-choice-card ${!dangBan ? 'active-hidden' : ''}`}>
                  <input
                    type="radio"
                    name="dangBan"
                    checked={dangBan === false}
                    onChange={() => setDangBan(false)}
                  />
                  <div className="choice-icon-wrap choice-off">
                    <FiEyeOff size={16} />
                  </div>
                  <div className="choice-text">
                    <strong>Tạm Ẩn / Giữ Trong Kho</strong>
                    <span>Khách hàng trên sàn sẽ không tìm thấy sản phẩm</span>
                  </div>
                  <span className="choice-check-indicator">
                    {!dangBan && <FiCheck size={12} />}
                  </span>
                </label>
              </div>
            </div>

            <hr className="side-divider" />

            {/* Giá bán lẻ */}
            <div className="form-group-edit">
              <label htmlFor="spe-price-input">
                Giá Bán Lẻ Trên Sàn <span className="req-star">*</span>
              </label>
              <div className="input-affix-group">
                <input
                  id="spe-price-input"
                  type="number"
                  min="1000"
                  step="1000"
                  required
                  value={giaBanHienTai}
                  onChange={(e) => setGiaBanHienTai(e.target.value)}
                  placeholder="Nhập giá bán..."
                />
                <span className="input-suffix">VNĐ</span>
              </div>

              <div className="price-summary-box">
                <div className="price-preview-text">
                  <span>Khách sẽ thấy</span>
                  <strong>
                    {currentPriceNum > 0 ? `${currentPriceNum.toLocaleString('vi-VN')} ₫` : '—'}
                  </strong>
                </div>
                {diffPercent !== null && (
                  <span
                    className={`diff-tag ${
                      diffPercent < 0 ? 'down' : diffPercent > 0 ? 'up' : 'equal'
                    }`}
                  >
                    {diffPercent < 0 && <FiTrendingDown size={12} />}
                    {diffPercent > 0 && <FiTrendingUp size={12} />}
                    {diffPercent === 0
                      ? 'Bằng giá gốc'
                      : `${diffPercent > 0 ? '+' : ''}${diffPercent}% so với giá gốc`}
                  </span>
                )}
              </div>
            </div>

            {/* Ngưỡng cảnh báo tồn kho */}
            <div className="form-group-edit">
              <label htmlFor="spe-threshold-input" className="label-with-icon">
                <FiBell size={14} /> Ngưỡng Cảnh Báo Tồn Kho Thấp
              </label>
              <div className="input-affix-group">
                <input
                  id="spe-threshold-input"
                  type="number"
                  min="0"
                  value={soLuongCanhBao}
                  onChange={(e) => setSoLuongCanhBao(e.target.value)}
                />
                <span className="input-suffix">{unitLabel}</span>
              </div>
              <small className="field-hint">
                Hệ thống sẽ đánh dấu cảnh báo nổi bật khi số lượng khả dụng chạm hoặc thấp hơn ngưỡng này.
              </small>
            </div>

            {/* Nút hành động */}
            <div className="side-submit-actions">
              <button type="submit" className="btn-save-product-full" disabled={saving}>
                {saving ? <FiLoader className="spe-spin-icon" size={16} /> : <FiSave size={16} />}
                <span>{saving ? 'Đang Lưu Thay Đổi...' : 'Lưu Tất Cả Thiết Lập'}</span>
              </button>
              <button
                type="button"
                className="btn-cancel-edit"
                onClick={() => navigate('/seller/products')}
              >
                <FiX size={15} /> Hủy & Quay Lại
              </button>
            </div>
          </section>
        </aside>
      </form>
    </div>
  );
};

export default SellerProductEdit;