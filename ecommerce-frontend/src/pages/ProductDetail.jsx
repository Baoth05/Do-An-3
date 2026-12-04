// src/pages/ProductDetail.jsx
import { useState, useEffect, useContext, useRef } from 'react';
import { useParams, Link, useNavigate, useLocation } from 'react-router-dom';
import { marketplaceService } from '../services/marketplaceService';
import { authService } from '../services/authService';
import { reviewService } from '../services/reviewService';
import { CartContext, buildAddToCartNotice } from '../context/CartContext';
import {
  FiShoppingCart,
  FiTruck,
  FiShield,
  FiCheckCircle,
  FiMessageSquare,
  FiShoppingBag,
  FiCheck,
  FiUser,
  FiChevronLeft,
  FiChevronRight,
  FiHeart,
  FiX,
} from 'react-icons/fi';
import './ProductDetail.css';

// Các ảnh mặc định khi sản phẩm hoặc gian hàng chưa có ảnh (có thể thay bằng URL riêng của bạn)
const FALLBACK_PRODUCT_IMG = 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=800';
const FALLBACK_SHOP_IMG = 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=200';

const formatShopJoinDate = (rawDate) => {
  if (!rawDate) return 'Đối tác chính thức';
  const d = new Date(rawDate);
  if (Number.isNaN(d.getTime())) return 'Đối tác chính thức';
  const month = String(d.getMonth() + 1).padStart(2, '0');
  return `${month}/${d.getFullYear()}`;
};

const formatReviewDate = (rawDate) => {
  if (!rawDate) return 'Gần đây';
  const d = new Date(rawDate);
  if (Number.isNaN(d.getTime())) {
    return String(rawDate).replace('T', ' ').slice(0, 16);
  }
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const hours = String(d.getHours()).padStart(2, '0');
  const mins = String(d.getMinutes()).padStart(2, '0');
  return `${day}/${month}/${d.getFullYear()} ${hours}:${mins}`;
};

/**
 * Chuẩn hóa dữ liệu đánh giá từ cả 2 nguồn (API backend và reviewService cục bộ)
 * về một định dạng thống nhất để dễ hiển thị và lọc.
 */
const normalizeReview = (raw, fallbackSku = '') => {
  const safeRating = Math.min(5, Math.max(1, Number(raw?.soSao ?? raw?.rating ?? 5) || 5));
  const authorName =
    raw?.customerName ||
    raw?.tenKhachHang ||
    raw?.customer?.hoTen ||
    raw?.customer?.ten ||
    raw?.customer?.fullName ||
    (raw?.nguoiDungId ? `Khách hàng #${raw.nguoiDungId}` : 'Khách hàng CTUT');

  return {
    id:
      raw?.id ||
      `${raw?.orderId || raw?.maDonHang || 'rev'}-${raw?.sku || fallbackSku}-${raw?.ngayTao || raw?.createdAt || Math.random()}`,
    authorName,
    rating: safeRating,
    comment: String(raw?.noiDung ?? raw?.comment ?? '').trim(),
    tags: Array.isArray(raw?.tags) ? raw.tags.filter(Boolean) : [],
    images: Array.isArray(raw?.images) ? raw.images.filter(Boolean) : [],
    createdAt: raw?.ngayTao || raw?.createdAt || '',
    verified: raw?.daMuaHang ?? raw?.verified ?? true,
    sku: raw?.sku || raw?.maHangHoa || fallbackSku,
    orderCode: raw?.maDonHang || '',
  };
};

/**
 * Đọc danh sách đánh giá cục bộ do OrderReview.jsx lưu thông qua reviewService.
 * Hỗ trợ an toàn nhiều tên hàm phổ biến của reviewService.
 */
const getLocalReviewsForProduct = (prod) => {
  if (!prod || !reviewService) return [];
  const prodId = prod.sanPhamId ?? prod.id;
  const prodSku = prod.sku;

  try {
    if (typeof reviewService.getReviewsByProduct === 'function') {
      return reviewService.getReviewsByProduct(prodId, prodSku) || [];
    }
    if (typeof reviewService.getProductReviews === 'function') {
      return reviewService.getProductReviews(prodId, prodSku) || [];
    }
    if (typeof reviewService.getAllReviews === 'function') {
      const all = reviewService.getAllReviews() || [];
      return all.filter(
        (r) =>
          (prodId && String(r.productId) === String(prodId)) ||
          (prodSku && String(r.sku) === String(prodSku))
      );
    }
  } catch (err) {
    console.warn('Không thể đọc đánh giá từ reviewService:', err);
  }
  return [];
};

/**
 * Gộp đánh giá từ API và reviewService, loại bỏ bản trùng lặp và sắp xếp mới nhất lên trên.
 */
const mergeReviews = (apiReviews, localReviews, fallbackSku) => {
  const combined = [...localReviews, ...apiReviews].map((r) => normalizeReview(r, fallbackSku));
  const seen = new Set();
  const unique = [];

  for (const item of combined) {
    const uniqueKey = item.orderCode
      ? `${item.orderCode}::${item.sku}`
      : String(item.id);
    if (!seen.has(uniqueKey)) {
      seen.add(uniqueKey);
      unique.push(item);
    }
  }

  return unique.sort((a, b) => {
    const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return (Number.isNaN(timeB) ? 0 : timeB) - (Number.isNaN(timeA) ? 0 : timeA);
  });
};

const ProductDetail = () => {
  const { productId } = useParams();
  const [product, setProduct] = useState(null);
  const [storeInfo, setStoreInfo] = useState(null);
  const [shopStats, setShopStats] = useState({ productCount: 0, reviewCount: 0 });
  const [reviews, setReviews] = useState([]);
  const [quantity, setQuantity] = useState(1);
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [reviewFilter, setReviewFilter] = useState('ALL'); // ALL, 5..1, WITH_COMMENT, WITH_MEDIA
  const [addedNotice, setAddedNotice] = useState(null);
  const [wishlisted, setWishlisted] = useState(false);
  const [lightboxImage, setLightboxImage] = useState(null);
  const [loading, setLoading] = useState(true);

  const reviewsSectionRef = useRef(null);
  const { addToCart, findCartItem } = useContext(CartContext);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const fetchProductData = async () => {
      setLoading(true);
      try {
        const allProds = await marketplaceService.getMarketplaceProducts();
        let found = (allProds || []).find(
          (p) => String(p.sanPhamId) === String(productId) || String(p.id) === String(productId)
        );

        if (!found) {
          const directProd = await marketplaceService.getProductById(productId);
          if (directProd) {
            found = {
              id: directProd.id,
              sanPhamId: directProd.id,
              sku: directProd.sku,
              tenSanPham: directProd.tenHangHoa || directProd.tenSanPham,
              giaBan: directProd.giaBan,
              giaBanHienTai: directProd.giaBan,
              soLuongThucTe: directProd.soLuongTon || 0,
              soLuongDaBan: 0,
              danhMuc: directProd.danhMuc?.tenDanhMuc || directProd.danhMuc,
              hinhAnh: directProd.hinhAnh,
              moTa: directProd.moTa,
              donViTinh: directProd.donViTinh,
              khoHangId: directProd.khoHangId || 2,
              tenShop: 'Gian Hàng Chính Hãng',
            };
          }
        }

        setProduct(found || null);
        setSelectedImageIdx(0);
        setReviewFilter('ALL');
        setQuantity(1);

        if (found) {
          const itemKey = String(found.sku || found.id || '');
          setWishlisted(
            marketplaceService.getWishlist().some((w) => String(w.maHangHoa || w.id) === itemKey)
          );

          const storeId = found.khoHangId;
          const [apiRevs, storeRes, storeProdsRes, storeReviewsRes] = await Promise.all([
            found.sku ? marketplaceService.getReviews(found.sku) : Promise.resolve([]),
            storeId ? marketplaceService.getStoreById(storeId) : Promise.resolve(null),
            storeId ? marketplaceService.getProductsByStore(storeId) : Promise.resolve([]),
            storeId ? marketplaceService.getStoreReviews(storeId) : Promise.resolve([]),
          ]);

          marketplaceService.trackRecentlyViewed({
            id: found.id,
            maHangHoa: found.sku,
            tenHangHoa: found.tenSanPham,
            giaBanLe: found.giaBanHienTai ?? found.giaBan,
            hinhAnh: found.hinhAnh,
            cuaHangId: found.khoHangId,
            tenGianHang: storeRes?.tenKho || found.tenShop,
          });

          const localRevs = getLocalReviewsForProduct(found);
          const mergedRevList = mergeReviews(
            Array.isArray(apiRevs) ? apiRevs : [],
            Array.isArray(localRevs) ? localRevs : [],
            found.sku
          );

          setReviews(mergedRevList);
          setStoreInfo(storeRes || null);

          const apiStoreReviewCount = Array.isArray(storeReviewsRes) ? storeReviewsRes.length : 0;
          setShopStats({
            productCount: Array.isArray(storeProdsRes) ? storeProdsRes.length : 0,
            reviewCount: Math.max(apiStoreReviewCount, mergedRevList.length),
          });
        }
      } catch (err) {
        console.error('Lỗi tải sản phẩm:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchProductData();
  }, [productId]);

  // Tự động cuộn xuống khu vực Đánh Giá khi đi từ trang OrderReview (?tab=reviews)
  useEffect(() => {
    if (loading || !product) return;
    const params = new URLSearchParams(location.search);
    if (params.get('tab') === 'reviews' && reviewsSectionRef.current) {
      setTimeout(() => {
        reviewsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 150);
    }
  }, [loading, product, location.search]);

  const maxStock = product?.soLuongKhaDung ?? product?.soLuongThucTe ?? 0;

  const requireCustomerLogin = () => {
    navigate('/login', {
      state: {
        from: location,
        message: 'Vui lòng đăng nhập tài khoản khách hàng để thêm sản phẩm vào giỏ hàng và mua sắm!',
      },
    });
  };

  const handleAddToCart = () => {
    if (!product || maxStock <= 0) return;
    const finalQty = Math.min(quantity, maxStock);
    const existingItem = findCartItem(product.sanPhamId, product.khoHangId);
    if (!authService.isCustomerAuthenticated() || !addToCart(product, finalQty)) {
      requireCustomerLogin();
      return;
    }
    setAddedNotice(buildAddToCartNotice(existingItem, product.tenSanPham, finalQty, maxStock));
    setTimeout(() => setAddedNotice(null), 3000);
  };

  const handleBuyNow = () => {
    if (!product || maxStock <= 0) return;
    const finalQty = Math.min(quantity, maxStock);
    if (!authService.isCustomerAuthenticated() || !addToCart(product, finalQty)) {
      requireCustomerLogin();
      return;
    }
    navigate('/cart');
  };

  const handleOpenChatWithShop = () => {
    if (!product?.khoHangId) return;
    navigate('/profile', {
      state: {
        activeTab: 'chat',
        targetStoreId: product.khoHangId,
        storeName: storeInfo?.tenKho || product.tenShop || product.tenKho,
      },
    });
  };

  const handleToggleWishlist = () => {
    if (!authService.isCustomerAuthenticated()) {
      navigate('/login', { state: { from: location } });
      return;
    }
    const price = Number(product.giaBanHienTai || product.giaBan || 0);
    const next = marketplaceService.toggleWishlist({
      id: product.id,
      maHangHoa: product.sku,
      tenHangHoa: product.tenSanPham,
      giaBanLe: price,
      hinhAnh: product.hinhAnh,
      cuaHangId: product.khoHangId,
      tenGianHang: storeInfo?.tenKho || product.tenShop,
    });
    const itemKey = String(product.sku || product.id || '');
    setWishlisted(next.some((w) => String(w.maHangHoa || w.id) === itemKey));
  };

  if (loading) {
    return (
      <div className="container loading-container">
        <div className="spinner"></div>
        <p>Đang tải chi tiết sản phẩm...</p>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="container empty-cart-container" style={{ textAlign: 'center', padding: '60px 20px' }}>
        <h3>Không tìm thấy sản phẩm!</h3>
        <p>Sản phẩm này hiện chưa được mở bán trên sàn hoặc đã bị chủ cửa hàng gỡ xuống.</p>
        <Link to="/" className="btn-continue-shopping">Quay Về Trang Chủ</Link>
      </div>
    );
  }

  const price = Number(product.giaBanHienTai || product.giaBan || 0);
  const originalPrice = Number(product.giaBan || price);
  const hasDiscount = originalPrice > price;

  const avgRating =
    reviews.length > 0
      ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
      : '5.0';

  const countByStar = (star) => reviews.filter((r) => r.rating === star).length;
  const countWithComment = reviews.filter((r) => r.comment.length > 0).length;
  const countWithMedia = reviews.filter((r) => r.images.length > 0).length;

  const filteredReviews = reviews.filter((r) => {
    if (reviewFilter === 'ALL') return true;
    if (reviewFilter === 'WITH_COMMENT') return r.comment.length > 0;
    if (reviewFilter === 'WITH_MEDIA') return r.images.length > 0;
    return r.rating === Number(reviewFilter);
  });

  const galleryImages = (() => {
    const rawList =
      Array.isArray(product.danhSachHinhAnh) && product.danhSachHinhAnh.length > 0
        ? product.danhSachHinhAnh
        : [product.hinhAnh || FALLBACK_PRODUCT_IMG];
    const clean = [...new Set(rawList.filter(Boolean))];
    return clean.length > 0 ? clean : [FALLBACK_PRODUCT_IMG];
  })();
  const currentMainImage = galleryImages[selectedImageIdx] || galleryImages[0];

  const customSpecLines = (product.thongSoKyThuat || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const sep = line.indexOf(':');
      return sep > 0
        ? { label: line.slice(0, sep).trim(), value: line.slice(sep + 1).trim() }
        : { label: 'Thông số', value: line };
    });

  const shopDisplayName =
    storeInfo?.tenKho || product.tenShop || product.tenKho || 'Gian Hàng Chính Hãng';
  const shopLogo = storeInfo?.anhDaiDienShop || product.logoShop || FALLBACK_SHOP_IMG;
  const shopLocation = storeInfo?.diaChi || 'Kho Tổng & Cửa Hàng CTUT';

  return (
    <div className="product-detail-page">
      {addedNotice && (
        <div
          className={`toast-notification ${addedNotice.isExisting ? 'toast-warning' : ''}`}
          style={
            addedNotice.isExisting
              ? { background: '#ea580c', borderLeft: '4px solid #fed7aa' }
              : undefined
          }
        >
          <FiCheck size={18} /> {addedNotice.text}
        </div>
      )}

      <div className="container detail-page-stack">
        {/* Breadcrumb */}
        <div className="detail-breadcrumb">
          <Link to="/">Trang Chủ</Link>
          <span>&gt;</span>
          <span>{product.danhMuc || 'Thiết Bị Công Nghệ'}</span>
          <span>&gt;</span>
          <strong>{product.tenSanPham}</strong>
        </div>

        {/* 1. Khối Ảnh & Mua Hàng Chính */}
        <div className="product-main-grid">
          {/* Cột Trái: Bộ Sưu Tập Ảnh */}
          <div className="product-gallery">
            <div className="main-image-wrap">
              <img src={currentMainImage} alt={product.tenSanPham} />
              {hasDiscount && <span className="detail-discount-tag">GIẢM GIÁ</span>}
              {galleryImages.length > 1 && (
                <>
                  <button
                    type="button"
                    className="gallery-nav-btn prev"
                    onClick={() =>
                      setSelectedImageIdx((i) => (i - 1 + galleryImages.length) % galleryImages.length)
                    }
                    aria-label="Ảnh trước"
                  >
                    <FiChevronLeft size={20} />
                  </button>
                  <button
                    type="button"
                    className="gallery-nav-btn next"
                    onClick={() => setSelectedImageIdx((i) => (i + 1) % galleryImages.length)}
                    aria-label="Ảnh tiếp theo"
                  >
                    <FiChevronRight size={20} />
                  </button>
                </>
              )}
            </div>

            {galleryImages.length > 1 && (
              <div className="gallery-thumbnails-row">
                {galleryImages.map((imgUrl, idx) => (
                  <button
                    type="button"
                    key={`${idx}-${imgUrl.slice(0, 24)}`}
                    className={`gallery-thumb-btn ${idx === selectedImageIdx ? 'active' : ''}`}
                    onClick={() => setSelectedImageIdx(idx)}
                  >
                    <img src={imgUrl} alt={`${product.tenSanPham} ${idx + 1}`} />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Cột Phải: Thông tin giá & Mua hàng */}
          <div className="product-info-column">
            <div className="sku-badge">SKU: {product.sku}</div>
            <h2 className="detail-title">{product.tenSanPham}</h2>

            <div className="detail-rating-meta">
              <span className="rating-num shopee-accent">{avgRating}</span>
              <span className="stars">{'★'.repeat(Math.round(Number(avgRating)))}</span>
              <span className="divider">|</span>
              <span className="reviews-count-meta">
                <strong>{reviews.length}</strong> Đánh Giá
              </span>
              <span className="divider">|</span>
              <span className="sold-meta">
                <strong>{product.soLuongDaBan ?? 0}</strong> Đã Bán
              </span>
            </div>

            <div className="detail-price-box">
              <span className="detail-sale-price">{price.toLocaleString('vi-VN')} đ</span>
              {hasDiscount && (
                <span className="detail-orig-price">{originalPrice.toLocaleString('vi-VN')} đ</span>
              )}
              <span className="price-tag-badge">Chính Hãng 100%</span>
            </div>

            <div className="stock-selection-section">
              <div className="qty-row">
                <span className="label-text">Số Lượng:</span>
                <div className="detail-qty-control">
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    disabled={quantity <= 1}
                  >
                    -
                  </button>
                  <input
                    type="number"
                    min="1"
                    max={Math.max(1, maxStock)}
                    value={quantity}
                    onChange={(e) => {
                      const val = parseInt(e.target.value, 10);
                      if (!Number.isNaN(val)) {
                        setQuantity(Math.min(Math.max(1, val), Math.max(1, maxStock)));
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => setQuantity((q) => Math.min(Math.max(1, maxStock), q + 1))}
                    disabled={quantity >= maxStock}
                  >
                    +
                  </button>
                </div>
                <span className="stock-count">
                  {maxStock > 0 ? `${maxStock} sản phẩm có sẵn` : 'Tạm hết hàng'}
                </span>
              </div>

              <div className="action-buttons-group">
                <button
                  type="button"
                  className="btn-add-cart-large"
                  onClick={handleAddToCart}
                  disabled={maxStock <= 0}
                >
                  <FiShoppingCart size={20} />
                  {addedNotice ? 'Đã Thêm Vào Giỏ!' : 'Thêm Vào Giỏ Hàng'}
                </button>
                <button
                  type="button"
                  className="btn-buy-now"
                  onClick={handleBuyNow}
                  disabled={maxStock <= 0}
                >
                  Mua Ngay
                </button>
                <button
                  type="button"
                  className={`btn-wishlist-detail ${wishlisted ? 'active' : ''}`}
                  onClick={handleToggleWishlist}
                  title={wishlisted ? 'Bỏ khỏi yêu thích' : 'Thêm vào yêu thích'}
                >
                  <FiHeart /> {wishlisted ? 'Đã Thích' : 'Yêu Thích'}
                </button>
              </div>

              {addedNotice && (
                <div className="added-success-alert">
                  <FiCheckCircle /> {addedNotice.text}
                </div>
              )}
            </div>

            <div className="policy-highlights">
              <div className="p-item">
                <FiTruck /> Giao hàng nhanh toàn quốc • Đóng gói chống sốc
              </div>
              <div className="p-item">
                <FiShield /> Bảo hành chính hãng tại Gian hàng & Kho Tổng CTUT
              </div>
              <div className="p-item">
                <FiCheck /> Kiểm tra hàng trước khi thanh toán / Đổi trả lỗi phần cứng
              </div>
            </div>
          </div>
        </div>

        {/* 2. Thanh Thông Tin Gian Hàng Kiểu Shopee */}
        <section className="shopee-shop-strip-card">
          <div className="shop-strip-left">
            <img src={shopLogo} alt={shopDisplayName} className="shop-strip-avatar" />
            <div className="shop-strip-identity">
              <h3 className="shop-strip-name">{shopDisplayName}</h3>
              <span className="shop-strip-online">
                {storeInfo?.gioMoCua ? `Hoạt động: ${storeInfo.gioMoCua}` : 'Gian Hàng Chính Hãng'}
              </span>
              <div className="shop-strip-buttons">
                <button type="button" className="btn-shopee-chat" onClick={handleOpenChatWithShop}>
                  <FiMessageSquare size={14} /> Chat Ngay
                </button>
                <Link to={`/stores/${product.khoHangId}`} className="btn-shopee-view-shop">
                  <FiShoppingBag size={14} /> Xem Shop
                </Link>
              </div>
            </div>
          </div>

          <div className="shop-strip-stats-grid">
            <div className="shop-metric-item">
              <span className="metric-label">Đánh Giá</span>
              <strong className="metric-value accent">{shopStats.reviewCount}</strong>
            </div>
            <div className="shop-metric-item">
              <span className="metric-label">Hotline</span>
              <strong className="metric-value accent">{storeInfo?.soDienThoai || 'Chính hãng'}</strong>
            </div>
            <div className="shop-metric-item">
              <span className="metric-label">Tham Gia</span>
              <strong className="metric-value accent">{formatShopJoinDate(storeInfo?.ngayTao)}</strong>
            </div>
            <div className="shop-metric-item">
              <span className="metric-label">Sản Phẩm</span>
              <strong className="metric-value accent">{shopStats.productCount || 1}</strong>
            </div>
            <div className="shop-metric-item">
              <span className="metric-label">Giờ Mở Cửa</span>
              <strong className="metric-value">{storeInfo?.gioMoCua || '08:00 - 21:30'}</strong>
            </div>
            <div className="shop-metric-item">
              <span className="metric-label">Gửi Từ</span>
              <strong className="metric-value">{shopLocation}</strong>
            </div>
          </div>
        </section>

        {/* 3. CHI TIẾT SẢN PHẨM & MÔ TẢ SẢN PHẨM Kiểu Shopee */}
        <section className="shopee-white-section">
          <div className="shopee-section-block">
            <h3 className="shopee-section-title">CHI TIẾT SẢN PHẨM</h3>
            <div className="shopee-detail-list">
              <div className="shopee-detail-row">
                <span className="detail-key">Danh Mục</span>
                <span className="detail-val">
                  <Link to="/" className="detail-cat-link">CTUT Gear</Link>
                  {' > '}
                  <span className="detail-cat-link">{product.danhMuc || 'Thiết Bị Công Nghệ'}</span>
                  {' > '}
                  <span>{product.tenSanPham}</span>
                </span>
              </div>
              <div className="shopee-detail-row">
                <span className="detail-key">Kho</span>
                <span className="detail-val">
                  {maxStock > 0
                    ? `CÒN HÀNG (${maxStock} ${product.donViTinh || 'cái'})`
                    : 'HẾT HÀNG'}
                </span>
              </div>
              <div className="shopee-detail-row">
                <span className="detail-key">Mã SKU</span>
                <span className="detail-val">{product.sku}</span>
              </div>
              {customSpecLines.map((spec, idx) => (
                <div key={idx} className="shopee-detail-row">
                  <span className="detail-key">{spec.label}</span>
                  <span className="detail-val">{spec.value}</span>
                </div>
              ))}
              <div className="shopee-detail-row">
                <span className="detail-key">Gửi từ</span>
                <span className="detail-val">{shopLocation}</span>
              </div>
            </div>
          </div>

          <div className="shopee-section-block">
            <h3 className="shopee-section-title">MÔ TẢ SẢN PHẨM</h3>
            <div className="shopee-description-body">
              <p className="desc-paragraph">
                {product.moTa ||
                  'Sản phẩm được phân phối chính hãng qua hệ thống kho vận 2 tầng WMS & E-commerce CTUT Gear.'}
              </p>

              {(storeInfo?.chinhSachBaoHanh || storeInfo?.chinhSachGiaoHang) && (
                <div className="shop-policy-inline-notes">
                  {storeInfo?.chinhSachBaoHanh && (
                    <div>
                      <strong>Chính sách bảo hành & đổi trả của {shopDisplayName}:</strong>
                      <p>{storeInfo.chinhSachBaoHanh}</p>
                    </div>
                  )}
                  {storeInfo?.chinhSachGiaoHang && (
                    <div>
                      <strong>Quy cách đóng gói & vận chuyển:</strong>
                      <p>{storeInfo.chinhSachGiaoHang}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 4. ĐÁNH GIÁ SẢN PHẨM */}
        <section ref={reviewsSectionRef} id="product-reviews" className="shopee-white-section">
          <div className="shopee-reviews-head">
            <h3 className="shopee-plain-title">ĐÁNH GIÁ SẢN PHẨM</h3>
            <span className="review-policy-note">
              Chỉ khách hàng đã mua sản phẩm mới có thể gửi đánh giá
            </span>
          </div>

          {/* Khung Điểm Trung Bình & Bộ Lọc Sao */}
          <div className="shopee-rating-overview-box">
            <div className="rating-score-col">
              <div className="score-big-row">
                <strong>{avgRating}</strong> <span>trên 5</span>
              </div>
              <div className="score-stars-row">
                {'★'.repeat(Math.round(Number(avgRating)))}
              </div>
            </div>

            <div className="rating-filter-pills">
              <button
                type="button"
                className={`shopee-filter-btn ${reviewFilter === 'ALL' ? 'active' : ''}`}
                onClick={() => setReviewFilter('ALL')}
              >
                Tất Cả ({reviews.length})
              </button>
              {[5, 4, 3, 2, 1].map((star) => (
                <button
                  type="button"
                  key={star}
                  className={`shopee-filter-btn ${reviewFilter === String(star) ? 'active' : ''}`}
                  onClick={() => setReviewFilter(String(star))}
                >
                  {star} Sao ({countByStar(star)})
                </button>
              ))}
              <button
                type="button"
                className={`shopee-filter-btn ${reviewFilter === 'WITH_COMMENT' ? 'active' : ''}`}
                onClick={() => setReviewFilter('WITH_COMMENT')}
              >
                Có Bình Luận ({countWithComment})
              </button>
              <button
                type="button"
                className={`shopee-filter-btn ${reviewFilter === 'WITH_MEDIA' ? 'active' : ''}`}
                onClick={() => setReviewFilter('WITH_MEDIA')}
              >
                Có Hình Ảnh ({countWithMedia})
              </button>
            </div>
          </div>

          {/* Danh Sách Đánh Giá */}
          <div className="shopee-reviews-list">
            {filteredReviews.length === 0 ? (
              <p className="no-reviews-text">
                {reviews.length === 0
                  ? 'Chưa có đánh giá nào cho sản phẩm này.'
                  : 'Không có đánh giá nào khớp bộ lọc đã chọn.'}
              </p>
            ) : (
              filteredReviews.map((r) => (
                <div key={r.id} className="shopee-review-item">
                  <div className="shopee-review-avatar">
                    <FiUser size={18} />
                  </div>
                  <div className="shopee-review-body">
                    <div className="shopee-review-user-row">
                      <span className="reviewer-name">{r.authorName}</span>
                      {r.verified && (
                        <span className="verified-buyer-badge">
                          <FiCheckCircle size={12} /> Đã mua hàng
                        </span>
                      )}
                    </div>
                    <div className="shopee-review-stars">
                      {'★'.repeat(r.rating)}
                      <span className="stars-empty">{'★'.repeat(5 - r.rating)}</span>
                    </div>
                    <div className="shopee-review-meta">
                      {formatReviewDate(r.createdAt)} | Sản phẩm: {r.sku || product.sku}
                    </div>

                    {/* Hiển thị các thẻ cảm nhận nhanh đã chọn từ OrderReview */}
                    {r.tags.length > 0 && (
                      <div className="review-tags-list">
                        {r.tags.map((tag, tIdx) => (
                          <span key={tIdx} className="review-tag-pill">
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}

                    {r.comment && <p className="shopee-review-text">{r.comment}</p>}

                    {/* Hiển thị ảnh thực tế khách tải lên */}
                    {r.images.length > 0 && (
                      <div className="review-media-grid">
                        {r.images.map((imgUrl, imgIdx) => (
                          <button
                            key={imgIdx}
                            type="button"
                            className="review-media-thumb"
                            onClick={() => setLightboxImage(imgUrl)}
                            title="Bấm để xem ảnh lớn"
                          >
                            <img src={imgUrl} alt={`Ảnh đánh giá ${imgIdx + 1}`} />
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      {/* Hộp xem phóng to ảnh đánh giá */}
      {lightboxImage && (
        <div
          className="review-lightbox-overlay"
          onClick={() => setLightboxImage(null)}
          role="dialog"
          aria-modal="true"
        >
          <div className="review-lightbox-content" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="review-lightbox-close"
              onClick={() => setLightboxImage(null)}
              aria-label="Đóng ảnh"
            >
              <FiX size={20} />
            </button>
            <img src={lightboxImage} alt="Ảnh đánh giá phóng to" />
          </div>
        </div>
      )}
    </div>
  );
};

export default ProductDetail;