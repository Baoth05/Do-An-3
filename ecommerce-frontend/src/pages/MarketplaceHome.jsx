/**
 * ==============================================================================
 * Module: MarketplaceHome.jsx
 * Mô tả: Trang chủ Sàn Thương Mại Điện Tử (CTUT Gear Marketplace).
 * Chức năng:
 *   - Slider Banner Quảng cáo tuyển chọn bởi hệ thống.
 *   - Danh sách Gian hàng chính hãng (layout chuyên nghiệp, icon vector Feather).
 *   - Khối DANH MỤC lưới 2 hàng phong cách Shopee với bộ icon công nghệ nét mảnh.
 *   - Khối VOUCHER HÔM NAY dạng cuống vé & đồng hồ hiệu ứng cuộn số kiểu Shopee.
 *   - Lọc đa tiêu chí (Danh mục, Gian hàng, Tìm kiếm, Mức giá, Sắp xếp).
 *   - Tự động tải đánh giá thực tế và tính số sao trung bình theo n người đánh giá.
 * ==============================================================================
 */
import { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate, useLocation, useSearchParams } from 'react-router-dom';
import { marketplaceService } from '../services/marketplaceService';
import { authService } from '../services/authService';
import {
  FiCheck,
  FiGrid,
  FiSearch,
  FiFilter,
  FiX,
  FiTrendingUp,
  FiPackage,
  FiTag,
  FiClock,
  FiGift,
  FiMapPin,
  FiStar,
  FiShield,
  FiCheckCircle,
  FiArrowRight,
  FiShoppingBag,
} from 'react-icons/fi';
import PromoSlider from '../components/PromoSlider';
import './MarketplaceHome.css';

// ==============================================================================
// CÁC BIẾN CẤU HÌNH CÓ THỂ TÙY CHỈNH NHANH
// ==============================================================================
// Mốc số lượt phát hành mặc định dùng để vẽ thanh tiến trình lượt còn lại của voucher
const DEFAULT_VOUCHER_QUOTA = 200;

const DAILY_DAY_META = {
  1: { label: 'Thứ 2', theme: 'Khởi động tuần mới' },
  2: { label: 'Thứ 3', theme: 'Thứ 3 Công Nghệ' },
  3: { label: 'Thứ 4', theme: 'Giữa Tuần Săn Deal' },
  4: { label: 'Thứ 5', theme: 'Thứ 5 Vàng' },
  5: { label: 'Thứ 6', theme: 'Thứ 6 Rộn Ràng' },
  6: { label: 'Thứ 7', theme: 'Cuối Tuần Bùng Nổ' },
  0: { label: 'Chủ Nhật', theme: 'Siêu Sale Chủ Nhật' },
};

// Ảnh đại diện mặc định khi cửa hàng chưa cài ảnh hoặc link ảnh bị lỗi
const DEFAULT_STORE_AVATAR =
  'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=100';

/**
 * Component hiển thị từng chữ số đơn lẻ trong đồng hồ Shopee.
 * Khi giá trị thay đổi, React dựa vào key={value} để kích hoạt hiệu ứng cuộn từ dưới lên.
 */
const RollingDigit = ({ value }) => (
  <span className="shopee-cd-digit-viewport">
    <span key={value} className="shopee-cd-digit-value">
      {value}
    </span>
  </span>
);

/**
 * Component ô số màu đen kiểu Shopee (gồm 2 chữ số Giờ / Phút / Giây)
 */
const ShopeeCountdownBox = ({ pair }) => {
  const safePair = String(pair || '00').padStart(2, '0');
  return (
    <span className="shopee-cd-box" aria-label={safePair}>
      <RollingDigit value={safePair[0]} />
      <RollingDigit value={safePair[1]} />
    </span>
  );
};

/**
 * Chuẩn hóa dữ liệu danh sách đánh giá trả về từ API thành mảng
 */
const normalizeReviewList = (rawData) => {
  if (Array.isArray(rawData)) return rawData;
  if (!rawData || typeof rawData !== 'object') return [];
  if (Array.isArray(rawData.data)) return rawData.data;
  if (Array.isArray(rawData.content)) return rawData.content;
  if (Array.isArray(rawData.reviews)) return rawData.reviews;
  if (Array.isArray(rawData.danhGias)) return rawData.danhGias;
  if (Array.isArray(rawData.danhSachDanhGia)) return rawData.danhSachDanhGia;
  return [];
};

/**
 * Lấy danh sách các mã định danh có thể dùng để gọi getReviews(maHangHoa)
 */
const getProductReviewKeys = (product) => {
  const candidates = [product?.maHangHoa, product?.sku, product?.sanPhamId, product?.id]
    .filter((val) => val !== undefined && val !== null && String(val).trim() !== '')
    .map((val) => String(val).trim());
  return [...new Set(candidates)];
};

/**
 * Tính số sao trung bình thực tế từ n lượt đánh giá hợp lệ (1 - 5 sao)
 */
const getProductRatingInfo = (product, fetchedReviews = null) => {
  const embeddedReviews =
    product.danhGias ||
    product.reviews ||
    product.danhSachDanhGia ||
    product.danhGiaList;

  const reviewList = Array.isArray(fetchedReviews)
    ? fetchedReviews
    : Array.isArray(embeddedReviews)
      ? embeddedReviews
      : null;

  if (Array.isArray(reviewList)) {
    const validStars = reviewList
      .map((item) =>
        Number(
          item?.soSao ??
            item?.diemSao ??
            item?.soDiem ??
            item?.sao ??
            item?.rating ??
            item?.diemDanhGia ??
            item?.star ??
            item?.stars ??
            0
        )
      )
      .filter((star) => Number.isFinite(star) && star >= 1 && star <= 5);

    const n = validStars.length;

    if (n === 0) {
      return { hasRating: false, average: 0, averageText: null, count: 0 };
    }

    const totalStars = validStars.reduce((sum, star) => sum + star, 0);
    const avgNumber = totalStars / n;

    return {
      hasRating: true,
      average: avgNumber,
      averageText: avgNumber.toFixed(1),
      count: n,
    };
  }

  const totalRatingSum = Number(
    product.tongSoSao ?? product.totalStars ?? product.sumRating ?? 0
  );
  const reviewCount = Number(
    product.soLuotDanhGia ??
      product.soDanhGia ??
      product.tongDanhGia ??
      product.reviewCount ??
      product.totalReviews ??
      -1
  );

  if (totalRatingSum > 0 && reviewCount > 0) {
    const avgNumber = totalRatingSum / reviewCount;
    return {
      hasRating: true,
      average: avgNumber,
      averageText: avgNumber.toFixed(1),
      count: reviewCount,
    };
  }

  if (reviewCount === 0) {
    return { hasRating: false, average: 0, averageText: null, count: 0 };
  }

  const rawAverage = Number(
    product.soSaoTrungBinh ??
      product.diemTrungBinh ??
      product.danhGiaTrungBinh ??
      product.averageRating ??
      product.avgRating ??
      product.rating ??
      0
  );

  if (rawAverage > 0) {
    return {
      hasRating: true,
      average: rawAverage,
      averageText: rawAverage.toFixed(1),
      count: reviewCount > 0 ? reviewCount : 0,
    };
  }

  return { hasRating: false, average: 0, averageText: null, count: 0 };
};

/**
 * Bộ icon SVG nét mảnh cho khối Danh mục
 */
const CategoryIcon = ({ type }) => {
  const props = {
    width: 28,
    height: 28,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.7,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  };

  switch (type) {
    case 'laptop':
      return (
        <svg {...props}>
          <rect x="3" y="4" width="18" height="12" rx="1.5" />
          <path d="M1 19h22" />
          <path d="M8 19l1-3h6l1 3" />
        </svg>
      );
    case 'laptop-gaming':
      return (
        <svg {...props}>
          <rect x="3" y="4" width="18" height="12" rx="1.5" />
          <path d="M1 19h22" />
          <path d="M10 8.5l2 1.5-2 1.5" />
          <path d="M14 11.5h2" />
        </svg>
      );
    case 'pc':
      return (
        <svg {...props}>
          <rect x="6" y="2" width="12" height="20" rx="1.5" />
          <line x1="9" y1="6" x2="15" y2="6" />
          <line x1="9" y1="9" x2="15" y2="9" />
          <circle cx="12" cy="16" r="2.2" />
        </svg>
      );
    case 'vga':
      return (
        <svg {...props}>
          <rect x="2" y="6" width="20" height="11" rx="1.5" />
          <circle cx="8" cy="11.5" r="2.5" />
          <circle cx="16" cy="11.5" r="2.5" />
          <path d="M6 17v2h8v-2" />
        </svg>
      );
    case 'main-cpu':
      return (
        <svg {...props}>
          <rect x="6" y="6" width="12" height="12" rx="1.5" />
          <rect x="9.5" y="9.5" width="5" height="5" />
          <path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4" />
        </svg>
      );
    case 'case':
      return (
        <svg {...props}>
          <rect x="5" y="3" width="14" height="18" rx="1.5" />
          <circle cx="12" cy="9" r="2.5" />
          <circle cx="12" cy="16" r="2" />
        </svg>
      );
    case 'ram-ssd':
      return (
        <svg {...props}>
          <rect x="2" y="7" width="20" height="9" rx="1" />
          <rect x="5" y="9.5" width="3" height="4" />
          <rect x="10.5" y="9.5" width="3" height="4" />
          <rect x="16" y="9.5" width="3" height="4" />
          <path d="M5 16v2M9 16v2M15 16v2M19 16v2" />
        </svg>
      );
    case 'monitor':
      return (
        <svg {...props}>
          <rect x="2" y="3" width="20" height="13" rx="1.5" />
          <path d="M8 21h8" />
          <path d="M12 16v5" />
        </svg>
      );
    case 'keyboard':
      return (
        <svg {...props}>
          <rect x="2" y="6" width="20" height="12" rx="1.5" />
          <path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01" />
          <path d="M6 14h.01M18 14h.01M9 14h6" />
        </svg>
      );
    case 'mouse':
      return (
        <svg {...props}>
          <rect x="7" y="3" width="10" height="18" rx="5" />
          <line x1="12" y1="7" x2="12" y2="10" />
        </svg>
      );
    case 'headset':
      return (
        <svg {...props}>
          <path d="M4 13v-1a8 8 0 0 1 16 0v1" />
          <rect x="2" y="13" width="4" height="6" rx="1.5" />
          <rect x="18" y="13" width="4" height="6" rx="1.5" />
        </svg>
      );
    case 'speaker':
      return (
        <svg {...props}>
          <rect x="5" y="2" width="14" height="20" rx="2" />
          <circle cx="12" cy="7" r="1.5" />
          <circle cx="12" cy="15" r="3.5" />
        </svg>
      );
    case 'phone':
      return (
        <svg {...props}>
          <rect x="6" y="2" width="12" height="20" rx="2" />
          <line x1="11" y1="18" x2="13" y2="18" />
        </svg>
      );
    case 'console':
      return (
        <svg {...props}>
          <rect x="2" y="7" width="20" height="10" rx="4" />
          <path d="M6 12h4M8 10v4" />
          <circle cx="15.5" cy="11" r="0.8" fill="currentColor" />
          <circle cx="17.5" cy="13" r="0.8" fill="currentColor" />
        </svg>
      );
    case 'chair':
      return (
        <svg {...props}>
          <path d="M8 3h8l1 9H7l1-9z" />
          <path d="M5 12h14v3H5z" />
          <path d="M12 15v6M8 21h8" />
        </svg>
      );
    case 'accessory':
    default:
      return (
        <svg {...props}>
          <path d="M12 2v12" />
          <path d="M8 6l4-4 4 4" />
          <circle cx="12" cy="17" r="3" />
          <path d="M5 11v2a3 3 0 0 0 3 3h1" />
          <path d="M19 11v2a3 3 0 0 1-3 3h-1" />
        </svg>
      );
  }
};

/**
 * Danh sách danh mục phong cách Shopee
 */
const SHOPEE_CATEGORIES = [
  {
    id: 'laptop',
    label: 'Laptop',
    icon: 'laptop',
    keywords: ['laptop', 'macbook', 'ultrabook', 'máy tính xách tay'],
  },
  {
    id: 'laptop-gaming',
    label: 'Laptop Gaming',
    icon: 'laptop-gaming',
    keywords: ['laptop gaming', 'rog', 'tuf', 'nitro', 'legion', 'predator', 'katana', 'loq', 'victus'],
  },
  {
    id: 'pc',
    label: 'PC - Máy Bộ',
    icon: 'pc',
    keywords: ['pc', 'máy bộ', 'desktop', 'máy tính bàn', 'imac'],
    excludeKeywords: ['laptop'],
  },
  {
    id: 'vga',
    label: 'VGA - Card Đồ Họa',
    icon: 'vga',
    keywords: ['vga', 'card màn hình', 'card đồ họa', 'rtx', 'gtx', 'radeon', 'gpu'],
    excludeKeywords: ['laptop', 'pc', 'máy bộ'],
  },
  {
    id: 'main-cpu',
    label: 'Main, CPU',
    icon: 'main-cpu',
    keywords: ['mainboard', 'bo mạch chủ', 'cpu', 'vi xử lý', 'intel core', 'ryzen'],
    excludeKeywords: ['laptop', 'pc'],
  },
  {
    id: 'case',
    label: 'Case, Nguồn, Tản',
    icon: 'case',
    keywords: ['case', 'vỏ máy', 'nguồn', 'psu', 'tản nhiệt', 'fan'],
    excludeKeywords: ['laptop', 'điện thoại'],
  },
  {
    id: 'ram-ssd',
    label: 'Ổ Cứng, RAM',
    icon: 'ram-ssd',
    keywords: ['ram', 'ssd', 'hdd', 'ổ cứng', 'thẻ nhớ', 'nvme'],
    excludeKeywords: ['laptop', 'điện thoại', 'tablet'],
  },
  {
    id: 'monitor',
    label: 'Màn Hình',
    icon: 'monitor',
    keywords: ['màn hình', 'monitor', 'lcd', 'oled'],
    excludeKeywords: ['laptop', 'điện thoại'],
  },
  {
    id: 'keyboard',
    label: 'Bàn Phím',
    icon: 'keyboard',
    keywords: ['bàn phím', 'keyboard', 'keycap'],
  },
  {
    id: 'mouse',
    label: 'Chuột + Lót Chuột',
    icon: 'mouse',
    keywords: ['chuột', 'mouse', 'lót chuột', 'pad chuột'],
  },
  {
    id: 'headset',
    label: 'Tai Nghe',
    icon: 'headset',
    keywords: ['tai nghe', 'headset', 'headphone', 'earphone', 'airpods'],
  },
  {
    id: 'speaker',
    label: 'Loa, Mic, Webcam',
    icon: 'speaker',
    keywords: ['loa', 'speaker', 'micro', 'mic', 'webcam'],
  },
  {
    id: 'phone',
    label: 'Điện Thoại & Tablet',
    icon: 'phone',
    keywords: ['điện thoại', 'tablet', 'iphone', 'ipad', 'samsung', 'xiaomi', 'smartphone'],
  },
  {
    id: 'console',
    label: 'Handheld, Console',
    icon: 'console',
    keywords: ['handheld', 'console', 'ps5', 'xbox', 'nintendo', 'tay cầm', 'rog ally', 'steam deck'],
  },
  {
    id: 'chair',
    label: 'Ghế - Bàn Gaming',
    icon: 'chair',
    keywords: ['ghế', 'bàn gaming', 'chair', 'desk'],
  },
  {
    id: 'accessory',
    label: 'Phụ Kiện (Hub, Cáp)',
    icon: 'accessory',
    keywords: ['phụ kiện', 'hub', 'cáp', 'sạc', 'adapter', 'pin dự phòng', 'giá đỡ'],
  },
];

// Hàm rút gọn số lượng đã bán (VD: 1250 -> 1,2k)
const formatSoldCount = (count = 0) => {
  const num = Number(count) || 0;
  if (num >= 1000) {
    return `${(num / 1000).toFixed(1).replace('.', ',')}k`;
  }
  return num.toString();
};

const KNOWN_BRANDS = [
  'ASUS', 'MSI', 'ACER', 'DELL', 'HP', 'LENOVO', 'APPLE',
  'GIGABYTE', 'LOGITECH', 'RAZER', 'CORSAIR', 'SONY',
  'SAMSUNG', 'LG', 'INTEL', 'AMD', 'NVIDIA', 'KINGSTON',
];

const DEFAULT_BRAND = 'Chính hãng';

const getProductBrand = (product) => {
  if (!product) {
    return DEFAULT_BRAND;
  }

  const rawBrand =
    product.thuongHieu ||
    product.hangSanXuat ||
    product.nhaSanXuat ||
    product.brand ||
    product.manufacturer;

  if (rawBrand && String(rawBrand).trim() !== '') {
    return String(rawBrand).trim();
  }

  const productName = String(product.tenSanPham || product.name || '').toUpperCase();
  const matchedBrand = KNOWN_BRANDS.find((brand) => productName.includes(brand));

  return matchedBrand || DEFAULT_BRAND;
};

const PRICE_RANGE_OPTIONS = [
  { value: 'ALL', label: 'Tất cả mức giá' },
  { value: '1K_10K', label: 'Từ 1.000 đ - 10.000 đ' },
  { value: '1K_3K', label: '1.000 đ - 3.000 đ' },
  { value: '4K_6K', label: '4.000 đ - 6.000 đ' },
  { value: '7K_10K', label: '7.000 đ - 10.000 đ' },
  { value: 'OVER_10K', label: 'Trên 10.000 đ' },
];

const getPriceRangeLabel = (value) =>
  PRICE_RANGE_OPTIONS.find((opt) => opt.value === value)?.label || '';

/**
 * Xen kẽ sản phẩm đều giữa các gian hàng (Weighted Smooth Interleaving)
 * giúp tránh hiển thị liên tiếp nhiều sản phẩm của cùng một người bán
 * và tránh đặt 2 thẻ trùng mã sản phẩm cạnh nhau.
 */
const interleaveProductsBySeller = (items) => {
  if (!Array.isArray(items) || items.length <= 1) return items;

  const bucketsMap = new Map();
  items.forEach((item) => {
    const sellerKey = String(item.khoHangId ?? item.cuaHangId ?? item.tenShop ?? 'default');
    if (!bucketsMap.has(sellerKey)) {
      bucketsMap.set(sellerKey, []);
    }
    bucketsMap.get(sellerKey).push(item);
  });

  if (bucketsMap.size <= 1) return [...items];

  const buckets = Array.from(bucketsMap.entries()).map(([sellerKey, list]) => {
    // Bên trong mỗi shop, rải đều theo danh mục/nhóm sản phẩm để không lặp loại liên tiếp
    const catMap = new Map();
    list.forEach((item) => {
      const catKey = String(item.danhMuc || 'other').toLowerCase();
      if (!catMap.has(catKey)) catMap.set(catKey, []);
      catMap.get(catKey).push(item);
    });
    const catQueues = Array.from(catMap.values()).map((q) => ({
      items: q,
      idx: 0,
      total: q.length,
    }));
    const mixedList = [];
    while (mixedList.length < list.length) {
      let bestCat = null;
      let bestCatScore = Infinity;
      for (const cq of catQueues) {
        if (cq.idx >= cq.total) continue;
        const score = (cq.idx + 0.5) / cq.total;
        if (score < bestCatScore) {
          bestCatScore = score;
          bestCat = cq;
        }
      }
      if (!bestCat) break;
      mixedList.push(bestCat.items[bestCat.idx++]);
    }

    return {
      sellerKey,
      items: mixedList,
      idx: 0,
      total: mixedList.length,
    };
  });

  // Sắp xếp shop nhiều sản phẩm hơn lên trước để phân phối nhịp đều
  buckets.sort((a, b) => b.total - a.total);

  const result = [];
  let lastSeller = null;
  let lastProductId = null;

  while (result.length < items.length) {
    const available = buckets.filter((b) => b.idx < b.total);
    if (available.length === 0) break;

    available.sort((a, b) => {
      const scoreA = (a.idx + 0.5) / a.total;
      const scoreB = (b.idx + 0.5) / b.total;
      if (Math.abs(scoreA - scoreB) > 1e-6) return scoreA - scoreB;
      if (a.sellerKey === lastSeller && b.sellerKey !== lastSeller) return 1;
      if (b.sellerKey === lastSeller && a.sellerKey !== lastSeller) return -1;
      return b.total - a.total;
    });

    let chosen = available[0];
    // Nếu shop đứng đầu trùng với shop vừa hiển thị và có shop khác bám sát nhịp, ưu tiên đảo shop
    if (chosen.sellerKey === lastSeller && available.length > 1) {
      const alt = available[1];
      const chosenScore = (chosen.idx + 0.5) / chosen.total;
      const altScore = (alt.idx + 0.5) / alt.total;
      if (altScore - chosenScore < 0.08) {
        chosen = alt;
      }
    }

    // Tránh đặt 2 thẻ cùng sanPhamId đứng ngay cạnh nhau nếu còn sản phẩm khác trong cùng shop
    let nextItem = chosen.items[chosen.idx];
    const nextPid = String(nextItem?.sanPhamId ?? '');
    if (nextPid && nextPid === lastProductId && chosen.idx + 1 < chosen.total) {
      const swapIdx = chosen.items.findIndex(
        (cand, i) => i > chosen.idx && String(cand?.sanPhamId ?? '') !== lastProductId
      );
      if (swapIdx !== -1) {
        chosen.items[chosen.idx] = chosen.items[swapIdx];
        chosen.items[swapIdx] = nextItem;
        nextItem = chosen.items[chosen.idx];
      }
    }

    chosen.idx += 1;
    result.push(nextItem);
    lastSeller = chosen.sellerKey;
    lastProductId = String(nextItem?.sanPhamId ?? '');
  }

  return result;
};

const MarketplaceHome = () => {
  const [products, setProducts] = useState([]);
  const [stores, setStores] = useState([]);
  const [reviewsByProduct, setReviewsByProduct] = useState({});
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedStore, setSelectedStore] = useState('ALL');
  const [sortBy, setSortBy] = useState('DEFAULT');
  const [priceRange, setPriceRange] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [addedNotice, setAddedNotice] = useState(null);
  const [dailyVouchers, setDailyVouchers] = useState([]);
  const [savedVouchers, setSavedVouchers] = useState([]);
  const [claimingCode, setClaimingCode] = useState('');
  const [countdown, setCountdown] = useState({ hours: '00', minutes: '00', seconds: '00' });

  const todayDayInfo = useMemo(() => {
    const dow = new Date().getDay();
    return DAILY_DAY_META[dow] || DAILY_DAY_META[1];
  }, []);

  // Đồng hồ đếm ngược đến hết hạn voucher hôm nay (23:59:59)
  useEffect(() => {
    const targetIso = dailyVouchers[0]?.ngayHetHan;
    const calcRemaining = () => {
      const now = new Date();
      const target = targetIso
        ? new Date(targetIso)
        : new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
      const diffMs = Math.max(0, target.getTime() - now.getTime());
      const totalSec = Math.floor(diffMs / 1000);
      const h = String(Math.floor(totalSec / 3600)).padStart(2, '0');
      const m = String(Math.floor((totalSec % 3600) / 60)).padStart(2, '0');
      const s = String(totalSec % 60).padStart(2, '0');
      setCountdown({ hours: h, minutes: m, seconds: s });
      return diffMs;
    };

    calcRemaining();
    const timer = setInterval(() => {
      const rem = calcRemaining();
      if (rem === 0 && dailyVouchers.length > 0) {
        marketplaceService.getDailyVouchers().then((next) => {
          if (Array.isArray(next)) setDailyVouchers(next);
        });
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [dailyVouchers]);

  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryParam = searchParams.get('q') || '';

  useEffect(() => {
    let isMounted = true;

    const fetchData = async () => {
      setLoading(true);
      try {
        const [prodData, storeData, dailyData, savedData] = await Promise.all([
          marketplaceService.getMarketplaceProducts(),
          marketplaceService.getStores(),
          marketplaceService.getDailyVouchers(),
          authService.isCustomerAuthenticated()
            ? marketplaceService.getUserSavedVouchers().catch(() => [])
            : Promise.resolve([]),
        ]);

        if (!isMounted) return;

        const safeProducts = Array.isArray(prodData) ? prodData : [];
        const safeStores = Array.isArray(storeData) ? storeData : [];
        const safeDailyVouchers = Array.isArray(dailyData) ? dailyData : [];
        const safeSavedVouchers = Array.isArray(savedData) ? savedData : [];

        setProducts(safeProducts);
        setStores(safeStores);
        setDailyVouchers(safeDailyVouchers);
        setSavedVouchers(safeSavedVouchers);

        if (typeof marketplaceService.getReviews === 'function' && safeProducts.length > 0) {
          const reviewRequestCache = new Map();

          const fetchReviewsCached = (code) => {
            if (!reviewRequestCache.has(code)) {
              reviewRequestCache.set(
                code,
                marketplaceService
                  .getReviews(code)
                  .then((res) => normalizeReviewList(res))
                  .catch(() => [])
              );
            }
            return reviewRequestCache.get(code);
          };

          const uniqueProductsMap = new Map();
          safeProducts.forEach((p) => {
            const productKey = String(p.sanPhamId ?? p.sku ?? p.id ?? '');
            if (!productKey || uniqueProductsMap.has(productKey)) return;

            const initialInfo = getProductRatingInfo(p);
            if (!initialInfo.hasRating) {
              uniqueProductsMap.set(productKey, p);
            }
          });

          const uniqueEntries = Array.from(uniqueProductsMap.entries());

          if (uniqueEntries.length > 0) {
            const results = await Promise.allSettled(
              uniqueEntries.map(async ([productKey, product]) => {
                const candidateKeys = getProductReviewKeys(product);
                for (const code of candidateKeys) {
                  const list = await fetchReviewsCached(code);
                  if (list.length > 0) {
                    return [productKey, list];
                  }
                }
                return [productKey, []];
              })
            );

            if (!isMounted) return;

            const reviewMap = {};
            results.forEach((res) => {
              if (res.status === 'fulfilled') {
                const [productKey, list] = res.value;
                reviewMap[productKey] = list;
              }
            });
            setReviewsByProduct(reviewMap);
          }
        }
      } catch (err) {
        console.error('Lỗi tải dữ liệu marketplace:', err);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    };

    fetchData();
    return () => {
      isMounted = false;
    };
  }, []);

  const storeMap = useMemo(() => {
    const map = {};
    stores.forEach((store) => {
      map[String(store.id)] = store;
    });
    return map;
  }, [stores]);

  const productCountByStore = useMemo(() => {
    const counts = {};
    products.forEach((p) => {
      const storeId = String(p.khoHangId ?? p.cuaHangId ?? '');
      if (storeId) {
        counts[storeId] = (counts[storeId] || 0) + 1;
      }
    });
    return counts;
  }, [products]);

  const selectedStoreObj = useMemo(() => {
    if (selectedStore === 'ALL') return null;
    return storeMap[String(selectedStore)] || null;
  }, [storeMap, selectedStore]);

  const handleClaimDailyVoucher = async (voucher) => {
    if (!authService.isCustomerAuthenticated()) {
      navigate('/login', {
        state: {
          from: location,
          message: 'Vui lòng đăng nhập tài khoản khách hàng để nhận và lưu mã giảm giá!',
        },
      });
      return;
    }
    setClaimingCode(voucher.maVoucher);
    try {
      await marketplaceService.saveUserVoucher(voucher);
      const refreshed = await marketplaceService.getUserSavedVouchers();
      setSavedVouchers(refreshed);
      setAddedNotice({
        isExisting: false,
        text: `Đã nhận mã ${voucher.maVoucher} (Giảm ${voucher.phanTramGiam}%) vào ví voucher!`,
      });
      setTimeout(() => setAddedNotice(null), 3000);
    } catch (err) {
      setAddedNotice({
        isExisting: true,
        text: err?.message || 'Không thể nhận mã giảm giá lúc này.',
      });
      setTimeout(() => setAddedNotice(null), 3000);
    } finally {
      setClaimingCode('');
    }
  };

  const handleSelectCategory = (catId) => {
    setSelectedCategory((prev) => (prev === catId ? 'ALL' : catId));
  };

  const activeCategoryObj = useMemo(
    () => SHOPEE_CATEGORIES.find((c) => c.id === selectedCategory) || null,
    [selectedCategory]
  );

  const filteredProducts = useMemo(() => {
    let result = products.filter((p) => {
      let matchCat = true;
      if (selectedCategory !== 'ALL' && activeCategoryObj) {
        const prodName = (p.tenSanPham || '').toLowerCase();
        const prodCat = (p.danhMuc || '').toLowerCase();
        const combinedText = `${prodName} ${prodCat}`;

        const hasKeyword = activeCategoryObj.keywords.some((kw) =>
          combinedText.includes(kw.toLowerCase())
        );
        const hasExcluded = (activeCategoryObj.excludeKeywords || []).some((ex) =>
          combinedText.includes(ex.toLowerCase())
        );

        matchCat = hasKeyword && !hasExcluded;
      }

      const matchStore = selectedStore === 'ALL' || p.khoHangId === Number(selectedStore);

      let matchQuery = true;
      if (queryParam.trim()) {
        const q = queryParam.toLowerCase().trim();
        const nameMatch = (p.tenSanPham || '').toLowerCase().includes(q);
        const skuMatch = (p.sku || '').toLowerCase().includes(q);
        const shopMatch = (p.tenShop || p.tenKho || '').toLowerCase().includes(q);
        const catMatch = (p.danhMuc || '').toLowerCase().includes(q);
        matchQuery = nameMatch || skuMatch || shopMatch || catMatch;
      }

      const price = Number(p.giaBanHienTai ?? p.giaBan ?? 0);
      let matchPrice = true;
      if (priceRange === '1K_10K') matchPrice = price >= 1000 && price <= 10000;
      else if (priceRange === '1K_3K') matchPrice = price >= 1000 && price <= 3000;
      else if (priceRange === '4K_6K') matchPrice = price > 3000 && price <= 6000;
      else if (priceRange === '7K_10K') matchPrice = price > 6000 && price <= 10000;
      else if (priceRange === 'OVER_10K') matchPrice = price > 10000;

      return matchCat && matchStore && matchQuery && matchPrice;
    });

    // Luôn xen kẽ đều theo gian hàng trước; nếu có tiêu chí sắp xếp cụ thể thì sort ổn định
    // để các sản phẩm đồng hạng (vd cùng mức giá) vẫn giữ thứ tự xen kẽ người bán.
    result = interleaveProductsBySeller(result);

    if (sortBy === 'PRICE_ASC') {
      result.sort((a, b) => Number(a.giaBanHienTai ?? a.giaBan ?? 0) - Number(b.giaBanHienTai ?? b.giaBan ?? 0));
    } else if (sortBy === 'PRICE_DESC') {
      result.sort((a, b) => Number(b.giaBanHienTai ?? b.giaBan ?? 0) - Number(a.giaBanHienTai ?? a.giaBan ?? 0));
    } else if (sortBy === 'SOLD') {
      result.sort((a, b) => (b.soLuongDaBan || 0) - (a.soLuongDaBan || 0));
    } else if (sortBy === 'RATING') {
      result.sort((a, b) => {
        const ratingA = getProductRatingInfo(a, reviewsByProduct[String(a.sanPhamId)]);
        const ratingB = getProductRatingInfo(b, reviewsByProduct[String(b.sanPhamId)]);
        if (ratingB.average !== ratingA.average) {
          return ratingB.average - ratingA.average;
        }
        return ratingB.count - ratingA.count;
      });
    } else if (sortBy === 'NAME') {
      result.sort((a, b) => (a.tenSanPham || '').localeCompare(b.tenSanPham || ''));
    }

    return result;
  }, [
    products,
    reviewsByProduct,
    selectedCategory,
    activeCategoryObj,
    selectedStore,
    queryParam,
    priceRange,
    sortBy,
  ]);

  const clearAllFilters = () => {
    setSelectedCategory('ALL');
    setSelectedStore('ALL');
    setSortBy('DEFAULT');
    setPriceRange('ALL');
    setSearchParams({});
  };

  const hasActiveFilters =
    selectedCategory !== 'ALL' ||
    selectedStore !== 'ALL' ||
    queryParam ||
    priceRange !== 'ALL' ||
    sortBy !== 'DEFAULT';

  return (
    <div className="marketplace-home">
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

      {/* THANH TRƯỢT QUẢNG CÁO */}
      {!queryParam && (
        <section className="container promo-slider-section" style={{ paddingTop: '20px' }}>
          <PromoSlider products={products} stores={stores} />
        </section>
      )}

      {/* KHỐI GIAN HÀNG CHÍNH HÃNG - BỐ CỤC CHUYÊN NGHIỆP */}
      {!queryParam && (
        <section className="stores-section">
          <div className="container">
            <div className="official-stores-shell">
              <div className="official-stores-header">
                <div className="official-header-left">
                  <div className="official-header-icon" aria-hidden="true">
                    <FiShoppingBag size={20} />
                  </div>
                  <div className="official-header-copy">
                    <div className="official-title-row">
                      <h3 className="official-section-title">GIAN HÀNG CHÍNH HÃNG</h3>
                      <span className="official-count-badge">{stores.length} gian hàng</span>
                    </div>
                    <div className="official-trust-strip">
                      <span className="trust-item">
                        <FiShield size={13} /> 100% Chính hãng
                      </span>
                      <span className="trust-divider" aria-hidden="true" />
                      <span className="trust-item">
                        <FiCheckCircle size={13} /> Đã kiểm duyệt chất lượng
                      </span>
                      <span className="trust-divider" aria-hidden="true" />
                      <span className="trust-item trust-subtitle">
                        Chọn gian hàng để lọc nhanh sản phẩm hoặc ghé thăm nhận ưu đãi
                      </span>
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  className={`store-filter-all-btn ${selectedStore === 'ALL' ? 'active' : ''}`}
                  onClick={() => setSelectedStore('ALL')}
                >
                  <FiGrid size={15} />
                  <span>Tất cả gian hàng</span>
                </button>
              </div>

              <div className="official-stores-grid">
                {stores.map((store) => {
                  const isSelected = String(selectedStore) === String(store.id);
                  const storeProductCount = productCountByStore[String(store.id)] || 0;

                  return (
                    <div
                      key={store.id}
                      role="button"
                      tabIndex={0}
                      className={`official-store-card ${isSelected ? 'selected' : ''}`}
                      onClick={() => setSelectedStore(isSelected ? 'ALL' : store.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedStore(isSelected ? 'ALL' : store.id);
                        }
                      }}
                    >
                      <div className="store-card-top">
                        <div className="store-avatar-frame">
                          <img
                            src={store.anhDaiDienShop || DEFAULT_STORE_AVATAR}
                            alt={store.tenKho}
                            loading="lazy"
                            onError={(e) => {
                              e.currentTarget.src = DEFAULT_STORE_AVATAR;
                            }}
                          />
                          <span
                            className="store-avatar-verified"
                            title="Gian hàng chính hãng đã xác thực"
                          >
                            <FiCheck size={10} />
                          </span>
                        </div>

                        <div className="store-card-identity">
                          <div className="store-name-row">
                            <h4 className="store-card-name" title={store.tenKho}>
                              {store.tenKho}
                            </h4>
                            {isSelected ? (
                              <span className="store-active-tag">Đang lọc</span>
                            ) : (
                              <span className="store-mall-tag">Mall</span>
                            )}
                          </div>

                          <p className="store-card-address" title={store.diaChi || 'Cần Thơ'}>
                            <FiMapPin size={13} className="store-inline-icon" />
                            <span>{store.diaChi || 'Cần Thơ'}</span>
                          </p>
                        </div>
                      </div>

                      <div className="store-card-footer">
                        <div className="store-metrics-group">
                          <span className="store-metric-pill metric-rating" title="Đánh giá gian hàng">
                            <FiStar size={12} className="metric-star-icon" />
                            <span>{store.rating || '4.9'}</span>
                          </span>

                          <span className="store-metric-pill metric-verified">
                            <FiShield size={12} />
                            <span>Đã kiểm duyệt</span>
                          </span>

                          {storeProductCount > 0 && (
                            <span className="store-metric-pill metric-count">
                              <FiPackage size={12} />
                              <span>{storeProductCount} SP</span>
                            </span>
                          )}
                        </div>

                        <Link
                          to={`/stores/${store.id}`}
                          className="btn-visit-official-store"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <span>Xem Shop</span>
                          <FiArrowRight size={14} className="visit-arrow-icon" />
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* KHỐI DANH MỤC PHONG CÁCH SHOPEE + ICON CÔNG NGHỆ */}
      <section className="shopee-category-section">
        <div className="container">
          <div className="shopee-category-card">
            <div className="shopee-category-header">
              <h3 className="shopee-category-title">DANH MỤC</h3>
              {selectedCategory !== 'ALL' && (
                <button
                  type="button"
                  className="btn-category-reset"
                  onClick={() => setSelectedCategory('ALL')}
                >
                  Xem tất cả danh mục
                </button>
              )}
            </div>

            <div className="shopee-category-grid">
              {SHOPEE_CATEGORIES.map((cat) => {
                const isActive = selectedCategory === cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    className={`shopee-cat-item ${isActive ? 'active' : ''}`}
                    onClick={() => handleSelectCategory(cat.id)}
                  >
                    <div className="shopee-cat-icon-circle">
                      <CategoryIcon type={cat.icon} />
                    </div>
                    <span className="shopee-cat-label">{cat.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* DANH SÁCH SẢN PHẨM */}
      <section className="catalog-section">
        <div className="container">
          {/* 🎟️ KHUNG VOUCHER HÔM NAY (GIAO DIỆN CUỐNG VÉ & ĐỒNG HỒ CUỘN SỐ KIỂU SHOPEE) */}
          {dailyVouchers.length > 0 && (
            <div className="daily-voucher-box">
              <div className="daily-voucher-header">
                <div className="daily-voucher-title-wrap">
                  <span className="daily-voucher-icon">
                    <FiGift size={20} />
                  </span>
                  <div>
                    <div className="daily-voucher-title-row">
                      <h3>VOUCHER HÔM NAY</h3>
                      <span className="daily-scope-tag">ÁP DỤNG TẤT CẢ SẢN PHẨM</span>
                      <span className="daily-day-pill">
                        {todayDayInfo.label} • {todayDayInfo.theme}
                      </span>
                    </div>
                    <p className="daily-voucher-sub">
                      Hệ thống tự động phát hành 5 mã ưu đãi mỗi ngày (biến động từ Thứ 2 đến Chủ Nhật)
                    </p>
                  </div>
                </div>

                <div className="daily-voucher-header-right">
                  <div
                    className="shopee-countdown-wrap"
                    title="Thời gian còn lại của 5 voucher hôm nay"
                  >
                    <span className="shopee-cd-label">KẾT THÚC SAU</span>
                    <div className="shopee-countdown-digits">
                      <ShopeeCountdownBox pair={countdown.hours} />
                      <ShopeeCountdownBox pair={countdown.minutes} />
                      <ShopeeCountdownBox pair={countdown.seconds} />
                    </div>
                  </div>

                  <Link to="/vouchers" className="btn-all-vouchers">
                    <span>Kho Voucher</span>
                    <FiArrowRight size={14} />
                  </Link>
                </div>
              </div>

              <div className="daily-voucher-grid">
                {dailyVouchers.map((v) => {
                  const isSaved = marketplaceService.isVoucherSaved(savedVouchers, v.maVoucher);
                  const remainQty = Number(v.soLuongConLai || 0);
                  const totalQuota = Number(
                    v.tongSoLuong || v.soLuongBanDau || Math.max(remainQty, DEFAULT_VOUCHER_QUOTA)
                  );
                  const progressPct = Math.min(
                    100,
                    Math.max(8, Math.round((remainQty / totalQuota) * 100))
                  );

                  const expiryText = v.ngayHetHan
                    ? new Date(v.ngayHetHan).toLocaleString('vi-VN', {
                        hour: '2-digit',
                        minute: '2-digit',
                        day: '2-digit',
                        month: '2-digit',
                      })
                    : '23:59 hôm nay';

                  return (
                    <div
                      key={v.id || v.maVoucher}
                      className={`daily-voucher-card ${isSaved ? 'is-claimed' : ''}`}
                    >
                      {/* Phần cuống vé phía trên */}
                      <div className="dv-ticket-stub">
                        <div className="dv-stub-top">
                          <span className="dv-stub-channel">CTUT MALL</span>
                          <span className="dv-stub-scope">Toàn sàn</span>
                        </div>
                        <div className="dv-stub-value">
                          GIẢM <strong>{v.phanTramGiam}%</strong>
                        </div>
                        <div className="dv-stub-cap">
                          Tối đa {Number(v.giamToiDa || 0).toLocaleString('vi-VN')} đ
                        </div>
                      </div>

                      {/* Đường răng cưa đục lỗ 2 bên */}
                      <div className="dv-ticket-divider" aria-hidden="true">
                        <span className="dv-tear-line" />
                      </div>

                      {/* Phần thân thông tin & nút lưu mã */}
                      <div className="dv-ticket-body">
                        <div className="dv-code-badge" title={`Mã ưu đãi: ${v.maVoucher}`}>
                          <FiTag size={12} />
                          <span>{v.maVoucher}</span>
                        </div>

                        <div className="dv-min-order">
                          {Number(v.donHangToiThieu || 0) > 0
                            ? `Đơn tối thiểu ${Number(v.donHangToiThieu).toLocaleString('vi-VN')} đ`
                            : 'Áp dụng mọi đơn hàng'}
                        </div>

                        {/* Thanh tiến trình lượt còn lại */}
                        <div className="dv-progress-block">
                          <div className="dv-progress-meta">
                            <span>Còn {remainQty} lượt</span>
                            <span>{progressPct}%</span>
                          </div>
                          <div className="dv-progress-track">
                            <div
                              className="dv-progress-fill"
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>
                        </div>

                        <div className="dv-bottom-row">
                          <span className="dv-expiry">
                            <FiClock size={11.5} /> {expiryText}
                          </span>
                          <button
                            type="button"
                            className={`dv-claim-btn ${isSaved ? 'claimed' : ''}`}
                            onClick={() => handleClaimDailyVoucher(v)}
                            disabled={isSaved || claimingCode === v.maVoucher}
                          >
                            {isSaved ? (
                              <>
                                <FiCheck size={13} /> Đã Lưu
                              </>
                            ) : claimingCode === v.maVoucher ? (
                              'Đang lưu...'
                            ) : (
                              'Lưu Mã'
                            )}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {queryParam && (
            <div className="search-result-banner">
              <div>
                <span className="search-tag-label">
                  <FiSearch /> Kết quả tìm kiếm cho:
                </span>
                <strong className="search-query-text">"{queryParam}"</strong>
                <span className="search-count-pill">({filteredProducts.length} sản phẩm)</span>
              </div>
              <button className="btn-clear-query" onClick={() => setSearchParams({})}>
                <FiX /> Bỏ tìm kiếm
              </button>
            </div>
          )}

          <div className="shopee-section-bar">
            <div className="shopee-section-tab">
              {activeCategoryObj ? `SẢN PHẨM: ${activeCategoryObj.label.toUpperCase()}` : 'GỢI Ý HÔM NAY'}
            </div>

            <div className="filter-controls-row">
              <div className="sort-select-wrap">
                <label>
                  <FiTrendingUp /> Sắp xếp:
                </label>
                <select value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
                  <option value="DEFAULT">Phổ biến</option>
                  <option value="RATING">Đánh giá cao nhất</option>
                  <option value="SOLD">Bán chạy nhất</option>
                  <option value="PRICE_ASC">Giá: Thấp đến Cao</option>
                  <option value="PRICE_DESC">Giá: Cao đến Thấp</option>
                  <option value="NAME">Tên: A - Z</option>
                </select>
              </div>

              <div className="price-filter-wrap">
                <label>
                  <FiFilter /> Mức giá:
                </label>
                <select value={priceRange} onChange={(e) => setPriceRange(e.target.value)}>
                  {PRICE_RANGE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              {hasActiveFilters && (
                <button
                  type="button"
                  className="btn-reset-filters"
                  onClick={clearAllFilters}
                  title="Đặt lại bộ lọc"
                >
                  <FiX size={14} /> Xóa Lọc
                </button>
              )}
            </div>
          </div>

          <div className="product-summary-bar">
            <span>
              Hiển thị <strong>{filteredProducts.length}</strong> sản phẩm đang mở bán
            </span>
            {activeCategoryObj && (
              <span className="active-filter-badge">
                Danh mục: {activeCategoryObj.label}{' '}
                <FiX onClick={() => setSelectedCategory('ALL')} />
              </span>
            )}
            {priceRange !== 'ALL' && (
              <span className="active-filter-badge">
                Mức giá: {getPriceRangeLabel(priceRange)}{' '}
                <FiX onClick={() => setPriceRange('ALL')} />
              </span>
            )}
            {selectedStore !== 'ALL' && (
              <span className="active-filter-badge">
                <img
                  src={selectedStoreObj?.anhDaiDienShop || DEFAULT_STORE_AVATAR}
                  alt={selectedStoreObj?.tenKho || `Gian hàng #${selectedStore}`}
                  className="badge-store-avatar"
                  onError={(e) => {
                    e.currentTarget.src = DEFAULT_STORE_AVATAR;
                  }}
                />
                Gian hàng: {selectedStoreObj?.tenKho || `#${selectedStore}`}{' '}
                <FiX onClick={() => setSelectedStore('ALL')} />
              </span>
            )}
          </div>

          {loading ? (
            <div className="loading-state">
              <div className="spinner"></div>
              <p>Đang tải danh sách sản phẩm từ các gian hàng...</p>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="empty-state-box">
              <div className="empty-state-icon">
                <FiPackage size={44} />
              </div>
              <h4 className="empty-state-title">Không có dữ liệu sản phẩm</h4>
              <p className="empty-state-desc">
                {activeCategoryObj
                  ? `Hiện tại chưa có sản phẩm nào thuộc danh mục "${activeCategoryObj.label}". Vui lòng chọn danh mục khác hoặc xem toàn bộ sản phẩm.`
                  : 'Không tìm thấy sản phẩm nào phù hợp với điều kiện tìm kiếm và bộ lọc hiện tại.'}
              </p>
              <button className="btn-reset-filters-large" onClick={clearAllFilters}>
                Xem Toàn Bộ Sản Phẩm
              </button>
            </div>
          ) : (
            <div className="shopee-products-grid">
              {filteredProducts.map((p) => {
                const price = Number(p.giaBanHienTai || p.giaBan || 0);
                const originalPrice = Number(p.giaBan || price);
                const hasDiscount = originalPrice > price;
                const discountPercent = hasDiscount
                  ? Math.round(((originalPrice - price) / originalPrice) * 100)
                  : 0;

                const ratingInfo = getProductRatingInfo(
                  p,
                  reviewsByProduct[String(p.sanPhamId)]
                );

                const storeInfo =
                  storeMap[String(p.khoHangId)] || storeMap[String(p.cuaHangId)] || null;
                const storeAvatar =
                  p.anhDaiDienShop || storeInfo?.anhDaiDienShop || DEFAULT_STORE_AVATAR;
                const storeName =
                  p.tenShop || p.tenKho || storeInfo?.tenKho || 'Cần Thơ';
                const brandName = getProductBrand(p);

                return (
                  <div key={`${p.sanPhamId}-${p.khoHangId}`} className="shopee-product-card">
                    <Link to={`/products/${p.sanPhamId}`} className="shopee-card-link">
                      <div className="shopee-img-wrap">
                        <div className="shopee-img-inner">
                          <img
                            src={
                              p.hinhAnh ||
                              'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=500'
                            }
                            alt={p.tenSanPham}
                          />
                          <span className="shopee-hover-view-bar">Xem chi tiết →</span>
                        </div>

                        <span className="shopee-badge-like">Yêu thích</span>

                        {hasDiscount && discountPercent > 0 && (
                          <span className="shopee-badge-discount">-{discountPercent}%</span>
                        )}
                      </div>

                      <div className="shopee-card-body">
                        <h4 className="shopee-product-name" title={p.tenSanPham}>
                          {p.tenSanPham}
                        </h4>

                        <div className="shopee-tags-row">
                          <span
                            className="shopee-tag-outline shopee-tag-brand"
                            title={`Hãng sản xuất: ${brandName}`}
                          >
                            {brandName}
                          </span>
                          {hasDiscount && <span className="shopee-tag-deal">Rẻ Vô Địch</span>}
                        </div>

                        <div className="shopee-price-row">
                          <div className="shopee-price-current">
                            <span className="shopee-currency">₫</span>
                            <span className="shopee-sale-price">
                              {price.toLocaleString('vi-VN')}
                            </span>
                          </div>
                          {hasDiscount && (
                            <span className="shopee-orig-price">
                              ₫{originalPrice.toLocaleString('vi-VN')}
                            </span>
                          )}
                        </div>

                        <div className="shopee-meta-row">
                          {ratingInfo.hasRating ? (
                            <span
                              className="shopee-rating"
                              title={`Trung bình ${ratingInfo.averageText}/5 sao từ ${ratingInfo.count} đánh giá`}
                            >
                              <FiStar size={12} className="shopee-star-icon" />{' '}
                              {ratingInfo.averageText}
                              {ratingInfo.count > 0 && (
                                <span className="shopee-rating-count"> ({ratingInfo.count})</span>
                              )}
                            </span>
                          ) : (
                            <span className="shopee-no-rating">Chưa có sao</span>
                          )}
                          <span className="shopee-sold">
                            Đã bán {formatSoldCount(p.soLuongDaBan)}
                          </span>
                        </div>

                        <div className="shopee-shop-row">
                          <img
                            src={storeAvatar}
                            alt={storeName}
                            className="shopee-shop-avatar"
                            loading="lazy"
                            onError={(e) => {
                              e.currentTarget.src = DEFAULT_STORE_AVATAR;
                            }}
                          />
                          <span className="shopee-shop-name" title={storeName}>
                            {storeName}
                          </span>
                        </div>
                      </div>
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};

export default MarketplaceHome;