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

// Ảnh mặc định khi sản phẩm hoặc gian hàng chưa có ảnh (có thể thay bằng URL riêng của bạn)
const FALLBACK_PRODUCT_IMG = 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=800';
const FALLBACK_SHOP_IMG = 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=200';

// Danh sách key trong localStorage có thể lưu thông tin khách hàng đăng nhập
const CUSTOMER_STORAGE_KEYS = ['customer', 'currentCustomer', 'user', 'currentUser', 'ctut_customer'];

// Các tham số điều chỉnh số lượng hiển thị cho khu vực Sản Phẩm Tương Tự
const SIMILAR_INITIAL_COUNT = 12; // Hiển thị ban đầu 12 sản phẩm
const SIMILAR_LOAD_STEP = 12;     // Số sản phẩm mở rộng thêm mỗi lần bấm "Xem Thêm"
const SIMILAR_MAX_ITEMS = 24;     // Tổng số sản phẩm gợi ý tối đa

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
 * Định dạng số lượt đã bán theo kiểu Shopee (ví dụ: 1200 -> 1,2k)
 */
const formatSoldCount = (count) => {
  const num = Number(count || 0);
  if (num >= 1000) {
    return `${(num / 1000).toFixed(1).replace('.', ',')}k`;
  }
  return String(num);
};

/**
 * Lấy mã gian hàng (storeId) an toàn từ bản ghi sản phẩm
 */
const getItemStoreId = (prod) => prod?.khoHangId ?? prod?.cuaHangId ?? prod?.storeId ?? null;

/**
 * Làm sạch đường dẫn ảnh đại diện (loại bỏ chuỗi rỗng, 'null', 'undefined')
 */
const cleanAvatarUrl = (url) => {
  if (typeof url !== 'string') return '';
  const trimmed = url.trim();
  if (!trimmed || trimmed === 'null' || trimmed === 'undefined') return '';
  return trimmed;
};

/**
 * Lấy tên shop chính xác (ưu tiên thông tin chi tiết từ bảng gian hàng)
 */
const resolveShopName = (item, storeObj) => {
  const candidates = [
    storeObj?.tenKho,
    storeObj?.tenCuaHang,
    storeObj?.tenShop,
    storeObj?.tenGianHang,
    item?.tenShop,
    item?.tenKho,
    item?.tenGianHang,
  ];
  const foundName = candidates.find((v) => typeof v === 'string' && v.trim());
  return foundName ? foundName.trim() : 'Gian Hàng Chính Hãng';
};

/**
 * Lấy ảnh đại diện (avatar) của shop chính xác
 */
const resolveShopAvatar = (item, storeObj) => {
  const candidates = [
    storeObj?.anhDaiDienShop,
    storeObj?.logoShop,
    storeObj?.anhDaiDien,
    storeObj?.avatar,
    storeObj?.hinhAnh,
    item?.anhDaiDienShop,
    item?.logoShop,
    item?.avatarShop,
  ];
  return candidates.map(cleanAvatarUrl).find(Boolean) || FALLBACK_SHOP_IMG;
};

/**
 * Lấy tên danh mục an toàn (hỗ trợ cả dạng chuỗi và dạng object)
 */
const getCategoryName = (prod) => {
  if (!prod) return '';
  if (typeof prod.danhMuc === 'string') return prod.danhMuc.trim();
  return String(prod.danhMuc?.tenDanhMuc || prod.tenDanhMuc || '').trim();
};

/**
 * Lấy giá bán hiện tại và giá gốc của sản phẩm
 */
const getSalePrice = (prod) => Number(prod?.giaBanHienTai ?? prod?.giaBan ?? prod?.giaBanLe ?? 0);
const getOriginalPrice = (prod) => Number(prod?.giaBan ?? getSalePrice(prod));

/**
 * Lấy ảnh đại diện đầu tiên của sản phẩm
 */
const getProductThumb = (prod) => {
  if (Array.isArray(prod?.danhSachHinhAnh) && prod.danhSachHinhAnh.length > 0) {
    const valid = prod.danhSachHinhAnh.find(Boolean);
    if (valid) return valid;
  }
  return prod?.hinhAnh || FALLBACK_PRODUCT_IMG;
};

/**
 * Tách từ khóa từ tên sản phẩm để so sánh độ tương đồng
 */
const extractKeywords = (text) => {
  const clean = String(text || '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, ' ');
  return new Set(clean.split(/\s+/).filter((word) => word.length >= 2));
};

/**
 * Lọc và sắp xếp danh sách sản phẩm tương tự dựa trên dữ liệu hiện có trên sàn
 */
const buildSimilarProducts = (currentProduct, allProducts, limit = SIMILAR_MAX_ITEMS) => {
  if (!currentProduct || !Array.isArray(allProducts)) return [];

  // Tách riêng ID bản ghi kho (id) và ID sản phẩm gốc (sanPhamId) để không so sánh chéo gây lọc nhầm
  const currentInvId = currentProduct.id != null ? String(currentProduct.id) : '';
  const currentProdId = currentProduct.sanPhamId != null ? String(currentProduct.sanPhamId) : '';
  const currentStoreId =
    getItemStoreId(currentProduct) != null ? String(getItemStoreId(currentProduct)) : '';
  const currentSku = currentProduct.sku ? String(currentProduct.sku).trim().toLowerCase() : '';
  const currentCat = getCategoryName(currentProduct).toLowerCase();
  const currentPrice = getSalePrice(currentProduct);
  const currentKeywords = extractKeywords(currentProduct.tenSanPham || currentProduct.tenHangHoa);

  const seenKeys = new Set();
  const scored = [];

  for (const item of allProducts) {
    if (!item) continue;

    const itemInvId = item.id != null ? String(item.id) : '';
    const itemProdId = item.sanPhamId != null ? String(item.sanPhamId) : '';
    const itemStoreId = getItemStoreId(item) != null ? String(getItemStoreId(item)) : '';
    const itemSku = item.sku ? String(item.sku).trim().toLowerCase() : '';

    // Bỏ qua đúng sản phẩm đang xem
    const isSameInventory = Boolean(currentInvId && itemInvId && currentInvId === itemInvId);
    const isSameStore = !currentStoreId || !itemStoreId || currentStoreId === itemStoreId;
    const isSameProdInSameShop = Boolean(
      currentProdId && itemProdId && currentProdId === itemProdId && isSameStore
    );
    const isSameSkuInSameShop = Boolean(
      currentSku && itemSku && currentSku === itemSku && isSameStore
    );
    if (isSameInventory || isSameProdInSameShop || isSameSkuInSameShop) continue;

    // Tránh trùng lặp bản ghi trong danh sách gợi ý
    const dedupeKey = itemInvId
      ? `inv::${itemInvId}`
      : `prod::${itemProdId}::store::${itemStoreId}::sku::${itemSku}`;
    if (seenKeys.has(dedupeKey)) continue;
    seenKeys.add(dedupeKey);

    let score = 0;

    // 1. Cùng danh mục: ưu tiên cao nhất
    const itemCat = getCategoryName(item).toLowerCase();
    const isSameCategory = Boolean(currentCat && itemCat && currentCat === itemCat);
    if (isSameCategory) {
      score += 50;
    }

    // 2. Trùng từ khóa trong tên sản phẩm
    const itemKeywords = extractKeywords(item.tenSanPham || item.tenHangHoa);
    let sharedWords = 0;
    currentKeywords.forEach((word) => {
      if (itemKeywords.has(word)) sharedWords += 1;
    });
    score += Math.min(30, sharedWords * 6);

    // 3. Gần khoảng giá bán
    const itemPrice = getSalePrice(item);
    if (currentPrice > 0 && itemPrice > 0) {
      const diffRatio = Math.abs(itemPrice - currentPrice) / currentPrice;
      if (diffRatio <= 0.3) score += 15;
      else if (diffRatio <= 0.6) score += 8;
    }

    // 4. Ưu tiên sản phẩm còn hàng và có lượt bán tốt
    const stock = item.soLuongKhaDung ?? item.soLuongThucTe ?? item.soLuongTon ?? 0;
    if (stock > 0) score += 5;
    const sold = Number(item.soLuongDaBan || 0);
    score += Math.min(10, sold * 0.2);

    scored.push({
      ...item,
      _similarityScore: score,
      _isSameCategory: isSameCategory,
    });
  }

  const ranked = scored.sort((a, b) => {
    if (b._similarityScore !== a._similarityScore) {
      return b._similarityScore - a._similarityScore;
    }
    return Number(b.soLuongDaBan || 0) - Number(a.soLuongDaBan || 0);
  });

  // Xen kẽ nhẹ giữa các gian hàng để danh sách sản phẩm tương tự đa dạng người bán
  const sellerQueues = [];
  const sellerMap = new Map();
  for (const item of ranked) {
    const key = String(getItemStoreId(item) ?? item.tenShop ?? 'default');
    if (!sellerMap.has(key)) {
      const q = [];
      sellerMap.set(key, q);
      sellerQueues.push(q);
    }
    sellerMap.get(key).push(item);
  }

  const interleaved = [];
  let round = 0;
  while (interleaved.length < limit) {
    let added = false;
    for (const q of sellerQueues) {
      if (round < q.length && interleaved.length < limit) {
        interleaved.push(q[round]);
        added = true;
      }
    }
    if (!added) break;
    round += 1;
  }

  return interleaved;
};

/**
 * Kiểm tra xem tên hiển thị có phải tên mặc định/giữ chỗ hay không
 */
const isGenericCustomerName = (name) => {
  const clean = String(name || '').trim();
  if (!clean) return true;
  return /^(khách hàng|người dùng|customer|user)(\s*#?\d*|\s+ctut)?$/i.test(clean);
};

/**
 * Lấy thông tin khách hàng đang đăng nhập (nếu có) để hỗ trợ bổ sung
 * tên thật & ảnh đại diện cho chính các đánh giá của họ.
 */
const getCurrentCustomerProfile = () => {
  const candidates = [];

  try {
    if (typeof authService?.getCurrentCustomer === 'function') {
      candidates.push(authService.getCurrentCustomer());
    }
    if (typeof authService?.getCustomer === 'function') {
      candidates.push(authService.getCustomer());
    }
    if (typeof authService?.getCurrentUser === 'function') {
      candidates.push(authService.getCurrentUser());
    }
    if (typeof authService?.getUser === 'function') {
      candidates.push(authService.getUser());
    }
  } catch (err) {
    console.warn('Không thể đọc thông tin khách hàng từ authService:', err);
  }

  for (const key of CUSTOMER_STORAGE_KEYS) {
    try {
      const raw = localStorage.getItem(key);
      if (raw) {
        candidates.push(JSON.parse(raw));
      }
    } catch {
      // Bỏ qua nếu dữ liệu lưu trữ không phải JSON
    }
  }

  const profile = candidates.find((item) => item && typeof item === 'object');
  if (!profile) return null;

  const userObj = profile.nguoiDung || profile.khachHang || profile.customer || profile.user || profile;

  const name = [
    userObj?.hoTen,
    userObj?.tenKhachHang,
    userObj?.tenNguoiDung,
    userObj?.fullName,
    userObj?.name,
    userObj?.ten,
    profile?.hoTen,
    profile?.fullName,
    profile?.name,
  ].find((v) => typeof v === 'string' && v.trim());

  const avatar = [
    userObj?.anhDaiDien,
    userObj?.avatar,
    userObj?.avatarUrl,
    userObj?.hinhDaiDien,
    profile?.anhDaiDien,
    profile?.avatar,
    profile?.avatarUrl,
  ]
    .map(cleanAvatarUrl)
    .find(Boolean);

  return {
    id: userObj?.id ?? userObj?.nguoiDungId ?? userObj?.khachHangId ?? profile?.id ?? null,
    email: userObj?.email || profile?.email || '',
    name: name ? name.trim() : '',
    avatar: avatar || '',
  };
};

/**
 * Trích xuất chính xác tên và ảnh đại diện khách hàng từ dữ liệu đánh giá
 */
const extractCustomerInfo = (raw, currentUser) => {
  const nestedUser = raw?.nguoiDung || raw?.khachHang || raw?.customer || raw?.user || null;

  const userId =
    raw?.nguoiDungId ??
    raw?.khachHangId ??
    raw?.customerId ??
    raw?.userId ??
    nestedUser?.id ??
    null;

  const userEmail = raw?.email || raw?.customerEmail || nestedUser?.email || '';

  const candidateNames = [
    raw?.customerName,
    raw?.tenKhachHang,
    raw?.tenNguoiDung,
    raw?.hoTen,
    raw?.authorName,
    raw?.fullName,
    raw?.name,
    nestedUser?.hoTen,
    nestedUser?.tenKhachHang,
    nestedUser?.tenNguoiDung,
    nestedUser?.fullName,
    nestedUser?.ten,
    nestedUser?.name,
    nestedUser?.tenDangNhap,
    nestedUser?.username,
  ];

  let authorName =
    candidateNames.find((v) => typeof v === 'string' && v.trim() && !isGenericCustomerName(v)) ||
    candidateNames.find((v) => typeof v === 'string' && v.trim()) ||
    '';
  authorName = authorName.trim();

  const candidateAvatars = [
    raw?.customerAvatar,
    raw?.authorAvatar,
    raw?.userAvatar,
    raw?.anhDaiDienKhachHang,
    raw?.anhDaiDien,
    raw?.avatar,
    raw?.avatarUrl,
    raw?.hinhDaiDien,
    nestedUser?.anhDaiDien,
    nestedUser?.avatar,
    nestedUser?.avatarUrl,
    nestedUser?.hinhDaiDien,
  ];

  let authorAvatar = candidateAvatars.map(cleanAvatarUrl).find(Boolean) || '';

  if (currentUser) {
    const sameId =
      currentUser.id != null && userId != null && String(currentUser.id) === String(userId);
    const sameEmail =
      currentUser.email &&
      userEmail &&
      String(currentUser.email).trim().toLowerCase() === String(userEmail).trim().toLowerCase();
    const sameName =
      currentUser.name &&
      authorName &&
      currentUser.name.toLowerCase() === authorName.toLowerCase();

    if (sameId || sameEmail) {
      if (isGenericCustomerName(authorName) && currentUser.name) {
        authorName = currentUser.name;
      }
      if (!authorAvatar && currentUser.avatar) {
        authorAvatar = currentUser.avatar;
      }
    } else if (sameName && !authorAvatar && currentUser.avatar) {
      authorAvatar = currentUser.avatar;
    }
  }

  if (!authorName) {
    authorName = userId ? `Khách hàng #${userId}` : 'Khách hàng CTUT';
  }

  return { userId, authorName, authorAvatar };
};

/**
 * Chuẩn hóa dữ liệu đánh giá từ cả 2 nguồn (API backend và reviewService cục bộ)
 */
const normalizeReview = (raw, fallbackSku = '', currentUser = null) => {
  const safeRating = Math.min(5, Math.max(1, Number(raw?.soSao ?? raw?.rating ?? 5) || 5));
  const { userId, authorName, authorAvatar } = extractCustomerInfo(raw, currentUser);

  return {
    id:
      raw?.id ||
      `${raw?.orderId || raw?.maDonHang || 'rev'}-${raw?.sku || fallbackSku}-${raw?.ngayTao || raw?.createdAt || Math.random()}`,
    userId,
    authorName,
    authorAvatar,
    rating: safeRating,
    comment: String(raw?.noiDung ?? raw?.comment ?? '').trim(),
    tags: Array.isArray(raw?.tags) ? raw.tags.filter(Boolean) : [],
    images: Array.isArray(raw?.images) ? raw.images.filter(Boolean) : [],
    createdAt: raw?.ngayTao || raw?.createdAt || '',
    verified: raw?.daMuaHang ?? raw?.verified ?? true,
    sku: raw?.sku || raw?.maHangHoa || fallbackSku,
    orderCode: raw?.maDonHang || raw?.orderCode || '',
    shopReply: String(raw?.phanHoiShop ?? raw?.shopReply ?? '').trim(),
    shopReplyAt: raw?.ngayPhanHoi || raw?.shopReplyAt || '',
    isAutoReply: Boolean(raw?.phanHoiTuDong ?? raw?.isAutoReply ?? false),
  };
};

/**
 * Đọc danh sách đánh giá cục bộ do OrderReview.jsx lưu thông qua reviewService.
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
 * Gộp đánh giá từ API và reviewService
 */
const mergeReviews = (apiReviews, localReviews, fallbackSku, currentUser) => {
  const combined = [...apiReviews, ...localReviews].map((r) =>
    normalizeReview(r, fallbackSku, currentUser)
  );
  const byKey = new Map();

  for (const item of combined) {
    const uniqueKey = item.orderCode
      ? `${item.orderCode}::${item.sku}`
      : String(item.id);

    if (!byKey.has(uniqueKey)) {
      byKey.set(uniqueKey, item);
    } else {
      const prev = byKey.get(uniqueKey);
      const bestName = !isGenericCustomerName(prev.authorName)
        ? prev.authorName
        : !isGenericCustomerName(item.authorName)
          ? item.authorName
          : prev.authorName || item.authorName;

      byKey.set(uniqueKey, {
        ...prev,
        ...item,
        authorName: bestName,
        authorAvatar: prev.authorAvatar || item.authorAvatar,
        comment: prev.comment || item.comment,
        tags: [...new Set([...prev.tags, ...item.tags])],
        images: [...new Set([...prev.images, ...item.images])],
        createdAt: prev.createdAt || item.createdAt,
        verified: Boolean(prev.verified || item.verified),
        shopReply: prev.shopReply || item.shopReply,
        shopReplyAt: prev.shopReplyAt || item.shopReplyAt,
        isAutoReply: prev.shopReply ? prev.isAutoReply : item.isAutoReply,
      });
    }
  }

  return Array.from(byKey.values()).sort((a, b) => {
    const timeA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const timeB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return (Number.isNaN(timeB) ? 0 : timeB) - (Number.isNaN(timeA) ? 0 : timeA);
  });
};

/**
 * Component hiển thị ảnh đại diện khách hàng đánh giá.
 */
const ReviewAvatar = ({ avatar, name }) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [avatar]);

  if (avatar && !imgError) {
    return (
      <div className="shopee-review-avatar has-image">
        <img
          src={avatar}
          alt={name || 'Ảnh đại diện khách hàng'}
          className="shopee-review-avatar-img"
          onError={() => setImgError(true)}
        />
      </div>
    );
  }

  if (name && !isGenericCustomerName(name)) {
    const parts = name.trim().split(/\s+/);
    const initial = parts[parts.length - 1]?.charAt(0).toUpperCase() || '';
    if (initial) {
      return (
        <div className="shopee-review-avatar has-initial" title={name}>
          <span>{initial}</span>
        </div>
      );
    }
  }

  return (
    <div className="shopee-review-avatar">
      <FiUser size={18} />
    </div>
  );
};

const ProductDetail = () => {
  const { productId } = useParams();
  const [product, setProduct] = useState(null);
  const [storeInfo, setStoreInfo] = useState(null);
  const [shopStats, setShopStats] = useState({ productCount: 0, reviewCount: 0 });
  const [reviews, setReviews] = useState([]);
  const [similarProducts, setSimilarProducts] = useState([]);
  const [visibleSimilarCount, setVisibleSimilarCount] = useState(SIMILAR_INITIAL_COUNT);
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

  // Tạo đường dẫn sản phẩm tương tự kèm inventoryId & storeId để bấm vào luôn mở đúng sản phẩm & đúng shop
  const buildSimilarProductPath = (item) => {
    const basePath = location.pathname.replace(/\/[^/]+$/, '') || '/products';
    const targetId = item.sanPhamId ?? item.id;
    const searchParams = new URLSearchParams();
    if (item.id != null) searchParams.set('inventoryId', String(item.id));
    const itemStoreId = getItemStoreId(item);
    if (itemStoreId != null) searchParams.set('storeId', String(itemStoreId));
    const queryString = searchParams.toString();
    return queryString ? `${basePath}/${targetId}?${queryString}` : `${basePath}/${targetId}`;
  };

  useEffect(() => {
    let isCancelled = false;

    // Cuộn lên đầu trang khi chuyển sang sản phẩm khác (trừ khi đi thẳng tới tab đánh giá)
    const params = new URLSearchParams(location.search);
    if (params.get('tab') !== 'reviews') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    const inventoryIdParam = params.get('inventoryId');
    const storeIdParam = params.get('storeId');

    const fetchProductData = async () => {
      setLoading(true);
      try {
        const allProds = await marketplaceService.getMarketplaceProducts();
        if (isCancelled) return;
        const safeAllProds = Array.isArray(allProds) ? allProds : [];

        let found = null;

        // Ưu tiên 1: Tìm chính xác theo mã bản ghi tồn kho (inventoryId) và mã shop (storeId)
        if (inventoryIdParam) {
          found =
            safeAllProds.find(
              (p) =>
                p.id != null &&
                String(p.id) === String(inventoryIdParam) &&
                (!storeIdParam || String(getItemStoreId(p) ?? '') === String(storeIdParam))
            ) ||
            safeAllProds.find((p) => p.id != null && String(p.id) === String(inventoryIdParam)) ||
            null;
        }

        // Ưu tiên 2: Tìm theo sanPhamId kết hợp storeId (tránh nhầm khi nhiều shop bán cùng mã sản phẩm)
        if (!found && storeIdParam) {
          found =
            safeAllProds.find(
              (p) =>
                p.sanPhamId != null &&
                String(p.sanPhamId) === String(productId) &&
                String(getItemStoreId(p) ?? '') === String(storeIdParam)
            ) || null;
        }

        // Ưu tiên 3: Tách riêng tìm theo sanPhamId TRƯỚC, không thấy mới kiểm tra sang p.id
        // (Khắc phục hoàn toàn lỗi p.id của sản phẩm này trùng với sanPhamId của sản phẩm khác)
        if (!found) {
          found =
            safeAllProds.find(
              (p) => p.sanPhamId != null && String(p.sanPhamId) === String(productId)
            ) ||
            safeAllProds.find((p) => p.id != null && String(p.id) === String(productId)) ||
            null;
        }

        // Ưu tiên 4: Gọi trực tiếp API lấy sản phẩm theo ID nếu chưa có trong danh sách sàn
        if (!found) {
          const directProd = await marketplaceService.getProductById(productId);
          if (isCancelled) return;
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
        setVisibleSimilarCount(SIMILAR_INITIAL_COUNT);

        if (found) {
          // Tạo danh sách sản phẩm tương tự từ dữ liệu hiện có trên sàn
          const relatedList = buildSimilarProducts(found, safeAllProds, SIMILAR_MAX_ITEMS);

          const itemKey = String(found.sku || found.id || '');
          setWishlisted(
            marketplaceService.getWishlist().some((w) => String(w.maHangHoa || w.id) === itemKey)
          );

          const storeId = getItemStoreId(found);

          // Lấy danh sách mã shop duy nhất của các sản phẩm tương tự để tải tên & avatar chuẩn xác
          const similarStoreIds = [
            ...new Set(
              relatedList
                .map((item) => getItemStoreId(item))
                .filter((sid) => sid !== null && sid !== undefined && sid !== '')
                .map(String)
            ),
          ];
          const extraStoreIds = similarStoreIds.filter((sid) => String(storeId ?? '') !== sid);

          const [apiRevs, storeRes, storeProdsRes, storeReviewsRes, extraStoreEntries] =
            await Promise.all([
              found.sku ? marketplaceService.getReviews(found.sku).catch(() => []) : Promise.resolve([]),
              storeId ? marketplaceService.getStoreById(storeId).catch(() => null) : Promise.resolve(null),
              storeId ? marketplaceService.getProductsByStore(storeId).catch(() => []) : Promise.resolve([]),
              storeId ? marketplaceService.getStoreReviews(storeId).catch(() => []) : Promise.resolve([]),
              Promise.all(
                extraStoreIds.map(async (sid) => {
                  try {
                    const info = await marketplaceService.getStoreById(sid);
                    return [sid, info || null];
                  } catch {
                    return [sid, null];
                  }
                })
              ),
            ]);

          if (isCancelled) return;

          // Tạo bảng tra cứu thông tin gian hàng theo storeId
          const storeLookup = new Map(extraStoreEntries);
          if (storeId != null && storeRes) {
            storeLookup.set(String(storeId), storeRes);
          }

          // Bổ sung đúng tên shop và avatar shop vào từng ô sản phẩm tương tự
          const enrichedSimilarProducts = relatedList.map((item) => {
            const itemStoreId = getItemStoreId(item);
            const matchedStore = itemStoreId != null ? storeLookup.get(String(itemStoreId)) : null;
            return {
              ...item,
              _shopName: resolveShopName(item, matchedStore),
              _shopAvatar: resolveShopAvatar(item, matchedStore),
            };
          });
          setSimilarProducts(enrichedSimilarProducts);

          marketplaceService.trackRecentlyViewed({
            id: found.id,
            maHangHoa: found.sku,
            tenHangHoa: found.tenSanPham,
            giaBanLe: found.giaBanHienTai ?? found.giaBan,
            hinhAnh: found.hinhAnh,
            cuaHangId: storeId,
            tenGianHang: resolveShopName(found, storeRes),
          });

          const currentCustomer = getCurrentCustomerProfile();
          const localRevs = getLocalReviewsForProduct(found);
          const mergedRevList = mergeReviews(
            Array.isArray(apiRevs) ? apiRevs : [],
            Array.isArray(localRevs) ? localRevs : [],
            found.sku,
            currentCustomer
          );

          setReviews(mergedRevList);
          setStoreInfo(storeRes || null);

          const apiStoreReviewCount = Array.isArray(storeReviewsRes) ? storeReviewsRes.length : 0;
          setShopStats({
            productCount: Array.isArray(storeProdsRes) ? storeProdsRes.length : 0,
            reviewCount: Math.max(apiStoreReviewCount, mergedRevList.length),
          });
        } else {
          setSimilarProducts([]);
          setStoreInfo(null);
          setReviews([]);
        }
      } catch (err) {
        if (!isCancelled) {
          console.error('Lỗi tải sản phẩm:', err);
        }
      } finally {
        if (!isCancelled) {
          setLoading(false);
        }
      }
    };

    fetchProductData();

    return () => {
      isCancelled = true;
    };
  }, [productId, location.search]);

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
    const targetStoreId = getItemStoreId(product);
    if (!targetStoreId) return;
    navigate('/profile', {
      state: {
        activeTab: 'chat',
        targetStoreId,
        storeName: resolveShopName(product, storeInfo),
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
      cuaHangId: getItemStoreId(product),
      tenGianHang: resolveShopName(product, storeInfo),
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

  const price = getSalePrice(product);
  const originalPrice = getOriginalPrice(product);
  const hasDiscount = originalPrice > price;

  const hasReviews = reviews.length > 0;
  const avgRatingValue = hasReviews
    ? reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0) / reviews.length
    : 0;
  const avgRating = hasReviews ? avgRatingValue.toFixed(1) : '0';
  const filledStars = hasReviews ? Math.min(5, Math.max(0, Math.round(avgRatingValue))) : 0;
  const starDisplay = '★'.repeat(filledStars) + '☆'.repeat(5 - filledStars);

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

  const shopDisplayName = resolveShopName(product, storeInfo);
  const shopLogo = resolveShopAvatar(product, storeInfo);
  const shopLocation = storeInfo?.diaChi || 'Kho Tổng & Cửa Hàng CTUT';
  const mainStoreId = getItemStoreId(product);

  const displayedSimilarProducts = similarProducts.slice(0, visibleSimilarCount);
  const hasMoreSimilar = visibleSimilarCount < similarProducts.length;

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
          <span>{getCategoryName(product) || 'Thiết Bị Công Nghệ'}</span>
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
              <span className={`rating-num ${hasReviews ? 'shopee-accent' : 'no-rating'}`}>
                {avgRating}
              </span>
              <span className={`stars ${hasReviews ? '' : 'empty-stars'}`}>{starDisplay}</span>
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
            <img
              src={shopLogo}
              alt={shopDisplayName}
              className="shop-strip-avatar"
              onError={(e) => {
                e.currentTarget.src = FALLBACK_SHOP_IMG;
              }}
            />
            <div className="shop-strip-identity">
              <h3 className="shop-strip-name">{shopDisplayName}</h3>
              <span className="shop-strip-online">
                {storeInfo?.gioMoCua ? `Hoạt động: ${storeInfo.gioMoCua}` : 'Gian Hàng Chính Hãng'}
              </span>
              <div className="shop-strip-buttons">
                <button type="button" className="btn-shopee-chat" onClick={handleOpenChatWithShop}>
                  <FiMessageSquare size={14} /> Chat Ngay
                </button>
                <Link to={`/stores/${mainStoreId}`} className="btn-shopee-view-shop">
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
                  <span className="detail-cat-link">{getCategoryName(product) || 'Thiết Bị Công Nghệ'}</span>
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
              <div className={`score-big-row ${hasReviews ? '' : 'no-rating'}`}>
                <strong>{avgRating}</strong> <span>trên 5</span>
              </div>
              <div className={`score-stars-row ${hasReviews ? '' : 'empty-stars'}`}>
                {starDisplay}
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
                  <ReviewAvatar avatar={r.authorAvatar} name={r.authorName} />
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

                    {r.shopReply && (
                      <div className="shopee-seller-reply-box">
                        <div className="seller-reply-header">
                          <strong>Phản Hồi Của {shopDisplayName}</strong>
                          {r.isAutoReply && <span className="seller-auto-thank-badge">Cảm ơn tự động</span>}
                        </div>
                        <p className="seller-reply-content">{r.shopReply}</p>
                      </div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* 5. SẢN PHẨM TƯƠNG TỰ / CÓ THỂ BẠN CŨNG THÍCH KIỂU SHOPEE */}
        {displayedSimilarProducts.length > 0 && (
          <section className="shopee-similar-section">
            <div className="shopee-similar-header">
              <h3 className="shopee-similar-title">SẢN PHẨM TƯƠNG TỰ</h3>
              <Link to="/" className="shopee-similar-view-all">
                Xem tất cả <FiChevronRight size={15} />
              </Link>
            </div>

            <div className="shopee-similar-grid">
              {displayedSimilarProducts.map((item) => {
                const itemSalePrice = getSalePrice(item);
                const itemOrigPrice = getOriginalPrice(item);
                const discountPercent =
                  itemOrigPrice > itemSalePrice && itemOrigPrice > 0
                    ? Math.round(((itemOrigPrice - itemSalePrice) / itemOrigPrice) * 100)
                    : 0;
                const itemStock = item.soLuongKhaDung ?? item.soLuongThucTe ?? item.soLuongTon ?? 0;
                const itemSold = item.soLuongDaBan ?? 0;
                const itemName = item.tenSanPham || item.tenHangHoa || 'Sản phẩm công nghệ';
                const itemCat = getCategoryName(item);
                const itemShopName = item._shopName || resolveShopName(item, null);
                const itemShopAvatar = item._shopAvatar || resolveShopAvatar(item, null);

                return (
                  <Link
                    key={`${item.id ?? item.sanPhamId}-${getItemStoreId(item) ?? ''}-${item.sku || ''}`}
                    to={buildSimilarProductPath(item)}
                    className="similar-product-card"
                  >
                    <div className="similar-card-image-wrap">
                      <img
                        src={getProductThumb(item)}
                        alt={itemName}
                        loading="lazy"
                        onError={(e) => {
                          e.currentTarget.src = FALLBACK_PRODUCT_IMG;
                        }}
                      />
                      {discountPercent > 0 && (
                        <span className="similar-discount-badge">-{discountPercent}%</span>
                      )}
                      {itemStock <= 0 && (
                        <span className="similar-out-stock-badge">Tạm hết hàng</span>
                      )}
                    </div>

                    <div className="similar-card-body">
                      <h4 className="similar-card-title" title={itemName}>
                        {itemName}
                      </h4>

                      <div className="similar-card-tags">
                        {item._isSameCategory && (
                          <span className="similar-tag-outline">Cùng danh mục</span>
                        )}
                        {discountPercent > 0 ? (
                          <span className="similar-tag-deal">Giảm giá</span>
                        ) : (
                          itemCat && !item._isSameCategory && (
                            <span className="similar-tag-cat">{itemCat}</span>
                          )
                        )}
                      </div>

                      <div className="similar-card-footer">
                        <span className="similar-card-price">
                          <span className="currency-symbol">₫</span>
                          {itemSalePrice.toLocaleString('vi-VN')}
                        </span>
                        <span className="similar-card-sold">
                          Đã bán {formatSoldCount(itemSold)}
                        </span>
                      </div>

                      {/* Thông tin Gian hàng (Avatar + Tên shop) */}
                      <div className="similar-card-shop" title={itemShopName}>
                        <img
                          src={itemShopAvatar}
                          alt={itemShopName}
                          className="similar-shop-avatar"
                          loading="lazy"
                          onError={(e) => {
                            e.currentTarget.src = FALLBACK_SHOP_IMG;
                          }}
                        />
                        <span className="similar-shop-name">{itemShopName}</span>
                      </div>
                    </div>
                  </Link>
                );
              })}
            </div>

            {similarProducts.length > SIMILAR_INITIAL_COUNT && (
              <div className="shopee-similar-more-wrap">
                {hasMoreSimilar ? (
                  <button
                    type="button"
                    className="btn-shopee-load-more"
                    onClick={() => setVisibleSimilarCount((prev) => prev + SIMILAR_LOAD_STEP)}
                  >
                    Xem Thêm
                  </button>
                ) : (
                  <button
                    type="button"
                    className="btn-shopee-load-more"
                    onClick={() => setVisibleSimilarCount(SIMILAR_INITIAL_COUNT)}
                  >
                    Thu Gọn
                  </button>
                )}
              </div>
            )}
          </section>
        )}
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