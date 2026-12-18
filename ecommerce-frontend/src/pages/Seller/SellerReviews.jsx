// src/pages/Seller/SellerReviews.jsx
import { useState, useEffect, useMemo } from 'react';
import { useOutletContext } from 'react-router-dom';
import { marketplaceService } from '../../services/marketplaceService';
import { reviewService } from '../../services/reviewService';
import {
  FiStar,
  FiMessageSquare,
  FiCheckCircle,
  FiSearch,
  FiSend,
  FiSliders,
  FiRefreshCw,
  FiEdit3,
  FiZap,
  FiUser,
  FiPackage,
  FiSave,
  FiX,
} from 'react-icons/fi';
import './SellerReviews.css';

const DEFAULT_POSITIVE_TEMPLATE =
  'Cảm ơn bạn đã tin tưởng mua sắm và dành đánh giá {soSao} sao cho {tenShop}! Sự hài lòng của bạn là động lực để shop không ngừng nâng cao chất lượng sản phẩm và dịch vụ. Hẹn gặp lại bạn ở những đơn hàng tiếp theo nhé!';

const DEFAULT_FEEDBACK_TEMPLATE =
  'Cảm ơn bạn đã gửi đánh giá {soSao} sao và đóng góp ý kiến quý giá cho {tenShop}. Shop rất tiếc nếu trải nghiệm lần này chưa trọn vẹn — bạn hãy nhắn tin trực tiếp với shop để được hỗ trợ kiểm tra, đổi trả hoặc bảo hành nhanh nhất nhé!';

const FALLBACK_IMG = 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=200';

const formatDateTime = (raw) => {
  if (!raw) return '--';
  const d = new Date(raw);
  if (Number.isNaN(d.getTime())) return String(raw).replace('T', ' ').slice(0, 16);
  return d.toLocaleString('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const SellerReviews = () => {
  const { storeId, currentStore } = useOutletContext();

  const [reviews, setReviews] = useState([]);
  const [productsBySku, setProductsBySku] = useState({});
  const [loading, setLoading] = useState(true);
  const [alertNotice, setAlertNotice] = useState('');

  // Bộ lọc & tìm kiếm
  const [starFilter, setStarFilter] = useState('ALL'); // ALL, 5, 4, 3, 2, 1, REPLIED, UNREPLIED
  const [searchQuery, setSearchQuery] = useState('');

  // Cấu hình Tự động cảm ơn khi khách đánh giá
  const [showAutoConfig, setShowAutoConfig] = useState(true);
  const [autoConfig, setAutoConfig] = useState({
    kichHoat: true,
    noiDungCamOnTichCuc: DEFAULT_POSITIVE_TEMPLATE,
    noiDungCamOnGopY: DEFAULT_FEEDBACK_TEMPLATE,
  });
  const [savingConfig, setSavingConfig] = useState(false);
  const [batchThanking, setBatchThanking] = useState(false);

  // Phản hồi thủ công cho từng đánh giá
  const [replyingId, setReplyingId] = useState(null);
  const [replyDraft, setReplyDraft] = useState('');
  const [submittingReply, setSubmittingReply] = useState(false);

  const showToast = (msg) => {
    setAlertNotice(msg);
    setTimeout(() => setAlertNotice(''), 3500);
  };

  const fetchData = async () => {
    if (!storeId) return;
    setLoading(true);
    try {
      const [reviewList, invList, cfg] = await Promise.all([
        reviewService.getReviewsByStore(storeId),
        marketplaceService.getSellerInventory(storeId).catch(() => []),
        marketplaceService.getReviewAutoReplyConfig(storeId).catch(() => null),
      ]);

      setReviews(Array.isArray(reviewList) ? reviewList : []);

      const skuMap = {};
      if (Array.isArray(invList)) {
        invList.forEach((item) => {
          const skuKey = String(item.sku || '').trim().toUpperCase();
          if (skuKey) skuMap[skuKey] = item;
          if (item.sanPhamId != null) skuMap[String(item.sanPhamId)] = item;
        });
      }
      setProductsBySku(skuMap);

      if (cfg && typeof cfg === 'object') {
        setAutoConfig({
          kichHoat: cfg.kichHoat !== false,
          noiDungCamOnTichCuc: cfg.noiDungCamOnTichCuc || DEFAULT_POSITIVE_TEMPLATE,
          noiDungCamOnGopY: cfg.noiDungCamOnGopY || DEFAULT_FEEDBACK_TEMPLATE,
        });
      }
    } catch (err) {
      console.error('Lỗi tải đánh giá sản phẩm của shop:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, [storeId]);

  const stats = useMemo(() => {
    const base = reviewService.calculateRatingStats(reviews);
    const repliedCount = reviews.filter((r) => Boolean(r.shopReply)).length;
    const unrepliedCount = reviews.length - repliedCount;
    const autoThankedCount = reviews.filter((r) => Boolean(r.shopReply) && r.isAutoReply).length;
    return {
      ...base,
      repliedCount,
      unrepliedCount,
      autoThankedCount,
      replyRate: reviews.length > 0 ? Math.round((repliedCount / reviews.length) * 100) : 0,
    };
  }, [reviews]);

  const filteredReviews = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return reviews.filter((r) => {
      if (starFilter === 'REPLIED' && !r.shopReply) return false;
      if (starFilter === 'UNREPLIED' && r.shopReply) return false;
      if (['5', '4', '3', '2', '1'].includes(starFilter) && Number(r.rating) !== Number(starFilter)) {
        return false;
      }
      if (q) {
        const prod = productsBySku[String(r.sku || '').toUpperCase()] || productsBySku[String(r.productId || '')];
        const hay = [
          r.sku,
          r.authorName,
          r.comment,
          r.shopReply,
          r.orderId,
          prod?.tenSanPham,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [reviews, starFilter, searchQuery, productsBySku]);

  const handleSaveAutoConfig = async (e) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      const saved = await marketplaceService.saveReviewAutoReplyConfig(storeId, autoConfig);
      if (saved) {
        setAutoConfig({
          kichHoat: saved.kichHoat !== false,
          noiDungCamOnTichCuc: saved.noiDungCamOnTichCuc || DEFAULT_POSITIVE_TEMPLATE,
          noiDungCamOnGopY: saved.noiDungCamOnGopY || DEFAULT_FEEDBACK_TEMPLATE,
        });
      }
      showToast(
        autoConfig.kichHoat
          ? 'Đã bật & lưu mẫu tự động cảm ơn khi khách đánh giá!'
          : 'Đã lưu cấu hình (đang tạm tắt tự động cảm ơn).'
      );
    } catch (err) {
      alert('Không thể lưu cấu hình tự động cảm ơn: ' + (err.response?.data || err.message));
    } finally {
      setSavingConfig(false);
    }
  };

  const handleBatchAutoThank = async () => {
    setBatchThanking(true);
    try {
      const res = await marketplaceService.autoThankPendingReviews(storeId);
      const count = res?.updatedCount ?? 0;
      showToast(
        count > 0
          ? `Đã gửi lời cảm ơn tự động cho ${count} đánh giá chưa phản hồi!`
          : 'Tất cả đánh giá hiện tại đều đã có lời cảm ơn / phản hồi.'
      );
      await fetchData();
    } catch (err) {
      alert('Lỗi gửi cảm ơn tự động: ' + (err.response?.data || err.message));
    } finally {
      setBatchThanking(false);
    }
  };

  const handleOpenReply = (review) => {
    setReplyingId(review.id);
    setReplyDraft(review.shopReply || '');
  };

  const handleSubmitReply = async (reviewId) => {
    if (!replyDraft.trim()) {
      alert('Vui lòng nhập nội dung phản hồi / cảm ơn!');
      return;
    }
    setSubmittingReply(true);
    try {
      const updated = await marketplaceService.replyToReview(reviewId, replyDraft.trim());
      setReviews((prev) =>
        prev.map((item) =>
          item.id === reviewId
            ? {
                ...item,
                shopReply: updated?.phanHoiShop ?? replyDraft.trim(),
                phanHoiShop: updated?.phanHoiShop ?? replyDraft.trim(),
                shopReplyAt: updated?.ngayPhanHoi ?? new Date().toISOString(),
                ngayPhanHoi: updated?.ngayPhanHoi ?? new Date().toISOString(),
                isAutoReply: false,
                phanHoiTuDong: false,
              }
            : item
        )
      );
      setReplyingId(null);
      setReplyDraft('');
      showToast('Đã lưu phản hồi cảm ơn của gian hàng!');
    } catch (err) {
      alert('Lỗi gửi phản hồi: ' + (err.response?.data || err.message));
    } finally {
      setSubmittingReply(false);
    }
  };

  const shopNamePreview = currentStore?.tenKho || `Gian hàng #${storeId}`;
  const previewPositive = (autoConfig.noiDungCamOnTichCuc || DEFAULT_POSITIVE_TEMPLATE)
    .replaceAll('{soSao}', '5')
    .replaceAll('{tenShop}', shopNamePreview);

  return (
    <div className="seller-reviews-page">
      {alertNotice && (
        <div className="seller-reviews-toast" role="status">
          <FiCheckCircle size={18} />
          <span>{alertNotice}</span>
        </div>
      )}

      {/* Header */}
      <div className="seller-reviews-header">
        <div>
          <h2>Đánh Giá Sản Phẩm &amp; Cảm Ơn Khách Hàng</h2>
          <p>
            Theo dõi đánh giá thực tế của khách hàng tại{' '}
            <strong>{shopNamePreview}</strong> và thiết lập lời cảm ơn tự động ngay khi khách gửi đánh giá.
          </p>
        </div>
        <div className="sr-header-actions">
          <button
            type="button"
            className="btn-sr-secondary"
            onClick={() => setShowAutoConfig((v) => !v)}
          >
            <FiSliders size={15} />
            {showAutoConfig ? 'Thu gọn cấu hình tự động' : 'Cấu hình Tự Động Cảm Ơn'}
          </button>
          <button type="button" className="btn-sr-refresh" onClick={fetchData} disabled={loading}>
            <FiRefreshCw size={15} className={loading ? 'sr-spin' : ''} />
            Làm mới
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="sr-kpi-grid">
        <div className="sr-kpi-card">
          <div className="sr-kpi-icon amber">
            <FiStar size={20} />
          </div>
          <div className="sr-kpi-info">
            <span>Điểm Trung Bình</span>
            <strong>
              {stats.totalReviews > 0 ? stats.averageRating.toFixed(1) : '0'} <small>/ 5.0</small>
            </strong>
          </div>
        </div>

        <div className="sr-kpi-card">
          <div className="sr-kpi-icon blue">
            <FiMessageSquare size={20} />
          </div>
          <div className="sr-kpi-info">
            <span>Tổng Lượt Đánh Giá</span>
            <strong>{stats.totalReviews}</strong>
          </div>
        </div>

        <div className="sr-kpi-card">
          <div className="sr-kpi-icon emerald">
            <FiCheckCircle size={20} />
          </div>
          <div className="sr-kpi-info">
            <span>Đã Cảm Ơn / Phản Hồi</span>
            <strong>
              {stats.repliedCount}{' '}
              <small>({stats.replyRate}%)</small>
            </strong>
          </div>
        </div>

        <div className="sr-kpi-card">
          <div className="sr-kpi-icon orange">
            <FiZap size={20} />
          </div>
          <div className="sr-kpi-info">
            <span>Cảm Ơn Tự Động</span>
            <strong>
              {autoConfig.kichHoat ? 'Đang Bật' : 'Đang Tắt'}{' '}
              <small>({stats.autoThankedCount} lượt)</small>
            </strong>
          </div>
        </div>
      </div>

      {/* Auto-Thank-You Config Card */}
      {showAutoConfig && (
        <section className="sr-auto-card">
          <div className="sr-auto-head">
            <div className="sr-auto-title-wrap">
              <div className="sr-auto-badge-icon">
                <FiZap size={18} />
              </div>
              <div>
                <h3>Tự Động Cảm Ơn Khi Khách Đánh Giá</h3>
                <p>
                  Ngay khi khách hàng gửi đánh giá sản phẩm, hệ thống sẽ tự động phản hồi lời cảm ơn dưới danh nghĩa{' '}
                  <strong>{shopNamePreview}</strong>. Có thể dùng biến <code>{'{tenShop}'}</code> và{' '}
                  <code>{'{soSao}'}</code>.
                </p>
              </div>
            </div>

            <label className="sr-switch-toggle">
              <input
                type="checkbox"
                checked={autoConfig.kichHoat}
                onChange={(e) =>
                  setAutoConfig((prev) => ({ ...prev, kichHoat: e.target.checked }))
                }
              />
              <span className="sr-switch-slider" />
              <span className="sr-switch-label">
                {autoConfig.kichHoat ? 'Đang Bật Tự Động' : 'Đã Tắt Tự Động'}
              </span>
            </label>
          </div>

          <form onSubmit={handleSaveAutoConfig} className="sr-auto-form">
            <div className="sr-template-grid">
              <div className="sr-template-field">
                <label>Mẫu cảm ơn đánh giá tốt (4 – 5 sao)</label>
                <textarea
                  rows="3"
                  value={autoConfig.noiDungCamOnTichCuc}
                  onChange={(e) =>
                    setAutoConfig((prev) => ({ ...prev, noiDungCamOnTichCuc: e.target.value }))
                  }
                  placeholder={DEFAULT_POSITIVE_TEMPLATE}
                />
              </div>

              <div className="sr-template-field">
                <label>Mẫu cảm ơn &amp; hỗ trợ đánh giá góp ý (1 – 3 sao)</label>
                <textarea
                  rows="3"
                  value={autoConfig.noiDungCamOnGopY}
                  onChange={(e) =>
                    setAutoConfig((prev) => ({ ...prev, noiDungCamOnGopY: e.target.value }))
                  }
                  placeholder={DEFAULT_FEEDBACK_TEMPLATE}
                />
              </div>
            </div>

            <div className="sr-auto-preview">
              <span className="sr-preview-label">Xem trước lời cảm ơn tự động (5 sao):</span>
              <p>{previewPositive}</p>
            </div>

            <div className="sr-auto-footer">
              {stats.unrepliedCount > 0 && (
                <button
                  type="button"
                  className="btn-sr-batch"
                  onClick={handleBatchAutoThank}
                  disabled={batchThanking}
                >
                  <FiZap size={15} />
                  {batchThanking
                    ? 'Đang gửi cảm ơn...'
                    : `Gửi Cảm Ơn Tự Động Cho ${stats.unrepliedCount} Đánh Giá Chưa Phản Hồi`}
                </button>
              )}

              <button type="submit" className="btn-sr-save-config" disabled={savingConfig}>
                <FiSave size={15} />
                {savingConfig ? 'Đang lưu...' : 'Lưu Cấu Hình Cảm Ơn Tự Động'}
              </button>
            </div>
          </form>
        </section>
      )}

      {/* Breakdown + Filters */}
      <section className="sr-list-shell">
        <div className="sr-breakdown-strip">
          {[5, 4, 3, 2, 1].map((star) => {
            const count = stats.distribution[star] || 0;
            const pct = stats.totalReviews > 0 ? Math.round((count / stats.totalReviews) * 100) : 0;
            const active = starFilter === String(star);
            return (
              <button
                key={star}
                type="button"
                className={`sr-star-bar-item ${active ? 'active' : ''}`}
                onClick={() => setStarFilter(active ? 'ALL' : String(star))}
              >
                <span className="sr-bar-label">{star} ★</span>
                <div className="sr-bar-track">
                  <div className="sr-bar-fill" style={{ width: `${pct}%` }} />
                </div>
                <span className="sr-bar-count">{count}</span>
              </button>
            );
          })}
        </div>

        <div className="sr-toolbar">
          <div className="sr-filter-pills">
            {[
              { key: 'ALL', label: `Tất cả (${reviews.length})` },
              { key: '5', label: `5 Sao (${stats.distribution[5]})` },
              { key: '4', label: `4 Sao (${stats.distribution[4]})` },
              { key: '3', label: `3 Sao (${stats.distribution[3]})` },
              { key: '2', label: `2 Sao (${stats.distribution[2]})` },
              { key: '1', label: `1 Sao (${stats.distribution[1]})` },
              { key: 'REPLIED', label: `Đã phản hồi (${stats.repliedCount})` },
              { key: 'UNREPLIED', label: `Chưa phản hồi (${stats.unrepliedCount})` },
            ].map((pill) => (
              <button
                key={pill.key}
                type="button"
                className={`sr-pill ${starFilter === pill.key ? 'active' : ''}`}
                onClick={() => setStarFilter(pill.key)}
              >
                {pill.label}
              </button>
            ))}
          </div>

          <div className="sr-search-box">
            <FiSearch size={15} />
            <input
              type="text"
              placeholder="Tìm theo tên SP, mã SKU, nội dung đánh giá..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button
                type="button"
                className="sr-clear-search"
                onClick={() => setSearchQuery('')}
                aria-label="Xóa tìm kiếm"
              >
                <FiX size={13} />
              </button>
            )}
          </div>
        </div>

        {/* Review Items */}
        {loading ? (
          <div className="sr-empty-state">
            <div className="spinner" />
            <p>Đang tải danh sách đánh giá của gian hàng...</p>
          </div>
        ) : filteredReviews.length === 0 ? (
          <div className="sr-empty-state">
            <FiStar size={44} className="sr-empty-icon" />
            <h4>
              {reviews.length === 0
                ? 'Gian hàng chưa có đánh giá nào'
                : 'Không có đánh giá nào khớp bộ lọc'}
            </h4>
            <p>
              {reviews.length === 0
                ? 'Khi khách hàng nhận hàng và gửi đánh giá sản phẩm, đánh giá sẽ hiển thị tại đây và tự động nhận lời cảm ơn từ shop.'
                : 'Thử chọn bộ lọc sao khác hoặc xóa từ khóa tìm kiếm.'}
            </p>
          </div>
        ) : (
          <div className="sr-reviews-list">
            {filteredReviews.map((r) => {
              const prod =
                productsBySku[String(r.sku || '').toUpperCase()] ||
                productsBySku[String(r.productId || '')];
              const isEditing = replyingId === r.id;

              return (
                <article key={r.id} className="sr-review-card">
                  <div className="sr-review-top">
                    <div className="sr-product-mini">
                      <img
                        src={prod?.hinhAnh || FALLBACK_IMG}
                        alt={prod?.tenSanPham || r.sku}
                        onError={(e) => {
                          e.currentTarget.src = FALLBACK_IMG;
                        }}
                      />
                      <div className="sr-product-mini-info">
                        <strong>{prod?.tenSanPham || `Sản phẩm SKU: ${r.sku}`}</strong>
                        <div className="sr-meta-row">
                          <span className="sr-sku-chip">
                            <FiPackage size={11} /> {r.sku}
                          </span>
                          {r.orderId && <span className="sr-order-chip">Đơn: #{r.orderId}</span>}
                          <span className="sr-date-text">{formatDateTime(r.createdAt)}</span>
                        </div>
                      </div>
                    </div>

                    <div className="sr-rating-badge">
                      <span className="sr-stars-filled">{'★'.repeat(r.rating)}</span>
                      <span className="sr-stars-empty">{'☆'.repeat(5 - r.rating)}</span>
                      <strong>{r.rating}.0</strong>
                    </div>
                  </div>

                  <div className="sr-customer-row">
                    <span className="sr-customer-name">
                      <FiUser size={13} /> {r.authorName}
                    </span>
                    {r.verifiedPurchase && (
                      <span className="sr-verified-pill">
                        <FiCheckCircle size={12} /> Đã mua hàng
                      </span>
                    )}
                  </div>

                  <p className="sr-comment-body">
                    {r.comment || <em>(Khách hàng đánh giá sao không kèm nội dung bình luận)</em>}
                  </p>

                  {/* Phản hồi / Lời cảm ơn của Shop */}
                  {r.shopReply && !isEditing && (
                    <div className={`sr-reply-box ${r.isAutoReply ? 'is-auto' : ''}`}>
                      <div className="sr-reply-head">
                        <div className="sr-reply-author">
                          <strong>Phản hồi của {shopNamePreview}</strong>
                          {r.isAutoReply ? (
                            <span className="sr-auto-tag">
                              <FiZap size={11} /> Cảm ơn tự động
                            </span>
                          ) : (
                            <span className="sr-manual-tag">Chủ shop phản hồi</span>
                          )}
                        </div>
                        <span className="sr-reply-time">{formatDateTime(r.shopReplyAt)}</span>
                      </div>
                      <p className="sr-reply-text">{r.shopReply}</p>
                    </div>
                  )}

                  {/* Form viết / chỉnh sửa phản hồi */}
                  {isEditing ? (
                    <div className="sr-reply-editor">
                      <textarea
                        rows="3"
                        value={replyDraft}
                        onChange={(e) => setReplyDraft(e.target.value)}
                        placeholder="Nhập lời cảm ơn hoặc phản hồi trực tiếp tới khách hàng..."
                      />
                      <div className="sr-reply-editor-actions">
                        <button
                          type="button"
                          className="btn-sr-cancel"
                          onClick={() => {
                            setReplyingId(null);
                            setReplyDraft('');
                          }}
                        >
                          Hủy
                        </button>
                        <button
                          type="button"
                          className="btn-sr-send"
                          onClick={() => handleSubmitReply(r.id)}
                          disabled={submittingReply}
                        >
                          <FiSend size={13} />
                          {submittingReply ? 'Đang gửi...' : 'Gửi Phản Hồi'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="sr-card-footer">
                      <button
                        type="button"
                        className="btn-sr-reply-toggle"
                        onClick={() => handleOpenReply(r)}
                      >
                        <FiEdit3 size={13} />
                        {r.shopReply ? 'Chỉnh sửa lời cảm ơn / phản hồi' : 'Gửi lời cảm ơn / phản hồi'}
                      </button>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};

export default SellerReviews;
