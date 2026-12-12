/**
 * ==============================================================================
 * Module: OrderReview.jsx
 * Mô tả: Trang Đánh Giá Sản Phẩm riêng sau khi đơn hàng giao thành công.
 *        Đã sửa lỗi thiếu await với reviewService (DataCloneError / TypeError)
 *        và đảm bảo xử lý mảng dữ liệu an toàn.
 * Route: /orders/:orderId/review
 * ==============================================================================
 */
import { useState, useEffect } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { marketplaceService } from '../services/marketplaceService';
import { authService } from '../services/authService';
import { reviewService } from '../services/reviewService';
import {
  FiArrowLeft,
  FiStar,
  FiCamera,
  FiTrash2,
  FiCheckCircle,
  FiHome,
  FiBox,
  FiSend,
  FiExternalLink,
  FiAlertCircle,
} from 'react-icons/fi';
import './OrderReview.css';

// ==============================================================================
// CÁC THAM SỐ CÓ THỂ ĐIỀU CHỈNH
// ==============================================================================

// Nhãn hiển thị tương ứng 1 -> 5 sao
const RATING_LABELS = {
  1: 'Rất tệ',
  2: 'Chưa hài lòng',
  3: 'Bình thường',
  4: 'Hài lòng',
  5: 'Tuyệt vời',
};

// Danh sách thẻ nhận xét nhanh
const QUICK_TAGS = [
  'Đúng mô tả',
  'Đóng gói cẩn thận',
  'Giao hàng nhanh',
  'Chất lượng tốt',
  'Giá hợp lý',
  'Shop hỗ trợ nhiệt tình',
];

// Số lượng ảnh đính kèm tối đa cho mỗi sản phẩm
const MAX_IMAGES_PER_PRODUCT = 3;

// Kích thước chiều rộng tối đa (px) và chất lượng nén ảnh (0.1 -> 1.0)
const MAX_IMAGE_WIDTH = 600;
const IMAGE_QUALITY = 0.78;

// Độ dài nhận xét tối đa
const MAX_COMMENT_LENGTH = 500;

// ==============================================================================
// CÁC HÀM PHỤ TRỢ
// ==============================================================================

/**
 * Đảm bảo kết quả nhận về LUÔN LÀ MỘT MẢNG (Array)
 * Giúp gọi .find(), .map() an toàn kể cả khi API bọc dữ liệu trong .data hoặc .content
 */
const ensureArray = (res) => {
  if (Array.isArray(res)) return res;
  if (Array.isArray(res?.data)) return res.data;
  if (Array.isArray(res?.content)) return res.content;
  if (Array.isArray(res?.data?.content)) return res.data.content;
  if (Array.isArray(res?.items)) return res.items;
  return [];
};

// Chuẩn hóa chuỗi để so sánh ID / SKU không bị lệch hoa thường hoặc khoảng trắng
const norm = (val) => (val === undefined || val === null ? '' : String(val).trim().toUpperCase());

// Nén ảnh tải lên về kích thước gọn nhẹ để lưu trữ và hiển thị nhanh
const compressImageToDataUrl = (file, maxWidth = MAX_IMAGE_WIDTH) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', IMAGE_QUALITY));
      };
      img.onerror = reject;
      img.src = event.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

// Component hiển thị ảnh sản phẩm có cơ chế dự phòng khi ảnh lỗi/trống
const ReviewProductThumb = ({ src, alt }) => {
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [src]);

  if (!src || hasError) {
    return (
      <div className="review-thumb-placeholder">
        <FiBox size={22} />
      </div>
    );
  }

  return <img src={src} alt={alt} onError={() => setHasError(true)} />;
};

// ==============================================================================
// COMPONENT CHÍNH: OrderReview
// ==============================================================================
const OrderReview = () => {
  const { orderId } = useParams();
  const location = useLocation();
  const navigate = useNavigate();

  const [order, setOrder] = useState(location.state?.order || null);
  const [loading, setLoading] = useState(true);
  const [forms, setForms] = useState([]);
  const [hoverRatings, setHoverRatings] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [submittedReviews, setSubmittedReviews] = useState(null);

  /**
   * Khởi tạo danh sách form đánh giá cho từng sản phẩm trong đơn hàng.
   * ĐÃ SỬA: Chuyển thành async để chờ reviewService.getReviewsByOrder(...) trả về mảng thật.
   */
  const initReviewForms = async (targetOrder) => {
    const items =
      targetOrder?.resolvedItems ||
      targetOrder?.chiTietDonHangs ||
      targetOrder?.danhSachHang ||
      [];

    let existingReviews = [];
    try {
      if (typeof reviewService?.getReviewsByOrder === 'function') {
        const rawReviews = await reviewService.getReviewsByOrder(
          targetOrder.id,
          targetOrder.maDonHang
        );
        existingReviews = ensureArray(rawReviews);
      }
    } catch (err) {
      console.warn('[OrderReview] Không thể tải đánh giá cũ:', err);
      existingReviews = [];
    }

    const initialForms = items.map((item, idx) => {
      const resolvedProductId = item.sanPhamId || item.productId || item.hangHoaId || '';
      const resolvedSku = item.maHangHoa || item.sku || '';

      // Đối chiếu đánh giá cũ theo cả định dạng tên trường tiếng Anh và tiếng Việt
      const existed = existingReviews.find((r) => {
        const revProdId = r?.productId ?? r?.sanPhamId ?? r?.hangHoaId;
        const revSku = r?.sku ?? r?.maHangHoa;
        return (
          (resolvedProductId && revProdId && norm(revProdId) === norm(resolvedProductId)) ||
          (resolvedSku && revSku && norm(revSku) === norm(resolvedSku))
        );
      });

      const existedImages = existed?.images || existed?.danhSachAnh || existed?.hinhAnh;

      return {
        key: `${resolvedProductId || resolvedSku || idx}-${idx}`,
        productId: resolvedProductId,
        sku: resolvedSku,
        productName: item.tenHangHoaSnapshot || item.tenSanPham || 'Sản phẩm CTUT Gear',
        productImage: item.resolvedImage || item.hinhAnhSnapshot || item.hinhAnh || '',
        quantity: item.soLuong || 1,
        price: Number(item.giaMuaSnapshot ?? item.giaBan ?? 0),
        rating: Number(existed?.rating ?? existed?.soSao ?? 5),
        comment: existed?.comment ?? existed?.noiDung ?? '',
        tags: Array.isArray(existed?.tags) ? existed.tags : [],
        images: Array.isArray(existedImages) ? existedImages : [],
      };
    });

    return initialForms;
  };

  // Tự tải lại đơn hàng nếu người dùng F5 hoặc điều hướng trực tiếp bằng URL
  useEffect(() => {
    let isActive = true;
    setSubmittedReviews(null);
    setErrorMsg('');

    const loadOrderIfNeeded = async () => {
      setLoading(true);
      try {
        const stateOrder = location.state?.order;
        const candidateOrder = stateOrder || order;
        const matchesCurrentId =
          candidateOrder &&
          (String(candidateOrder.id) === String(orderId) ||
            String(candidateOrder.maDonHang) === String(orderId));

        if (matchesCurrentId) {
          const initialForms = await initReviewForms(candidateOrder);
          if (!isActive) return;
          setOrder(candidateOrder);
          setForms(initialForms);
          return;
        }

        const currentCustomer = authService.getCurrentCustomer();
        const rawOrders = await marketplaceService.getUserOrders(currentCustomer?.id);
        const allOrders = ensureArray(rawOrders);

        const found = allOrders.find(
          (o) => String(o.id) === String(orderId) || String(o.maDonHang) === String(orderId)
        );

        if (found) {
          const initialForms = await initReviewForms(found);
          if (!isActive) return;
          setOrder(found);
          setForms(initialForms);
        } else {
          if (!isActive) return;
          setOrder(null);
          setForms([]);
          setErrorMsg('Không tìm thấy thông tin đơn hàng cần đánh giá.');
        }
      } catch (err) {
        console.error('Lỗi tải đơn hàng để đánh giá:', err);
        if (isActive) {
          setErrorMsg('Không thể tải thông tin đơn hàng. Vui lòng quay lại trang Đơn Mua.');
        }
      } finally {
        if (isActive) {
          setLoading(false);
        }
      }
    };

    loadOrderIfNeeded();

    // Hủy cập nhật state nếu người dùng rời trang trước khi API trả về
    return () => {
      isActive = false;
    };
  }, [orderId, location.state]);

  const updateFormField = (idx, field, value) => {
    setForms((prev) => prev.map((item, i) => (i === idx ? { ...item, [field]: value } : item)));
  };

  const toggleQuickTag = (idx, tag) => {
    setForms((prev) =>
      prev.map((item, i) => {
        if (i !== idx) return item;
        const exists = item.tags.includes(tag);
        const nextTags = exists ? item.tags.filter((t) => t !== tag) : [...item.tags, tag];
        return { ...item, tags: nextTags };
      })
    );
  };

  const handleImageUpload = async (idx, event) => {
    const files = Array.from(event.target.files || []);
    if (files.length === 0) return;

    const currentImages = forms[idx]?.images || [];
    const remainingSlots = MAX_IMAGES_PER_PRODUCT - currentImages.length;
    if (remainingSlots <= 0) {
      event.target.value = '';
      return;
    }

    const validImageFiles = files.filter((file) => file.type?.startsWith('image/'));
    if (validImageFiles.length === 0) {
      setErrorMsg('Vui lòng chỉ chọn tệp hình ảnh (JPG, PNG, WEBP...).');
      event.target.value = '';
      return;
    }

    const filesToProcess = validImageFiles.slice(0, remainingSlots);

    try {
      setErrorMsg('');
      const compressedList = await Promise.all(
        filesToProcess.map((file) => compressImageToDataUrl(file))
      );
      updateFormField(idx, 'images', [...currentImages, ...compressedList]);
    } catch (err) {
      setErrorMsg('Không thể xử lý hình ảnh vừa chọn. Vui lòng thử ảnh khác.');
    }
    event.target.value = '';
  };

  const handleRemoveImage = (formIdx, imgIdx) => {
    const nextImgs = forms[formIdx].images.filter((_, i) => i !== imgIdx);
    updateFormField(formIdx, 'images', nextImgs);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!order) {
      setErrorMsg('Không tìm thấy thông tin đơn hàng để gửi đánh giá.');
      return;
    }

    const missingComment = forms.find((f) => !f.comment.trim() && f.tags.length === 0);
    if (missingComment) {
      setErrorMsg(
        `Vui lòng viết vài lời nhận xét hoặc chọn thẻ cảm nhận cho "${missingComment.productName}".`
      );
      return;
    }

    setSubmitting(true);
    try {
      const customer = authService.getCurrentCustomer();
      const preparedItems = forms.map((f) => ({
        ...f,
        comment: f.comment.trim() || `${f.tags.join(', ')}.`,
      }));

      // ĐÃ SỬA: Thêm await để chờ lưu đánh giá hoàn tất và bắt lỗi chính xác nếu thất bại
      const savedRaw = await reviewService.submitOrderReviews({
        orderId: order.id || order.maDonHang,
        cuaHangId: order.cuaHangId ?? order.storeId ?? null,
        maDonHang: order.maDonHang,
        customer,
        items: preparedItems,
      });

      const savedList = ensureArray(savedRaw);
      setSubmittedReviews(savedList.length > 0 ? savedList : preparedItems);
    } catch (err) {
      setErrorMsg(err?.message || 'Có lỗi xảy ra khi gửi đánh giá. Vui lòng thử lại.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="order-review-page">
        <div className="container">
          <div className="review-state-card">
            <div className="spinner"></div>
            <p>Đang tải thông tin sản phẩm cần đánh giá...</p>
          </div>
        </div>
      </div>
    );
  }

  // Màn hình hoàn tất sau khi gửi đánh giá thành công
  if (submittedReviews) {
    const firstReviewed = submittedReviews[0];
    const targetProductId = firstReviewed?.productId || firstReviewed?.sanPhamId;
    const targetProductUrl = targetProductId
      ? `/products/${targetProductId}?tab=reviews`
      : '/my-orders';

    return (
      <div className="order-review-page">
        <div className="container">
          <div className="review-success-card">
            <div className="success-icon-ring">
              <FiCheckCircle size={40} />
            </div>
            <h2>Cảm Ơn Bạn Đã Đánh Giá!</h2>
            <p>
              Đánh giá cho đơn hàng <strong>#{order?.maDonHang}</strong> đã được đăng thành công và
              hiển thị công khai tại trang chi tiết sản phẩm.
            </p>

            {(firstReviewed?.shopReply || firstReviewed?.phanHoiShop) && (
              <div
                style={{
                  margin: '16px auto 20px',
                  maxWidth: '520px',
                  textAlign: 'left',
                  padding: '14px 16px',
                  borderRadius: '10px',
                  background: '#fff7ed',
                  border: '1px solid #fed7aa',
                  borderLeft: '4px solid #ea580c',
                }}
              >
                <div style={{ fontSize: '12.5px', fontWeight: 700, color: '#c2410c', marginBottom: '5px' }}>
                  Lời cảm ơn từ {order?.tenShop || 'Gian hàng'}:
                </div>
                <div style={{ fontSize: '13.5px', color: '#334155', lineHeight: 1.55 }}>
                  {firstReviewed.shopReply || firstReviewed.phanHoiShop}
                </div>
              </div>
            )}

            <div className="success-actions">
              {targetProductId && (
                <Link to={targetProductUrl} className="btn-primary-review">
                  <span>Xem Đánh Giá Trên Trang Sản Phẩm</span>
                  <FiExternalLink size={15} />
                </Link>
              )}
              <Link to="/my-orders" className="btn-secondary-review">
                <FiArrowLeft size={15} />
                <span>Quay Lại Đơn Mua</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="order-review-page">
      <div className="container">
        <div className="review-top-nav">
          <button type="button" className="btn-back-link" onClick={() => navigate('/my-orders')}>
            <FiArrowLeft size={16} />
            <span>Quay lại Đơn Mua Của Tôi</span>
          </button>
        </div>

        <div className="review-page-header">
          <div>
            <h1>Đánh Giá Sản Phẩm</h1>
            <p>Chia sẻ trải nghiệm thực tế của bạn để giúp cộng đồng mua sắm tại CTUT Gear</p>
          </div>
          {order && (
            <div className="review-order-meta">
              <span className="meta-shop-pill">
                <FiHome size={14} /> {order.tenShop || `Gian Hàng #${order.cuaHangId}`}
              </span>
              <span className="meta-code-pill">Mã đơn: {order.maDonHang}</span>
            </div>
          )}
        </div>

        {errorMsg && (
          <div className="review-error-banner">
            <FiAlertCircle size={18} />
            <span>{errorMsg}</span>
          </div>
        )}

        {forms.length > 0 && (
          <form onSubmit={handleSubmit} className="review-forms-stack">
            {forms.map((item, idx) => {
              const activeStar = hoverRatings[idx] || item.rating;

              return (
                <section key={item.key} className="review-product-card">
                  {/* Thông tin sản phẩm */}
                  <div className="review-prod-header">
                    <div className="review-prod-thumb">
                      <ReviewProductThumb src={item.productImage} alt={item.productName} />
                    </div>
                    <div className="review-prod-info">
                      <h3>{item.productName}</h3>
                      <div className="review-prod-sub">
                        <span>SKU: {item.sku || 'N/A'}</span>
                        <span>·</span>
                        <span>Số lượng: x{item.quantity}</span>
                        <span>·</span>
                        <strong>{item.price.toLocaleString('vi-VN')} đ</strong>
                      </div>
                    </div>
                  </div>

                  {/* Chọn mức sao */}
                  <div className="rating-selector-block">
                    <span className="field-label">Chất lượng sản phẩm</span>
                    <div className="stars-interactive-row">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          className={`star-pick-btn ${star <= activeStar ? 'active' : ''}`}
                          onMouseEnter={() =>
                            setHoverRatings((prev) => ({ ...prev, [idx]: star }))
                          }
                          onMouseLeave={() =>
                            setHoverRatings((prev) => ({ ...prev, [idx]: 0 }))
                          }
                          onClick={() => updateFormField(idx, 'rating', star)}
                          aria-label={`Đánh giá ${star} sao`}
                        >
                          <FiStar size={28} />
                        </button>
                      ))}
                      <span className={`rating-label-badge score-${activeStar}`}>
                        {RATING_LABELS[activeStar]}
                      </span>
                    </div>
                  </div>

                  {/* Chọn nhanh nhận xét */}
                  <div className="quick-tags-block">
                    <span className="field-label">Điểm bạn hài lòng (tùy chọn)</span>
                    <div className="quick-tags-grid">
                      {QUICK_TAGS.map((tag) => {
                        const selected = item.tags.includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            className={`quick-tag-chip ${selected ? 'selected' : ''}`}
                            onClick={() => toggleQuickTag(idx, tag)}
                          >
                            {tag}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Nhập nội dung nhận xét */}
                  <div className="comment-input-block">
                    <div className="comment-label-row">
                      <label htmlFor={`comment-${idx}`} className="field-label">
                        Nhận xét chi tiết
                      </label>
                      <span className="char-counter">
                        {item.comment.length}/{MAX_COMMENT_LENGTH}
                      </span>
                    </div>
                    <textarea
                      id={`comment-${idx}`}
                      rows={4}
                      maxLength={MAX_COMMENT_LENGTH}
                      placeholder="Chia sẻ về chất lượng hoàn thiện, hiệu năng thực tế, thời gian giao hàng..."
                      value={item.comment}
                      onChange={(e) => updateFormField(idx, 'comment', e.target.value)}
                    />
                  </div>

                  {/* Đính kèm hình ảnh thực tế */}
                  <div className="photo-upload-block">
                    <span className="field-label">
                      Thêm hình ảnh thực tế ({item.images.length}/{MAX_IMAGES_PER_PRODUCT})
                    </span>
                    <div className="photo-upload-row">
                      {item.images.map((imgSrc, imgIdx) => (
                        <div key={imgIdx} className="uploaded-photo-item">
                          <img src={imgSrc} alt={`Ảnh đánh giá ${imgIdx + 1}`} />
                          <button
                            type="button"
                            className="btn-remove-photo"
                            onClick={() => handleRemoveImage(idx, imgIdx)}
                            title="Xóa ảnh"
                          >
                            <FiTrash2 size={13} />
                          </button>
                        </div>
                      ))}

                      {item.images.length < MAX_IMAGES_PER_PRODUCT && (
                        <label className="upload-photo-trigger">
                          <FiCamera size={20} />
                          <span>Thêm ảnh</span>
                          <input
                            type="file"
                            accept="image/*"
                            multiple
                            hidden
                            onChange={(e) => handleImageUpload(idx, e)}
                          />
                        </label>
                      )}
                    </div>
                  </div>
                </section>
              );
            })}

            <div className="review-submit-bar">
              <button
                type="button"
                className="btn-secondary-review"
                onClick={() => navigate('/my-orders')}
              >
                Để Sau
              </button>
              <button type="submit" className="btn-primary-review" disabled={submitting}>
                <FiSend size={15} />
                <span>{submitting ? 'Đang Gửi Đánh Giá...' : 'Gửi Đánh Giá'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};

export default OrderReview;