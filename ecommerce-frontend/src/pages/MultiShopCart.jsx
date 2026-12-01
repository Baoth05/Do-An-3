// src/pages/MultiShopCart.jsx
import { useContext, useState, useEffect, useMemo } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { CartContext } from '../context/CartContext';
import { marketplaceService } from '../services/marketplaceService';
import { authService } from '../services/authService';
import {
  FiTrash2,
  FiShoppingBag,
  FiArrowRight,
  FiTag,
  FiCheck,
  FiX,
  FiTruck,
  FiShield,
  FiGift,
  FiAlertCircle,
  FiCheckCircle,
  FiXCircle,
  FiPackage,
  FiHome,
  FiMinus,
  FiPlus,
  FiChevronDown,
  FiChevronUp,
} from 'react-icons/fi';
import './MultiShopCart.css';

// Ảnh dự phòng khi sản phẩm chưa có ảnh hoặc link ảnh bị lỗi (có thể đổi URL tại đây)
const FALLBACK_PRODUCT_IMG =
  'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=200';

// Hàm định dạng tiền tệ thống nhất toàn trang
const formatCurrency = (value) => `${Number(value || 0).toLocaleString('vi-VN')} ₫`;

// Hàm trích xuất ảnh đại diện chuẩn của sản phẩm (ưu tiên danhSachHinhAnh[0] giống ProductDetail)
const extractPrimaryProductImage = (productData) => {
  if (!productData) return '';
  if (Array.isArray(productData.danhSachHinhAnh) && productData.danhSachHinhAnh.length > 0) {
    const firstValidImg = productData.danhSachHinhAnh.find(Boolean);
    if (firstValidImg) return firstValidImg;
  }
  return productData.hinhAnh || '';
};

const MultiShopCart = () => {
  const {
    cartItems,
    groupedByShop,
    selectedTotalPrice,
    selectedTotalQuantity,
    selectedItems,
    isAllSelected,
    updateQuantity,
    removeFromCart,
    removeShopItems,
    clearCart,
    toggleSelectItem,
    toggleSelectShop,
    toggleSelectAll,
  } = useContext(CartContext);

  const [globalVoucherCode, setGlobalVoucherCode] = useState('');
  const [appliedGlobalVoucher, setAppliedGlobalVoucher] = useState(null);
  const [shopVouchers, setShopVouchers] = useState({});
  const [voucherError, setVoucherError] = useState('');
  const [availableShopVouchers, setAvailableShopVouchers] = useState({});
  const [userSavedVouchers, setUserSavedVouchers] = useState([]);
  const [showSavedVoucherDropdown, setShowSavedVoucherDropdown] = useState(false);

  // State lưu bản đồ ảnh đại diện mới nhất lấy từ API cho từng sản phẩm trong giỏ
  const [productImagesMap, setProductImagesMap] = useState({});

  const [toastNotice, setToastNotice] = useState(null);

  const navigate = useNavigate();
  const location = useLocation();

  const triggerToast = (type, message) => {
    setToastNotice({ type, message });
    setTimeout(() => setToastNotice(null), 2800);
  };

  // Tạo chuỗi định danh các cặp (sanPhamId-khoHangId) để chỉ gọi API ảnh khi danh sách món thay đổi
  const cartProductKeysSignature = useMemo(
    () => cartItems.map((item) => `${item.sanPhamId}-${item.khoHangId}`).join('|'),
    [cartItems]
  );

  // Tải lại ảnh đại diện chính xác của từng sản phẩm từ API (khắc phục ảnh cũ/sai trong localStorage)
  useEffect(() => {
    let isMounted = true;

    const syncLatestProductImages = async () => {
      if (cartItems.length === 0) {
        if (isMounted) setProductImagesMap({});
        return;
      }

      try {
        const allProducts = await marketplaceService.getMarketplaceProducts();
        const nextMap = {};
        const missingProductIds = new Set();

        cartItems.forEach((item) => {
          const exactMatch = Array.isArray(allProducts)
            ? allProducts.find(
                (p) =>
                  (Number(p.sanPhamId) === Number(item.sanPhamId) ||
                    Number(p.id) === Number(item.sanPhamId)) &&
                  Number(p.khoHangId) === Number(item.khoHangId)
              ) ||
              allProducts.find(
                (p) =>
                  Number(p.sanPhamId) === Number(item.sanPhamId) ||
                  Number(p.id) === Number(item.sanPhamId)
              )
            : null;

          const resolvedImg = extractPrimaryProductImage(exactMatch);
          if (resolvedImg) {
            nextMap[`${item.sanPhamId}-${item.khoHangId}`] = resolvedImg;
          } else if (item.sanPhamId) {
            missingProductIds.add(item.sanPhamId);
          }
        });

        // Nếu sản phẩm không có trong danh sách chung, gọi API chi tiết từng sản phẩm để lấy ảnh
        if (missingProductIds.size > 0) {
          await Promise.all(
            Array.from(missingProductIds).map(async (prodId) => {
              try {
                const detailProd = await marketplaceService.getProductById(prodId);
                const detailImg = extractPrimaryProductImage(detailProd);
                if (detailImg) {
                  cartItems
                    .filter((item) => Number(item.sanPhamId) === Number(prodId))
                    .forEach((item) => {
                      nextMap[`${item.sanPhamId}-${item.khoHangId}`] = detailImg;
                    });
                }
              } catch (err) {
                console.error(`Lỗi lấy ảnh sản phẩm #${prodId}:`, err);
              }
            })
          );
        }

        if (isMounted) {
          setProductImagesMap(nextMap);
        }
      } catch (error) {
        console.error('Lỗi đồng bộ ảnh sản phẩm trong giỏ hàng:', error);
      }
    };

    syncLatestProductImages();

    return () => {
      isMounted = false;
    };
  }, [cartProductKeysSignature]);

  // Tải danh sách voucher của các shop trong giỏ và voucher người dùng đã lưu
  useEffect(() => {
    const loadVouchersData = async () => {
      const saved = await marketplaceService.getUserSavedVouchers();
      setUserSavedVouchers(saved || []);

      const map = {};
      for (const shop of groupedByShop) {
        try {
          const vList = await marketplaceService.getStoreVouchers(shop.cuaHangId);
          map[shop.cuaHangId] = vList || [];
        } catch (e) {
          map[shop.cuaHangId] = [];
        }
      }
      setAvailableShopVouchers(map);
    };

    if (groupedByShop.length > 0) {
      loadVouchersData();
    }
  }, [groupedByShop]);

  // Áp dụng Voucher toàn sàn
  const applyGlobalVoucherByCode = async (code) => {
    setVoucherError('');
    if (!code || !code.trim()) return;

    try {
      const v = await marketplaceService.checkVoucher(code.trim());
      if (v.cuaHangId) {
        setVoucherError(
          'Mã này thuộc gian hàng riêng, vui lòng áp dụng trực tiếp tại khung kiện hàng của Shop tương ứng.'
        );
        return;
      }
      setAppliedGlobalVoucher(v);
      setGlobalVoucherCode(v.maVoucher);
      setShowSavedVoucherDropdown(false);
      triggerToast('success', `Đã áp dụng mã toàn sàn "${v.maVoucher}".`);
    } catch (err) {
      setVoucherError(err.message || 'Mã giảm giá không hợp lệ hoặc đã hết hạn.');
    }
  };

  const handleApplyGlobalVoucher = (e) => {
    e.preventDefault();
    applyGlobalVoucherByCode(globalVoucherCode);
  };

  const handleRemoveGlobalVoucher = () => {
    setAppliedGlobalVoucher(null);
    setGlobalVoucherCode('');
    setVoucherError('');
  };

  // Áp dụng Voucher riêng của từng Shop
  const handleApplyShopVoucher = async (shopId, code, shopSubtotal) => {
    if (!code || !code.trim()) {
      handleRemoveShopVoucher(shopId);
      return;
    }

    try {
      const v = await marketplaceService.checkVoucher(code.trim());
      const minOrder = Number(v.donHangToiThieu || 0);

      let discountVal = Number(v.giamToiDa || 30000);
      if (v.phanTramGiam) {
        const calculated = (shopSubtotal * v.phanTramGiam) / 100;
        discountVal = Math.min(calculated, discountVal);
      }

      setShopVouchers((prev) => ({
        ...prev,
        [shopId]: {
          code: v.maVoucher,
          discount: Math.round(discountVal),
          minOrder,
          phanTramGiam: v.phanTramGiam,
          giamToiDa: Number(v.giamToiDa || 30000),
        },
      }));

      triggerToast('success', `Đã áp dụng mã của shop "${v.maVoucher}".`);
    } catch (err) {
      triggerToast('error', err.message || 'Mã giảm giá không hợp lệ.');
    }
  };

  const handleRemoveShopVoucher = (shopId) => {
    setShopVouchers((prev) => {
      const next = { ...prev };
      delete next[shopId];
      return next;
    });
  };

  // Tự động áp dụng mã khi điều hướng từ trang Voucher / Shop / Profile sang Cart
  useEffect(() => {
    if (location.state?.autoApplyCode) {
      const code = location.state.autoApplyCode;
      const targetShopId = location.state.targetShopId;
      if (targetShopId) {
        handleApplyShopVoucher(targetShopId, code, selectedTotalPrice);
      } else {
        applyGlobalVoucherByCode(code);
      }
    }
  }, [location.state]);

  // Tính toán giảm giá Voucher toàn sàn
  let globalDiscount = 0;
  let globalVoucherConditionMet = true;
  let globalVoucherShortage = 0;

  if (appliedGlobalVoucher && selectedTotalPrice > 0) {
    const minOrder = Number(appliedGlobalVoucher.donHangToiThieu || 0);
    if (minOrder > 0 && selectedTotalPrice < minOrder) {
      globalVoucherConditionMet = false;
      globalVoucherShortage = minOrder - selectedTotalPrice;
      globalDiscount = 0;
    } else {
      globalVoucherConditionMet = true;
      const percent = appliedGlobalVoucher.phanTramGiam || 10;
      const calculated = (selectedTotalPrice * percent) / 100;
      const maxDiscount = Number(appliedGlobalVoucher.giamToiDa || 50000);
      globalDiscount = Math.min(calculated, maxDiscount);
    }
  }

  // Tính toán giảm giá Voucher từng Shop
  let totalShopDiscounts = 0;
  groupedByShop.forEach((shopBlock) => {
    const applied = shopVouchers[shopBlock.cuaHangId];
    if (applied) {
      const shopSubtotal = shopBlock.items.reduce(
        (sum, item) => sum + (item.selected ? item.price * item.quantity : 0),
        0
      );
      if (!applied.minOrder || shopSubtotal >= applied.minOrder) {
        let disc = applied.giamToiDa || 30000;
        if (applied.phanTramGiam && shopSubtotal > 0) {
          disc = Math.min((shopSubtotal * applied.phanTramGiam) / 100, disc);
        }
        totalShopDiscounts += Math.round(disc);
      }
    }
  });

  const finalTotal = Math.max(0, selectedTotalPrice - globalDiscount - totalShopDiscounts);
  const savedGlobalVouchers = userSavedVouchers.filter((v) => !v.cuaHangId);

  // Giao diện khi giỏ hàng trống
  if (cartItems.length === 0) {
    return (
      <div className="multi-shop-cart-page">
        <div className="container empty-cart-container">
          <div className="empty-cart-card">
            <div className="empty-cart-icon-wrap">
              <FiShoppingBag size={36} />
            </div>
            <h3>Giỏ hàng của bạn đang trống</h3>
            <p>
              Khám phá các sản phẩm công nghệ chính hãng từ hệ thống gian hàng trên Sàn CTUT Gear.
            </p>
            <Link to="/" className="btn-continue-shopping">
              <span>Tiếp tục mua sắm</span>
              <FiArrowRight size={16} />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const handleProceedCheckout = () => {
    if (!authService.isCustomerAuthenticated()) {
      navigate('/login', {
        state: {
          from: location,
          message: 'Vui lòng đăng nhập tài khoản khách hàng trước khi tiến hành mua hàng.',
        },
      });
      return;
    }
    if (selectedItems.length === 0) {
      triggerToast('error', 'Vui lòng chọn ít nhất 1 sản phẩm để thanh toán.');
      return;
    }
    navigate('/checkout', {
      state: {
        globalDiscount,
        appliedVoucherCode: appliedGlobalVoucher?.maVoucher,
        shopVouchers,
        totalShopDiscounts,
        finalTotal,
      },
    });
  };

  return (
    <div className="multi-shop-cart-page">
      {/* Thông báo Toast chuyên nghiệp */}
      {toastNotice && (
        <div className={`cart-toast-notification toast-${toastNotice.type}`} role="status">
          {toastNotice.type === 'success' ? (
            <FiCheckCircle className="toast-icon" size={18} />
          ) : (
            <FiXCircle className="toast-icon" size={18} />
          )}
          <span>{toastNotice.message}</span>
        </div>
      )}

      <div className="container cart-container">
        {/* Tiêu đề trang */}
        <header className="cart-page-header">
          <div className="cart-header-title">
            <h1>Giỏ hàng</h1>
            <div className="cart-header-meta">
              <span className="meta-pill">{cartItems.length} sản phẩm</span>
              <span className="meta-dot" aria-hidden="true" />
              <span>Đã chọn {selectedTotalQuantity} sản phẩm để thanh toán</span>
            </div>
          </div>

          <button
            type="button"
            className="btn-clear-all-cart"
            onClick={clearCart}
            title="Xóa toàn bộ giỏ hàng"
          >
            <FiTrash2 size={15} />
            <span>Xóa toàn bộ</span>
          </button>
        </header>

        {/* Bố cục chính 2 cột: Trái (Danh sách kiện hàng) - Phải (Tóm tắt thanh toán) */}
        <div className="cart-layout-grid">
          {/* CỘT TRÁI */}
          <div className="cart-shops-column">
            {/* Thanh tiêu đề bảng & Chọn tất cả */}
            <div className="cart-table-header">
              <div className="col-check">
                <button
                  type="button"
                  role="checkbox"
                  aria-checked={isAllSelected}
                  aria-label="Chọn tất cả sản phẩm"
                  className={`ui-checkbox ${isAllSelected ? 'is-checked' : ''}`}
                  onClick={toggleSelectAll}
                >
                  {isAllSelected && <FiCheck size={13} strokeWidth={3} />}
                </button>
              </div>
              <div className="col-product">
                <button
                  type="button"
                  className="select-all-text-btn"
                  onClick={toggleSelectAll}
                >
                  Chọn tất cả ({cartItems.length})
                </button>
              </div>
              <div className="col-price">Đơn giá</div>
              <div className="col-qty">Số lượng</div>
              <div className="col-subtotal">Thành tiền</div>
              <div className="col-action" aria-label="Thao tác" />
            </div>

            {/* Danh sách từng kiện hàng theo Gian hàng */}
            {groupedByShop.map((shopBlock) => {
              const shopSubtotal = shopBlock.items.reduce(
                (sum, item) => sum + (item.selected ? item.price * item.quantity : 0),
                0
              );
              const appliedShopVoucher = shopVouchers[shopBlock.cuaHangId];
              const shopVList = availableShopVouchers[shopBlock.cuaHangId] || [];
              const isShopConditionMet =
                !appliedShopVoucher ||
                !appliedShopVoucher.minOrder ||
                shopSubtotal >= appliedShopVoucher.minOrder;

              return (
                <section key={shopBlock.cuaHangId} className="shop-cart-block">
                  {/* Header Gian hàng */}
                  <div className="shop-block-header">
                    <div className="shop-title-wrap">
                      <button
                        type="button"
                        role="checkbox"
                        aria-checked={shopBlock.allSelected}
                        aria-label={`Chọn tất cả sản phẩm của ${shopBlock.tenShop}`}
                        className={`ui-checkbox ${shopBlock.allSelected ? 'is-checked' : ''}`}
                        onClick={() => toggleSelectShop(shopBlock.cuaHangId)}
                      >
                        {shopBlock.allSelected && <FiCheck size={13} strokeWidth={3} />}
                      </button>

                      <span className="shop-icon-wrap" aria-hidden="true">
                        <FiHome size={15} />
                      </span>

                      <Link to={`/stores/${shopBlock.cuaHangId}`} className="shop-name-link">
                        {shopBlock.tenShop}
                      </Link>
                    </div>

                    <div className="shop-header-actions">
                      <span className="shop-split-badge">
                        <FiPackage size={13} />
                        <span>Kiện #{shopBlock.cuaHangId}</span>
                      </span>
                      <button
                        type="button"
                        className="btn-remove-shop"
                        onClick={() => removeShopItems(shopBlock.cuaHangId)}
                        title="Xóa tất cả sản phẩm của gian hàng này"
                      >
                        Xóa gian hàng
                      </button>
                    </div>
                  </div>

                  {/* Danh sách sản phẩm thuộc Gian hàng */}
                  <div className="shop-items-list">
                    {shopBlock.items.map((item) => {
                      const maxStock = item.maxStock || 999;
                      const itemKey = `${item.sanPhamId}-${item.khoHangId}`;
                      // Ưu tiên ảnh đồng bộ từ API, sau đó đến ảnh trong item, cuối cùng là ảnh mặc định
                      const resolvedImage =
                        productImagesMap[itemKey] || item.image || FALLBACK_PRODUCT_IMG;

                      return (
                        <div
                          key={itemKey}
                          className={`cart-item-row ${item.selected ? 'item-selected' : ''}`}
                        >
                          {/* Cột 1: Checkbox */}
                          <div className="col-check">
                            <button
                              type="button"
                              role="checkbox"
                              aria-checked={item.selected}
                              aria-label={`Chọn ${item.name}`}
                              className={`ui-checkbox ${item.selected ? 'is-checked' : ''}`}
                              onClick={() => toggleSelectItem(item.sanPhamId, item.khoHangId)}
                            >
                              {item.selected && <FiCheck size={13} strokeWidth={3} />}
                            </button>
                          </div>

                          {/* Cột 2: Ảnh & Thông tin sản phẩm */}
                          <div className="col-product item-product-cell">
                            <Link to={`/products/${item.sanPhamId}`} className="cart-item-thumb">
                              <img
                                src={resolvedImage}
                                alt={item.name}
                                className="cart-item-img"
                                onError={(e) => {
                                  e.currentTarget.src = FALLBACK_PRODUCT_IMG;
                                }}
                              />
                            </Link>
                            <div className="cart-item-info">
                              <Link to={`/products/${item.sanPhamId}`} className="cart-item-name-link">
                                <h4 className="cart-item-name">{item.name}</h4>
                              </Link>
                              <span className="cart-item-sku">SKU: {item.sku}</span>
                            </div>
                          </div>

                          {/* Cột 3: Đơn giá */}
                          <div className="col-price cart-item-unit-price">
                            {formatCurrency(item.price)}
                          </div>

                          {/* Cột 4: Điều chỉnh số lượng */}
                          <div className="col-qty">
                            <div className="qty-control">
                              <button
                                type="button"
                                aria-label="Giảm số lượng"
                                onClick={() => updateQuantity(item.sanPhamId, item.khoHangId, -1)}
                                disabled={item.quantity <= 1}
                              >
                                <FiMinus size={13} />
                              </button>
                              <span className="qty-value">{item.quantity}</span>
                              <button
                                type="button"
                                aria-label="Tăng số lượng"
                                onClick={() => updateQuantity(item.sanPhamId, item.khoHangId, 1)}
                                disabled={item.quantity >= maxStock}
                              >
                                <FiPlus size={13} />
                              </button>
                            </div>
                          </div>

                          {/* Cột 5: Thành tiền */}
                          <div className="col-subtotal cart-item-subtotal">
                            {formatCurrency(item.price * item.quantity)}
                          </div>

                          {/* Cột 6: Xóa sản phẩm */}
                          <div className="col-action">
                            <button
                              type="button"
                              className="btn-remove-item"
                              onClick={() => removeFromCart(item.sanPhamId, item.khoHangId)}
                              title="Xóa sản phẩm"
                              aria-label={`Xóa ${item.name}`}
                            >
                              <FiTrash2 size={16} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Footer Gian hàng: Voucher của Shop & Tạm tính */}
                  <div className="shop-block-footer">
                    <div className="shop-voucher-interactive-wrap">
                      {shopVList.length > 0 ? (
                        <>
                          <div className="shop-v-title">
                            <FiTag size={14} />
                            <span>Ưu đãi của gian hàng</span>
                          </div>

                          <div className="shop-voucher-pills-row">
                            {shopVList.map((sv) => {
                              const isApplied = appliedShopVoucher?.code === sv.maVoucher;
                              return (
                                <button
                                  key={sv.maVoucher}
                                  type="button"
                                  className={`shop-v-pill ${isApplied ? 'applied' : ''}`}
                                  onClick={() => {
                                    if (isApplied) {
                                      handleRemoveShopVoucher(shopBlock.cuaHangId);
                                    } else {
                                      handleApplyShopVoucher(
                                        shopBlock.cuaHangId,
                                        sv.maVoucher,
                                        shopSubtotal
                                      );
                                    }
                                  }}
                                  title={sv.moTa}
                                >
                                  <FiTag size={12} />
                                  <span>
                                    {sv.maVoucher} (-{formatCurrency(sv.giamToiDa || 30000)})
                                  </span>
                                  {isApplied && <FiCheck size={12} strokeWidth={2.5} />}
                                </button>
                              );
                            })}
                          </div>
                        </>
                      ) : (
                        <span className="shop-no-voucher-text">
                          <FiTag size={13} /> Không có mã giảm giá riêng cho gian hàng này
                        </span>
                      )}

                      {appliedShopVoucher && (
                        <div className="shop-voucher-status-area">
                          {isShopConditionMet ? (
                            <div className="voucher-feedback-banner is-success">
                              <FiCheckCircle size={14} />
                              <span>
                                Đã áp dụng <strong>{appliedShopVoucher.code}</strong>: giảm{' '}
                                {formatCurrency(appliedShopVoucher.discount)}
                              </span>
                              <button
                                type="button"
                                className="btn-icon-dismiss"
                                onClick={() => handleRemoveShopVoucher(shopBlock.cuaHangId)}
                                title="Gỡ mã"
                                aria-label="Gỡ mã giảm giá gian hàng"
                              >
                                <FiX size={14} />
                              </button>
                            </div>
                          ) : (
                            <div className="voucher-feedback-banner is-warning">
                              <FiAlertCircle size={14} />
                              <span>
                                Đơn hàng shop cần tối thiểu{' '}
                                <strong>{formatCurrency(appliedShopVoucher.minOrder)}</strong> (thiếu{' '}
                                {formatCurrency(appliedShopVoucher.minOrder - shopSubtotal)})
                              </span>
                              <button
                                type="button"
                                className="btn-icon-dismiss"
                                onClick={() => handleRemoveShopVoucher(shopBlock.cuaHangId)}
                                title="Gỡ mã"
                                aria-label="Gỡ mã giảm giá gian hàng"
                              >
                                <FiX size={14} />
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="shop-subtotal-box">
                      <span className="shop-subtotal-label">Tạm tính gian hàng</span>
                      <strong className="shop-subtotal-amount">
                        {formatCurrency(shopSubtotal)}
                      </strong>
                    </div>
                  </div>
                </section>
              );
            })}
          </div>

          {/* CỘT PHẢI: Tóm tắt đơn hàng & Thanh toán */}
          <aside className="cart-summary-column">
            <div className="cart-summary-card">
              <h2 className="summary-card-title">Tóm tắt đơn hàng</h2>

              {/* Khu vực nhập Voucher toàn sàn */}
              <div className="global-voucher-section">
                <label htmlFor="global-voucher-input" className="voucher-section-label">
                  Mã giảm giá toàn sàn
                </label>

                <form className="global-voucher-form" onSubmit={handleApplyGlobalVoucher}>
                  <div className="voucher-field">
                    <FiTag size={15} className="voucher-field-icon" />
                    <input
                      id="global-voucher-input"
                      type="text"
                      placeholder="Nhập mã ưu đãi..."
                      value={globalVoucherCode}
                      onChange={(e) => setGlobalVoucherCode(e.target.value)}
                    />
                    <button type="submit" className="btn-apply-voucher">
                      Áp dụng
                    </button>
                  </div>
                </form>

                {voucherError && (
                  <div className="voucher-error-msg">
                    <FiAlertCircle size={14} />
                    <span>{voucherError}</span>
                  </div>
                )}

                {/* Dropdown chọn nhanh Voucher đã lưu */}
                {savedGlobalVouchers.length > 0 && (
                  <div className="saved-vouchers-dropdown-wrap">
                    <button
                      type="button"
                      className="btn-toggle-saved-v"
                      onClick={() => setShowSavedVoucherDropdown((prev) => !prev)}
                      aria-expanded={showSavedVoucherDropdown}
                    >
                      <span className="btn-saved-v-left">
                        <FiGift size={14} />
                        <span>Kho voucher đã lưu ({savedGlobalVouchers.length})</span>
                      </span>
                      {showSavedVoucherDropdown ? (
                        <FiChevronUp size={15} />
                      ) : (
                        <FiChevronDown size={15} />
                      )}
                    </button>

                    {showSavedVoucherDropdown && (
                      <div className="saved-v-dropdown-menu">
                        {savedGlobalVouchers.map((v) => (
                          <button
                            key={v.maVoucher}
                            type="button"
                            className="saved-v-item"
                            onClick={() => applyGlobalVoucherByCode(v.maVoucher)}
                          >
                            <span className="v-item-code">{v.maVoucher}</span>
                            <span className="v-item-desc">
                              {v.moTa ||
                                `Giảm ${v.phanTramGiam}% tối đa ${formatCurrency(v.giamToiDa)}`}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Trạng thái mã toàn sàn đã áp dụng */}
                {appliedGlobalVoucher &&
                  (globalVoucherConditionMet ? (
                    <div className="voucher-feedback-banner is-success">
                      <FiCheckCircle size={14} />
                      <span>
                        Mã <strong>{appliedGlobalVoucher.maVoucher}</strong> (-
                        {formatCurrency(globalDiscount)})
                      </span>
                      <button
                        type="button"
                        className="btn-icon-dismiss"
                        onClick={handleRemoveGlobalVoucher}
                        title="Gỡ mã"
                        aria-label="Gỡ mã toàn sàn"
                      >
                        <FiX size={14} />
                      </button>
                    </div>
                  ) : (
                    <div className="voucher-feedback-banner is-warning">
                      <FiAlertCircle size={14} />
                      <span>
                        Mua thêm <strong>{formatCurrency(globalVoucherShortage)}</strong> để dùng mã{' '}
                        <strong>{appliedGlobalVoucher.maVoucher}</strong>
                      </span>
                      <button
                        type="button"
                        className="btn-icon-dismiss"
                        onClick={handleRemoveGlobalVoucher}
                        title="Gỡ mã"
                        aria-label="Gỡ mã toàn sàn"
                      >
                        <FiX size={14} />
                      </button>
                    </div>
                  ))}

                {!appliedGlobalVoucher && (
                  <p className="voucher-hint">
                    Gợi ý: <strong>CTUT50K</strong> (giảm 10% tối đa 50.000 ₫) hoặc{' '}
                    <strong>FREESHIP</strong>
                  </p>
                )}
              </div>

              {/* Thông tin tách đơn đa gian hàng */}
              <div className="order-splitting-info">
                <div className="split-badge-title">
                  <FiTruck size={15} />
                  <span>Tự động tách đơn theo gian hàng</span>
                </div>
                <p>
                  Đơn hàng sẽ được tách thành <strong>{groupedByShop.length} kiện độc lập</strong> để
                  từng cửa hàng xuất kho và bàn giao vận chuyển nhanh nhất.
                </p>
              </div>

              {/* Bảng chi tiết tiền thanh toán */}
              <div className="summary-rows">
                <div className="summary-row">
                  <span>Tạm tính ({selectedTotalQuantity} sản phẩm)</span>
                  <span className="tabular-num">{formatCurrency(selectedTotalPrice)}</span>
                </div>

                {globalDiscount > 0 && (
                  <div className="summary-row discount-row">
                    <span>
                      Voucher toàn sàn{' '}
                      {appliedGlobalVoucher?.maVoucher ? `(${appliedGlobalVoucher.maVoucher})` : ''}
                    </span>
                    <span className="tabular-num">-{formatCurrency(globalDiscount)}</span>
                  </div>
                )}

                {totalShopDiscounts > 0 && (
                  <div className="summary-row discount-row">
                    <span>Ưu đãi từ gian hàng</span>
                    <span className="tabular-num">-{formatCurrency(totalShopDiscounts)}</span>
                  </div>
                )}

                <div className="summary-row">
                  <span>Phí vận chuyển</span>
                  <span className="free-shipping">Miễn phí</span>
                </div>

                <div className="summary-divider" />

                <div className="summary-row total-row">
                  <span>Tổng thanh toán</span>
                  <span className="total-amount tabular-num">{formatCurrency(finalTotal)}</span>
                </div>
              </div>

              <button
                type="button"
                className="btn-proceed-checkout"
                onClick={handleProceedCheckout}
                disabled={selectedItems.length === 0}
              >
                <span>Tiến hành thanh toán ({selectedTotalQuantity})</span>
                <FiArrowRight size={17} />
              </button>

              <div className="secure-badge">
                <FiShield size={14} />
                <span>Bảo mật thanh toán qua MoMo Gateway &amp; Web3 Crypto</span>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
};

export default MultiShopCart;