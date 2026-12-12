/**
 * ==============================================================================
 * Module: src/services/reviewService.js
 * Mô tả: Quản lý đọc, gửi và thống kê đánh giá sản phẩm/gian hàng từ Backend thật
 *        thông qua marketplaceService (không dùng dữ liệu mẫu hay localStorage để lưu đánh giá).
 * ==============================================================================
 */

import { marketplaceService } from './marketplaceService';

// ==================== THAM SỐ CÓ THỂ TÙY CHỈNH ====================
const REVIEW_CONFIG = {
  // Số sao hợp lệ tối thiểu và tối đa
  minRating: 1,
  maxRating: 5,

  // Khóa lưu thông tin người dùng đang đăng nhập trong localStorage (khớp với marketplaceService.js)
  customerStorageKey: 'customer_user',

  // Tên sự kiện trình duyệt phát ra sau khi gửi đánh giá mới thành công
  updatedEventName: 'reviews-updated',

  // Nếu Backend từ chối các trường không có trong Entity (ví dụ hình ảnh), đổi thành false
  includeImagesInPayload: true,
};
// ==================================================================

/**
 * Đọc thông tin khách hàng đang đăng nhập (chỉ dùng để lấy nguoiDungId khi gọi API)
 */
const getCurrentCustomer = () => {
  try {
    const raw = localStorage.getItem(REVIEW_CONFIG.customerStorageKey);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

/**
 * Đọc thông báo lỗi thân thiện từ phản hồi API (tương tự readApiError trong marketplaceService)
 */
const readApiError = (err, fallback) => {
  const data = err?.response?.data;
  if (typeof data === 'string' && data.trim()) return data;
  return data?.message || err?.message || fallback;
};

/**
 * Giới hạn số sao trong khoảng 1 - 5
 */
const clampRating = (value) => {
  const num = Number(value);
  if (Number.isNaN(num)) return REVIEW_CONFIG.maxRating;
  return Math.min(REVIEW_CONFIG.maxRating, Math.max(REVIEW_CONFIG.minRating, num));
};

/**
 * Chuẩn hóa 1 bản ghi đánh giá từ Backend về cấu trúc thống nhất.
 * Giữ lại cả tên trường tiếng Việt (gốc Backend) và tiếng Anh để mọi component đều đọc được.
 */
const normalizeReview = (raw = {}) => {
  const rating = clampRating(raw.soSao ?? raw.rating ?? 5);
  const comment = String(raw.noiDung ?? raw.comment ?? '').trim();
  const createdAt = raw.ngayTao ?? raw.createdAt ?? '';
  const maHangHoa = raw.maHangHoa ?? raw.sku ?? '';
  const cuaHangId = raw.cuaHangId ?? raw.storeId ?? null;
  const donHangId = raw.donHangId ?? raw.orderId ?? null;
  const nguoiDungId = raw.nguoiDungId ?? raw.khachHangId ?? raw.userId ?? raw.authorId ?? null;
  const daMuaHang = Boolean(raw.daMuaHang ?? raw.verifiedPurchase ?? true);

  const authorName =
    raw.tenNguoiDung ||
    raw.tenKhachHang ||
    raw.hoTen ||
    raw.authorName ||
    (nguoiDungId ? `Khách hàng #${nguoiDungId}` : 'Khách hàng');

  // Chuyển đổi danh sách ảnh về dạng mảng chuẩn nếu Backend trả về mảng hoặc chuỗi
  let images = [];
  const rawImages = raw.hinhAnhDanhGia ?? raw.hinhAnh ?? raw.images;
  if (Array.isArray(rawImages)) {
    images = rawImages.filter(Boolean);
  } else if (typeof rawImages === 'string' && rawImages.trim()) {
    try {
      const parsed = JSON.parse(rawImages);
      images = Array.isArray(parsed) ? parsed.filter(Boolean) : [rawImages];
    } catch {
      images = rawImages.split(',').map((s) => s.trim()).filter(Boolean);
    }
  }

  const shopReply = String(raw.phanHoiShop ?? raw.shopReply ?? '').trim();
  const shopReplyAt = raw.ngayPhanHoi ?? raw.shopReplyAt ?? '';
  const isAutoReply = Boolean(raw.phanHoiTuDong ?? raw.isAutoReply ?? false);

  return {
    // Trường chuẩn hóa (tiếng Anh)
    id: raw.id ?? null,
    orderId: donHangId,
    storeId: cuaHangId,
    productId: raw.sanPhamId ?? raw.productId ?? null,
    sku: maHangHoa,
    authorId: nguoiDungId,
    authorName,
    rating,
    comment,
    tags: Array.isArray(raw.tags) ? raw.tags : [],
    images,
    verifiedPurchase: daMuaHang,
    createdAt,
    shopReply,
    shopReplyAt,
    isAutoReply,

    // Trường gốc tiếng Việt (tương thích ngược với ProductDetail.jsx)
    maHangHoa,
    cuaHangId,
    donHangId,
    nguoiDungId,
    soSao: rating,
    noiDung: comment,
    ngayTao: createdAt,
    daMuaHang,
    phanHoiShop: shopReply,
    ngayPhanHoi: shopReplyAt,
    phanHoiTuDong: isAutoReply,
  };
};

/**
 * Sắp xếp danh sách đánh giá theo thứ tự mới nhất lên đầu
 */
const sortNewestFirst = (list = []) =>
  [...list].sort((a, b) => {
    const timeA = new Date(a.createdAt || 0).getTime() || 0;
    const timeB = new Date(b.createdAt || 0).getTime() || 0;
    return timeB - timeA;
  });

/**
 * Loại bỏ các bản ghi trùng lặp (khi gộp đánh giá từ nhiều mã sản phẩm)
 */
const deduplicateReviews = (list = []) => {
  const seen = new Set();
  return list.filter((item) => {
    const key =
      item.id != null
        ? `id-${item.id}`
        : `${item.maHangHoa}-${item.nguoiDungId}-${item.createdAt}-${item.comment}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

/**
 * Tạo gói dữ liệu (payload) gửi lên POST /interactions/danh-gia.
 * Bạn có thể chỉnh tên trường ở đây nếu Backend DTO đặt tên khác.
 */
const buildReviewPayload = ({ orderId, cuaHangId, customer, item }) => {
  const maHangHoa = String(item.maHangHoa || item.sku || item.productId || '').trim();
  if (!maHangHoa) {
    throw new Error('Thiếu mã hàng hóa (maHangHoa/sku) để gửi đánh giá.');
  }

  const payload = {
    maHangHoa,
    nguoiDungId: customer?.id ?? null,
    soSao: clampRating(item.rating ?? item.soSao ?? 5),
    noiDung: String(item.comment ?? item.noiDung ?? '').trim(),
    daMuaHang: true,
  };

  // Chỉ đính kèm các trường ID khi có giá trị hợp lệ
  const resolvedStoreId = item.cuaHangId ?? cuaHangId ?? null;
  if (resolvedStoreId != null && resolvedStoreId !== '') {
    payload.cuaHangId = Number(resolvedStoreId) || resolvedStoreId;
  }

  if (orderId != null && orderId !== '') {
    payload.donHangId = Number(orderId) || orderId;
  }

  if (REVIEW_CONFIG.includeImagesInPayload && Array.isArray(item.images) && item.images.length > 0) {
    payload.hinhAnhDanhGia = item.images;
  }

  return payload;
};

/**
 * Trích xuất danh sách mã hàng hóa (maHangHoa/sku) từ 1 đối tượng đơn hàng
 */
const extractOrderSkus = (order = {}) => {
  const items = order.chiTietDonHangs || order.chiTietDonHang || order.items || [];
  if (!Array.isArray(items)) return [];
  return [
    ...new Set(
      items
        .map((i) => String(i.maHangHoa || i.sku || i.sanPham?.sku || '').trim())
        .filter(Boolean)
    ),
  ];
};

export const reviewService = {
  /**
   * 1. Lấy danh sách đánh giá thật của 1 sản phẩm theo maHangHoa (hoặc sku)
   * Gọi: GET /interactions/danh-gia/{maHangHoa}
   */
  async getReviewsByProduct(productId, sku = '') {
    const maHangHoa = String(sku || productId || '').trim();
    if (!maHangHoa) return [];

    const rawList = await marketplaceService.getReviews(maHangHoa);
    return sortNewestFirst(rawList.map(normalizeReview));
  },

  /**
   * 2. Lấy toàn bộ đánh giá thật của 1 gian hàng theo cuaHangId
   * Gọi: GET /interactions/danh-gia/shop/{cuaHangId}
   */
  async getReviewsByStore(cuaHangId) {
    if (!cuaHangId) return [];

    const rawList = await marketplaceService.getStoreReviews(cuaHangId);
    return sortNewestFirst(rawList.map(normalizeReview));
  },

  /**
   * 3. Tính toán thống kê điểm sao từ mảng reviews đã tải (chạy đồng bộ, không gọi lại API)
   */
  calculateRatingStats(reviews = []) {
    const distribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };

    if (!Array.isArray(reviews) || reviews.length === 0) {
      return {
        averageRating: 0,
        totalReviews: 0,
        distribution,
      };
    }

    let sum = 0;
    reviews.forEach((rev) => {
      const star = Math.round(clampRating(rev.rating ?? rev.soSao));
      distribution[star] += 1;
      sum += star;
    });

    return {
      averageRating: Number((sum / reviews.length).toFixed(1)),
      totalReviews: reviews.length,
      distribution,
    };
  },

  /**
   * 4. Lấy thống kê sao thật của 1 sản phẩm
   */
  async getProductRatingStats(productId, sku = '') {
    const reviews = await this.getReviewsByProduct(productId, sku);
    return this.calculateRatingStats(reviews);
  },

  /**
   * 5. Lấy thống kê sao thật của 1 gian hàng
   */
  async getStoreRatingStats(cuaHangId) {
    const reviews = await this.getReviewsByStore(cuaHangId);
    return this.calculateRatingStats(reviews);
  },

  /**
   * 6. Lấy các đánh giá thật liên quan đến 1 đơn hàng
   * Tham số orderContext (tùy chọn, nên truyền để giảm số lần gọi API):
   *   { cuaHangId, skus: ['SP001', ...], userId }
   */
  async getReviewsByOrder(orderId, orderContext = {}) {
    if (!orderId) return [];

    const currentCustomer = getCurrentCustomer();
    let userId = orderContext.userId ?? currentCustomer?.id ?? null;
    let cuaHangId = orderContext.cuaHangId ?? null;
    let skus = Array.isArray(orderContext.skus) ? orderContext.skus.filter(Boolean) : [];

    // Nếu nơi gọi chỉ truyền mỗi orderId, tự tìm thông tin đơn hàng từ lịch sử đơn của khách
    if (!cuaHangId && skus.length === 0 && userId) {
      try {
        const orders = await marketplaceService.getUserOrders(userId);
        const targetOrder = orders.find((o) => String(o.id) === String(orderId));
        if (targetOrder) {
          cuaHangId = targetOrder.cuaHangId ?? targetOrder.storeId ?? null;
          skus = extractOrderSkus(targetOrder);
        }
      } catch (err) {
        console.warn('Không tra cứu được chi tiết đơn hàng để lọc đánh giá:', err?.message);
      }
    }

    // Lấy danh sách đánh giá thật từ Backend (ưu tiên theo shop để chỉ gọi 1 request)
    let candidates = [];
    if (cuaHangId) {
      candidates = await this.getReviewsByStore(cuaHangId);
    } else if (skus.length > 0) {
      const lists = await Promise.all(skus.map((sku) => this.getReviewsByProduct(null, sku)));
      candidates = deduplicateReviews(lists.flat());
    }

    if (candidates.length === 0) return [];

    // Ưu tiên 1: Lọc chính xác theo donHangId (nếu Backend có trả về trường donHangId)
    const matchedByOrderId = candidates.filter(
      (rev) => rev.donHangId != null && String(rev.donHangId) === String(orderId)
    );
    if (matchedByOrderId.length > 0) {
      return sortNewestFirst(matchedByOrderId);
    }

    // Ưu tiên 2 (dự phòng): Nếu Backend chưa lưu donHangId, lọc theo khách hàng + mã hàng hóa trong đơn
    if (userId && skus.length > 0) {
      const skuSet = new Set(skus.map((s) => s.toUpperCase()));
      const matchedByUserAndSku = candidates.filter(
        (rev) =>
          String(rev.nguoiDungId) === String(userId) &&
          skuSet.has(String(rev.maHangHoa || '').toUpperCase())
      );
      return sortNewestFirst(matchedByUserAndSku);
    }

    return [];
  },

  /**
   * 7. Kiểm tra xem đơn hàng đã có đánh giá thật trên Backend hay chưa
   */
  async hasReviewedOrder(orderId, orderContext = {}) {
    const reviews = await this.getReviewsByOrder(orderId, orderContext);
    return reviews.length > 0;
  },

  /**
   * 8. Gửi đánh giá thật cho từng sản phẩm trong 1 đơn hàng lên Backend
   * Gọi: POST /interactions/danh-gia (qua marketplaceService.createReview)
   */
  async submitOrderReviews({ orderId, cuaHangId, customer, items = [] }) {
    if (!Array.isArray(items) || items.length === 0) {
      throw new Error('Không có sản phẩm nào để gửi đánh giá.');
    }

    const activeCustomer = customer || getCurrentCustomer();
    if (!activeCustomer?.id) {
      throw new Error('Vui lòng đăng nhập trước khi gửi đánh giá!');
    }

    try {
      const createdList = await Promise.all(
        items.map(async (item) => {
          const payload = buildReviewPayload({
            orderId,
            cuaHangId,
            customer: activeCustomer,
            item,
          });
          const res = await marketplaceService.createReview(payload);
          return normalizeReview(res?.data || res || payload);
        })
      );

      // Thông báo cho các component khác biết vừa có đánh giá mới
      window.dispatchEvent(
        new CustomEvent(REVIEW_CONFIG.updatedEventName, {
          detail: { orderId, reviews: createdList },
        })
      );

      return createdList;
    } catch (err) {
      throw new Error(readApiError(err, 'Gửi đánh giá thất bại! Vui lòng thử lại.'), {
        cause: err,
      });
    }
  },
};