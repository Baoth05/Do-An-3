/**
 * ==============================================================================
 * Module: Checkout.jsx (Phiên bản nâng cấp UI/UX Pro)
 * Mô tả: Trang Thanh toán & Điều phối Đơn hàng Đa Shop (Checkout & Payment Gateway).
 * Chức năng:
 *  - Thanh tiến trình 3 bước (Giỏ hàng -> Thanh toán -> Hoàn tất)
 *  - Quản lý sổ địa chỉ cũ & thêm địa chỉ mới với Input có Icon
 *  - Chọn ĐVVC dạng thẻ trực quan (GHTK / GHN / Viettel Post)
 *  - Chọn phương thức thanh toán (VietQR / CTUT Pay / MoMo / Web3 USDT / COD)
 *  - Thực thi giải thuật Order Splitting qua API /orders/checkout-multishop
 * ==============================================================================
 */
import { useContext, useEffect, useState } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { CartContext } from '../context/CartContext';
import { marketplaceService } from '../services/marketplaceService';
import { authService } from '../services/authService';
import {
  FiMapPin,
  FiTruck,
  FiCreditCard,
  FiCheckCircle,
  FiShield,
  FiLock,
  FiCopy,
  FiExternalLink,
  FiCheck,
  FiUser,
  FiPhone,
  FiFileText,
  FiPlus,
  FiClock,
  FiShoppingBag,
  FiShoppingCart,
  FiTag,
  FiArrowLeft,
  FiZap,
  FiSmartphone,
  FiGlobe,
  FiPackage,
  FiAlertCircle,
  FiRefreshCw,
  FiX,
  FiAward,
  FiHeadphones,
  FiMaximize,
} from 'react-icons/fi';
import './Checkout.css';

// Danh sách cấu hình đơn vị vận chuyển (dễ dàng thêm/sửa thời gian hoặc giá tại đây)
const SHIPPING_OPTIONS = [
  {
    id: 'GHTK',
    name: 'Giao Hàng Tiết Kiệm',
    shortCode: 'GHTK',
    time: '1 - 2 ngày làm việc',
    price: 'Miễn phí',
    tag: 'Phổ biến',
  },
  {
    id: 'GHN',
    name: 'Giao Hàng Nhanh Express',
    shortCode: 'GHN',
    time: 'Giao nhanh 24h nội thành',
    price: 'Miễn phí',
    tag: 'Nhanh nhất',
  },
  {
    id: 'VTPOST',
    name: 'Viettel Post Bưu Chính',
    shortCode: 'VTP',
    time: '2 - 3 ngày toàn quốc',
    price: 'Miễn phí',
    tag: 'Ổn định',
  },
];

const Checkout = () => {
  const { groupedByShop, selectedGroupedByShop, selectedTotalPrice, totalPrice, clearCart } =
    useContext(CartContext);
  const location = useLocation();
  const navigate = useNavigate();

  // Xác định danh sách sản phẩm và tổng tiền hiện tại
  const checkoutShopBlocks = selectedGroupedByShop.length > 0 ? selectedGroupedByShop : groupedByShop;
  const currentTotal = selectedGroupedByShop.length > 0 ? selectedTotalPrice : totalPrice;

  // Lấy thông tin Voucher từ trang Giỏ hàng truyền sang
  const globalDiscount = Number(location.state?.globalDiscount || 0);
  const shopVouchers = location.state?.shopVouchers || {};
  const totalShopDiscounts =
    location.state?.totalShopDiscounts !== undefined
      ? Number(location.state.totalShopDiscounts)
      : Object.values(shopVouchers).reduce(
          (s, v) => s + (v?.discount || (typeof v === 'number' ? v : 0)),
          0
        );
  const totalSaved = globalDiscount + totalShopDiscounts;

  const loggedCustomer = authService.getCurrentCustomer();
  const isAuthenticated = authService.isCustomerAuthenticated();

  // Kiểm tra đăng nhập trước khi vào trang thanh toán
  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login', {
        replace: true,
        state: {
          from: location,
          message: 'Vui lòng đăng nhập tài khoản khách hàng để tiến hành mua hàng!',
        },
      });
    }
  }, [isAuthenticated, location, navigate]);

  // Danh sách các địa chỉ cũ đã giao trước đó từ localStorage
  const [savedAddresses] = useState(() => {
    try {
      const saved = localStorage.getItem(`customer_addresses_${loggedCustomer?.taiKhoan}`);
      if (saved) return JSON.parse(saved);
      if (loggedCustomer?.diaChi && loggedCustomer.diaChi.trim()) {
        return [
          {
            id: 'addr-default',
            hoTen: loggedCustomer.hoTen || loggedCustomer.taiKhoan,
            soDienThoai: loggedCustomer.soDienThoai || '',
            diaChi: loggedCustomer.diaChi.trim(),
            isDefault: true,
          },
        ];
      }
      return [];
    } catch {
      return [];
    }
  });

  // Chế độ nhập địa chỉ: 'PREVIOUS' (Chọn địa chỉ cũ) hoặc 'NEW' (Nhập mới)
  const [addressMode, setAddressMode] = useState(() => {
    try {
      const saved = localStorage.getItem(`customer_addresses_${loggedCustomer?.taiKhoan}`);
      const list = saved ? JSON.parse(saved) : [];
      return list.length > 0 || loggedCustomer?.diaChi ? 'PREVIOUS' : 'NEW';
    } catch {
      return 'NEW';
    }
  });

  const [saveNewAddressToBook, setSaveNewAddressToBook] = useState(true);
  const initialAddr = savedAddresses.find((a) => a.isDefault) || savedAddresses[0];

  const [customerInfo, setCustomerInfo] = useState({
    hoTen: initialAddr?.hoTen || loggedCustomer?.hoTen || '',
    soDienThoai: initialAddr?.soDienThoai || loggedCustomer?.soDienThoai || '',
    diaChiGiaoHang: initialAddr?.diaChi || loggedCustomer?.diaChi || '',
    ghiChu: '',
  });

  // Lưu địa chỉ mới vào sổ địa chỉ sau khi đặt hàng thành công
  const saveOrderAddressToHistory = () => {
    if (!loggedCustomer?.taiKhoan || !customerInfo.diaChiGiaoHang?.trim()) return;
    try {
      const addrText = customerInfo.diaChiGiaoHang.trim();
      const existing = JSON.parse(
        localStorage.getItem(`customer_addresses_${loggedCustomer.taiKhoan}`) || '[]'
      );
      const alreadyExists = existing.some(
        (a) => a.diaChi.trim().toLowerCase() === addrText.toLowerCase()
      );
      if (!alreadyExists && saveNewAddressToBook) {
        const newAddr = {
          id: 'addr-' + Date.now(),
          hoTen: customerInfo.hoTen.trim() || loggedCustomer.hoTen,
          soDienThoai: customerInfo.soDienThoai.trim() || loggedCustomer.soDienThoai,
          diaChi: addrText,
          isDefault: existing.length === 0,
          ngayTao: new Date().toLocaleDateString('vi-VN'),
        };
        const updatedList = [newAddr, ...existing];
        localStorage.setItem(
          `customer_addresses_${loggedCustomer.taiKhoan}`,
          JSON.stringify(updatedList)
        );
      }
      if (loggedCustomer) {
        const updatedCustomer = { ...loggedCustomer, diaChi: addrText };
        localStorage.setItem('customer_user', JSON.stringify(updatedCustomer));
        window.dispatchEvent(new Event('customer-user-updated'));
      }
    } catch (e) {
      console.warn('Lỗi lưu địa chỉ giao hàng:', e);
    }
  };

  // Trạng thái thanh toán & vận chuyển
  const [paymentMethod, setPaymentMethod] = useState('VIETQR'); // VIETQR, CTUT_PAY, MOMO, CRYPTO, COD
  const [shippingProvider, setShippingProvider] = useState('GHTK'); // GHTK, GHN, VTPOST
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [walletBalance, setWalletBalance] = useState(null);
  const [vietQrChecking, setVietQrChecking] = useState(false);
  const [vietQrHint, setVietQrHint] = useState('');

  // Trạng thái phản hồi khi người dùng bấm nút sao chép (Copy)
  const [copiedField, setCopiedField] = useState('');

  // Modal thanh toán VietQR / MoMo / Crypto
  const [paymentModal, setPaymentModal] = useState(null);
  const [cryptoTxHash, setCryptoTxHash] = useState('');

  // Lấy số dư Ví CTUT Pay khi tải trang
  useEffect(() => {
    if (!isAuthenticated) return;
    let active = true;
    marketplaceService
      .getMyWallet()
      .then((res) => {
        if (active) setWalletBalance(Number(res?.soDu || 0));
      })
      .catch(() => {
        if (active) setWalletBalance(0);
      });
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  const finalTotal = Math.max(0, currentTotal - globalDiscount - totalShopDiscounts);
  const totalItemCount = checkoutShopBlocks.reduce(
    (sum, shop) => sum + shop.items.reduce((s, i) => s + Number(i.quantity || 1), 0),
    0
  );

  // Hàm sao chép văn bản kèm hiệu ứng thông báo "Đã chép" trong 2 giây
  const handleCopyText = (text, fieldKey) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedField(fieldKey);
    setTimeout(() => setCopiedField(''), 2000);
  };

  // Xử lý sự kiện nhấn nút Đặt Hàng
  const handleSubmitOrder = async (e) => {
    e.preventDefault();
    if (!customerInfo.hoTen || !customerInfo.soDienThoai || !customerInfo.diaChiGiaoHang) {
      alert('Vui lòng điền đầy đủ thông tin giao hàng!');
      return;
    }

    if (paymentMethod === 'CTUT_PAY' && Number(walletBalance || 0) < finalTotal) {
      alert(
        `Số dư Ví CTUT Pay (${Number(walletBalance || 0).toLocaleString('vi-VN')} đ) không đủ để thanh toán đơn hàng (${Number(finalTotal).toLocaleString('vi-VN')} đ). Vui lòng nạp thêm tiền hoặc chọn phương thức khác!`
      );
      return;
    }

    setIsSubmitting(true);
    try {
      // 1. Chuẩn bị Payload Tách Đơn Hàng Đa Shop (Order Splitting)
      const payload = {
        nguoiDungId: loggedCustomer?.id || 101,
        hoTen: customerInfo.hoTen,
        diaChiGiaoHang: customerInfo.diaChiGiaoHang,
        soDienThoai: customerInfo.soDienThoai,
        phuongThucThanhToan: paymentMethod,
        maVoucherToanSan:
          globalDiscount > 0 ? location.state?.appliedVoucherCode || 'CTUT50K' : null,
        shopOrders: checkoutShopBlocks.map((shop) => ({
          cuaHangId: shop.cuaHangId,
          tenShop: shop.tenShop,
          maVoucherShop:
            shopVouchers[shop.cuaHangId]?.code ||
            (typeof shopVouchers[shop.cuaHangId] === 'string'
              ? shopVouchers[shop.cuaHangId]
              : null),
          donViVanChuyen: shippingProvider,
          danhSachHang: shop.items.map((item) => ({
            sanPhamId: item.sanPhamId,
            cuaHangId: shop.cuaHangId,
            maHangHoa: item.sku,
            tenHangHoaSnapshot: item.name,
            giaMuaSnapshot: item.price,
            soLuong: item.quantity,
          })),
        })),
      };

      // 2. Gọi API Tách Đơn sang order-service
      const orderRes = await marketplaceService.checkoutMultiShop(payload);
      const maGiaoDichGoc = orderRes.maGiaoDichGoc;

      // 2b. Thanh toán bằng Ví CTUT Pay
      if (paymentMethod === 'CTUT_PAY') {
        const walletTx = await marketplaceService.payOrderWithWallet({ maGiaoDichGoc });
        saveOrderAddressToHistory();
        clearCart();
        navigate('/order-success', {
          state: { orderData: orderRes, paymentMethod: 'CTUT_PAY', walletTx },
        });
        return;
      }

      // 3. Thanh toán Chuyển khoản VietQR hoặc MoMo
      if (paymentMethod === 'VIETQR' || paymentMethod === 'MOMO') {
        const payRes = await marketplaceService.createPayment({
          maGiaoDichGoc,
          phuongThuc: paymentMethod,
          soTien: finalTotal,
          thongTinDonHang: `DOAN ${maGiaoDichGoc.replace(/-/g, '')}`,
        });

        setVietQrHint('');
        setPaymentModal({
          isOpen: true,
          type: paymentMethod === 'VIETQR' ? 'VIETQR' : 'MOMO',
          qrCodeUrl: payRes.qrCodeUrl,
          payUrl: payRes.paymentUrl,
          momoOrderId: payRes.momoOrderId,
          accountNumber:
            payRes.accountNumber ||
            (paymentMethod === 'VIETQR' ? '1040414143' : '0971694448'),
          accountName:
            payRes.accountName ||
            (paymentMethod === 'VIETQR' ? 'TRUONG HOANG BAO' : 'Trương Hoàng Bảo'),
          transferContent:
            payRes.transferContent || `DOAN ${maGiaoDichGoc.replace(/-/g, '')}`,
          amount: finalTotal,
          maGiaoDichGoc,
          orderRes,
        });
        return;
      }

      // 4. Thanh toán Web3 Crypto
      if (paymentMethod === 'CRYPTO') {
        setPaymentModal({
          isOpen: true,
          type: 'CRYPTO',
          amount: finalTotal,
          cryptoAmount: (finalTotal / 25000).toFixed(2),
          maGiaoDichGoc,
          orderRes,
        });
        return;
      }

      // 5. COD: Hoàn tất đơn hàng trực tiếp
      saveOrderAddressToHistory();
      clearCart();
      navigate('/order-success', { state: { orderData: orderRes, paymentMethod: 'COD' } });
    } catch (err) {
      alert('Lỗi đặt hàng: ' + (err.response?.data?.message || err.message));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConfirmMoMoPaid = () => {
    saveOrderAddressToHistory();
    clearCart();
    navigate('/order-success', {
      state: {
        orderData: paymentModal.orderRes,
        paymentMethod: paymentModal.type || 'MOMO',
        momoOrderId: paymentModal.momoOrderId,
      },
    });
  };

  // Tự động theo dõi Webhook SePay/Casso mỗi 2 giây khi mở Modal VietQR
  useEffect(() => {
    if (!paymentModal?.isOpen || paymentModal.type !== 'VIETQR' || !paymentModal.maGiaoDichGoc) {
      return undefined;
    }
    const timer = setInterval(async () => {
      try {
        const statusRes = await marketplaceService.getPaymentStatus(paymentModal.maGiaoDichGoc);
        if (statusRes?.trangThai === 'SUCCESS') {
          saveOrderAddressToHistory();
          clearCart();
          navigate('/order-success', {
            state: {
              orderData: paymentModal.orderRes,
              paymentMethod: 'VIETQR',
              momoOrderId: paymentModal.momoOrderId,
            },
          });
        }
      } catch {
        // Tiếp tục polling khi webhook chưa tới
      }
    }, 2000);
    return () => clearInterval(timer);
  }, [paymentModal?.isOpen, paymentModal?.type, paymentModal?.maGiaoDichGoc]);

  const handleCheckVietQrNow = async () => {
    if (!paymentModal?.maGiaoDichGoc) return;
    setVietQrChecking(true);
    try {
      const statusRes = await marketplaceService.getPaymentStatus(paymentModal.maGiaoDichGoc);
      if (statusRes?.trangThai === 'SUCCESS') {
        handleConfirmMoMoPaid();
      } else {
        setVietQrHint(
          'Hệ thống chưa nhận được Webhook chuyển khoản. Vui lòng đợi 1–3 giây sau khi chuyển rồi thử lại.'
        );
      }
    } catch (err) {
      setVietQrHint(err.message || 'Không thể kiểm tra trạng thái thanh toán.');
    } finally {
      setVietQrChecking(false);
    }
  };

  const handleConfirmCryptoPaid = async () => {
    if (!cryptoTxHash.trim().startsWith('0x')) {
      alert('Vui lòng nhập TxHash hợp lệ bắt đầu bằng 0x!');
      return;
    }

    try {
      await marketplaceService.submitCryptoPayment({
        maGiaoDichGoc: paymentModal.maGiaoDichGoc,
        txHash: cryptoTxHash.trim(),
        walletAddress: '0x71C...B29',
        soTien: Number(paymentModal.cryptoAmount),
        tokenSymbol: 'USDT',
        chainId: 56,
      });

      saveOrderAddressToHistory();
      clearCart();
      navigate('/order-success', {
        state: {
          orderData: paymentModal.orderRes,
          paymentMethod: 'CRYPTO',
          txHash: cryptoTxHash,
        },
      });
    } catch (e) {
      alert('Lỗi xác thực TxHash: ' + e.message);
    }
  };

  // Trạng thái giỏ hàng trống được thiết kế lại đẹp mắt hơn
  if (checkoutShopBlocks.length === 0 && !paymentModal) {
    return (
      <div className="checkout-page">
        <div className="container checkout-container">
          <div className="empty-checkout-box">
            <div className="empty-checkout-icon">
              <FiShoppingBag />
            </div>
            <h3>Chưa có sản phẩm nào để thanh toán</h3>
            <p>
              Giỏ hàng của bạn hiện đang trống hoặc chưa có sản phẩm nào được chọn. Hãy quay lại giỏ
              hàng để chọn sản phẩm nhé.
            </p>
            <Link to="/cart" className="btn-back-to-cart-primary">
              <FiArrowLeft /> Quay Lại Giỏ Hàng
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="checkout-page">
      <div className="container checkout-container">
        {/* ================= THANH ĐIỀU HƯỚNG & TIẾN TRÌNH 3 BƯỚC ================= */}
        <div className="checkout-topbar">
          <div className="checkout-title-wrap">
            <Link to="/cart" className="checkout-back-link">
              <FiArrowLeft /> Quay lại giỏ hàng
            </Link>
            <h2>Thanh Toán Đơn Hàng</h2>
          </div>

          {/* Stepper 3 bước chuẩn thương mại điện tử */}
          <div className="checkout-stepper" aria-label="Tiến trình đặt hàng">
            <div className="step-item completed">
              <span className="step-circle">
                <FiCheck />
              </span>
              <span className="step-label">Giỏ hàng</span>
            </div>
            <div className="step-line completed" />
            <div className="step-item active">
              <span className="step-circle">2</span>
              <span className="step-label">Thanh toán</span>
            </div>
            <div className="step-line" />
            <div className="step-item">
              <span className="step-circle">3</span>
              <span className="step-label">Hoàn tất</span>
            </div>
          </div>

          <div className="secure-checkout-tag">
            <FiLock />
            <span>Bảo Mật SSL 256-Bit</span>
          </div>
        </div>

        <form onSubmit={handleSubmitOrder} className="checkout-grid">
          {/* ================= CỘT TRÁI: THÔNG TIN GIAO HÀNG, VẬN CHUYỂN & THANH TOÁN ================= */}
          <div className="checkout-main-column">
            {/* KHỐI 01: ĐỊA CHỈ NHẬN HÀNG */}
            <section className="checkout-card">
              <div className="card-header-line">
                <div className="card-icon-box icon-orange">
                  <FiMapPin />
                </div>
                <div className="card-header-text">
                  <div className="card-title-row">
                    <span className="step-tag">Bước 01</span>
                    <h3>Thông Tin Giao Hàng & Nhận Hàng</h3>
                  </div>
                  <p className="checkout-card-sub">
                    Chọn nhanh từ địa chỉ đã lưu hoặc nhập địa chỉ mới cho đơn hàng này.
                  </p>
                </div>
              </div>

              {/* Thanh chuyển đổi kiểu Segmented Control */}
              {savedAddresses.length > 0 && (
                <div className="address-mode-switcher">
                  <button
                    type="button"
                    className={`mode-switch-btn ${addressMode === 'PREVIOUS' ? 'active' : ''}`}
                    onClick={() => {
                      setAddressMode('PREVIOUS');
                      if (initialAddr) {
                        setCustomerInfo((prev) => ({
                          ...prev,
                          hoTen: initialAddr.hoTen || prev.hoTen,
                          soDienThoai: initialAddr.soDienThoai || prev.soDienThoai,
                          diaChiGiaoHang: initialAddr.diaChi || prev.diaChiGiaoHang,
                        }));
                      }
                    }}
                  >
                    <FiClock />
                    <span>Địa chỉ đã lưu</span>
                    <span className="mode-count-badge">{savedAddresses.length}</span>
                  </button>

                  <button
                    type="button"
                    className={`mode-switch-btn ${addressMode === 'NEW' ? 'active' : ''}`}
                    onClick={() => {
                      setAddressMode('NEW');
                      setCustomerInfo((prev) => ({ ...prev, diaChiGiaoHang: '' }));
                    }}
                  >
                    <FiPlus />
                    <span>Giao đến địa chỉ mới</span>
                  </button>
                </div>
              )}

              {/* Chế độ 1: Chọn địa chỉ cũ đã lưu */}
              {addressMode === 'PREVIOUS' && savedAddresses.length > 0 ? (
                <div className="saved-addresses-grid">
                  {savedAddresses.map((addr) => {
                    const isSelected =
                      customerInfo.diaChiGiaoHang.trim() === addr.diaChi.trim();
                    return (
                      <div
                        key={addr.id}
                        className={`address-option-card ${isSelected ? 'active' : ''}`}
                        onClick={() =>
                          setCustomerInfo((prev) => ({
                            ...prev,
                            hoTen: addr.hoTen || prev.hoTen,
                            soDienThoai: addr.soDienThoai || prev.soDienThoai,
                            diaChiGiaoHang: addr.diaChi,
                          }))
                        }
                      >
                        <div className="custom-radio-circle">
                          {isSelected && <span className="custom-radio-dot" />}
                        </div>

                        <div className="address-card-content">
                          <div className="address-card-top">
                            <div className="address-person">
                              <FiUser className="mini-icon" />
                              <strong>{addr.hoTen || customerInfo.hoTen}</strong>
                              <span className="address-divider">•</span>
                              <FiPhone className="mini-icon" />
                              <span className="address-phone">
                                {addr.soDienThoai || customerInfo.soDienThoai}
                              </span>
                            </div>

                            <div className="address-badges">
                              {addr.isDefault && (
                                <span className="addr-pill pill-default">
                                  <FiCheck /> Mặc định
                                </span>
                              )}
                              {isSelected && !addr.isDefault && (
                                <span className="addr-pill pill-selected">Đang chọn</span>
                              )}
                            </div>
                          </div>

                          <p className="address-full-line">
                            <FiMapPin className="mini-icon" />
                            <span>{addr.diaChi}</span>
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                /* Chế độ 2: Nhập địa chỉ mới với Input có Icon dẫn hướng */
                <div className="new-address-form">
                  <div className="form-grid-2">
                    <div className="form-group">
                      <label>
                        Họ và tên người nhận <span className="req">*</span>
                      </label>
                      <div className="input-with-icon">
                        <FiUser className="input-lead-icon" />
                        <input
                          type="text"
                          required
                          placeholder="Ví dụ: Trương Hoàng Bảo"
                          value={customerInfo.hoTen}
                          onChange={(e) =>
                            setCustomerInfo({ ...customerInfo, hoTen: e.target.value })
                          }
                        />
                      </div>
                    </div>

                    <div className="form-group">
                      <label>
                        Số điện thoại nhận hàng <span className="req">*</span>
                      </label>
                      <div className="input-with-icon">
                        <FiPhone className="input-lead-icon" />
                        <input
                          type="tel"
                          required
                          placeholder="Ví dụ: 0971694448"
                          value={customerInfo.soDienThoai}
                          onChange={(e) =>
                            setCustomerInfo({ ...customerInfo, soDienThoai: e.target.value })
                          }
                        />
                      </div>
                    </div>
                  </div>

                  <div className="form-group">
                    <label>
                      Địa chỉ nhận hàng chi tiết <span className="req">*</span>
                    </label>
                    <div className="input-with-icon">
                      <FiMapPin className="input-lead-icon" />
                      <input
                        type="text"
                        required
                        placeholder="Ví dụ: Số 256 Nguyễn Văn Cừ, P. An Hòa, Q. Ninh Kiều, TP. Cần Thơ"
                        value={customerInfo.diaChiGiaoHang}
                        onChange={(e) =>
                          setCustomerInfo({ ...customerInfo, diaChiGiaoHang: e.target.value })
                        }
                      />
                    </div>
                  </div>

                  <label className="custom-checkbox-row">
                    <input
                      type="checkbox"
                      checked={saveNewAddressToBook}
                      onChange={(e) => setSaveNewAddressToBook(e.target.checked)}
                    />
                    <span>Lưu địa chỉ này vào sổ địa chỉ để sử dụng cho các lần mua sắm sau</span>
                  </label>
                </div>
              )}

              {/* Ô ghi chú cho shop */}
              <div className="form-group note-group">
                <label>Ghi chú cho người bán / shipper (tùy chọn)</label>
                <div className="input-with-icon">
                  <FiFileText className="input-lead-icon" />
                  <input
                    type="text"
                    placeholder="Ví dụ: Giao giờ hành chính, gọi điện trước 15 phút khi đến..."
                    value={customerInfo.ghiChu}
                    onChange={(e) =>
                      setCustomerInfo({ ...customerInfo, ghiChu: e.target.value })
                    }
                  />
                </div>
              </div>
            </section>

            {/* KHỐI 02: ĐƠN VỊ VẬN CHUYỂN */}
            <section className="checkout-card">
              <div className="card-header-line">
                <div className="card-icon-box icon-blue">
                  <FiTruck />
                </div>
                <div className="card-header-text">
                  <div className="card-title-row">
                    <span className="step-tag">Bước 02</span>
                    <h3>Đơn Vị Giao Vận Điều Phối</h3>
                  </div>
                  <p className="checkout-card-sub">
                    Hệ thống tự động điều phối đơn vị vận chuyển tối ưu cho từng gian hàng.
                  </p>
                </div>
              </div>

              <div className="shipping-options-grid">
                {SHIPPING_OPTIONS.map((s) => {
                  const isActive = shippingProvider === s.id;
                  return (
                    <label
                      key={s.id}
                      className={`shipping-option-card ${isActive ? 'active' : ''}`}
                    >
                      <input
                        type="radio"
                        name="shippingProvider"
                        value={s.id}
                        checked={isActive}
                        onChange={() => setShippingProvider(s.id)}
                        className="sr-only-radio"
                      />

                      <div className="shipping-card-top">
                        <div className="shipping-code-badge">
                          <FiTruck />
                          <span>{s.shortCode}</span>
                        </div>
                        <span className="shipping-free-pill">{s.price}</span>
                      </div>

                      <div className="shipping-info">
                        <strong>{s.name}</strong>
                        <span className="shipping-time-line">
                          <FiClock /> {s.time}
                        </span>
                      </div>

                      <div className="shipping-card-footer">
                        <span className="shipping-feature-tag">{s.tag}</span>
                        <span className={`shipping-check-mark ${isActive ? 'checked' : ''}`}>
                          <FiCheck />
                        </span>
                      </div>
                    </label>
                  );
                })}
              </div>
            </section>

            {/* KHỐI 03: PHƯƠNG THỨC THANH TOÁN */}
            <section className="checkout-card">
              <div className="card-header-line">
                <div className="card-icon-box icon-emerald">
                  <FiCreditCard />
                </div>
                <div className="card-header-text">
                  <div className="card-title-row">
                    <span className="step-tag">Bước 03</span>
                    <h3>Phương Thức Thanh Toán</h3>
                  </div>
                  <p className="checkout-card-sub">
                    Mọi giao dịch đều được mã hóa đầu cuối và đối soát tự động theo thời gian thực.
                  </p>
                </div>
              </div>

              <div className="payment-options-grid">
                {/* 1. VietQR */}
                <label
                  className={`payment-option-card ${paymentMethod === 'VIETQR' ? 'active' : ''}`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="VIETQR"
                    checked={paymentMethod === 'VIETQR'}
                    onChange={() => setPaymentMethod('VIETQR')}
                    className="sr-only-radio"
                  />
                  <div className="custom-radio-circle">
                    {paymentMethod === 'VIETQR' && <span className="custom-radio-dot" />}
                  </div>
                  <div className="payment-badge vietqr-badge">
                    <FiMaximize className="badge-icon" />
                    <span>VietQR</span>
                  </div>
                  <div className="payment-info">
                    <div className="payment-title-line">
                      <strong>Chuyển Khoản Ngân Hàng VietQR</strong>
                      <span className="pay-tag tag-recommend">
                        <FiZap /> Khuyên dùng • 1–3s
                      </span>
                    </div>
                    <p>
                      Quét QR Vietcombank miễn phí qua SePay/Casso, tự động xác nhận đơn ngay khi
                      nhận tiền.
                    </p>
                  </div>
                </label>

                {/* 2. Ví CTUT Pay */}
                <label
                  className={`payment-option-card ${paymentMethod === 'CTUT_PAY' ? 'active' : ''}`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="CTUT_PAY"
                    checked={paymentMethod === 'CTUT_PAY'}
                    onChange={() => setPaymentMethod('CTUT_PAY')}
                    className="sr-only-radio"
                  />
                  <div className="custom-radio-circle">
                    {paymentMethod === 'CTUT_PAY' && <span className="custom-radio-dot" />}
                  </div>
                  <div className="payment-badge ctutpay-badge">
                    <FiShield className="badge-icon" />
                    <span>CTUT Pay</span>
                  </div>
                  <div className="payment-info">
                    <div className="payment-title-line">
                      <strong>Ví CTUT Pay (Tiền Thật)</strong>
                      <span className="wallet-balance-pill">
                        Số dư:{' '}
                        {walletBalance === null
                          ? 'Đang tải...'
                          : `${Number(walletBalance).toLocaleString('vi-VN')} đ`}
                      </span>
                    </div>
                    {walletBalance !== null && walletBalance < finalTotal ? (
                      <p className="wallet-insufficient-hint">
                        <FiAlertCircle /> Số dư chưa đủ (cần{' '}
                        {Number(finalTotal).toLocaleString('vi-VN')} đ).{' '}
                        <Link
                          to="/profile"
                          state={{ activeTab: 'wallet' }}
                          onClick={(e) => e.stopPropagation()}
                        >
                          Nạp tiền ngay <FiExternalLink />
                        </Link>
                      </p>
                    ) : (
                      <p>Thanh toán trực tiếp từ số dư ví thật, xác nhận đơn hàng tức thì.</p>
                    )}
                  </div>
                </label>

                {/* 3. MoMo QR */}
                <label
                  className={`payment-option-card ${paymentMethod === 'MOMO' ? 'active' : ''}`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="MOMO"
                    checked={paymentMethod === 'MOMO'}
                    onChange={() => setPaymentMethod('MOMO')}
                    className="sr-only-radio"
                  />
                  <div className="custom-radio-circle">
                    {paymentMethod === 'MOMO' && <span className="custom-radio-dot" />}
                  </div>
                  <div className="payment-badge momo-badge">
                    <FiSmartphone className="badge-icon" />
                    <span>MoMo</span>
                  </div>
                  <div className="payment-info">
                    <div className="payment-title-line">
                      <strong>Ví Điện Tử MoMo / Quét Mã QR</strong>
                    </div>
                    <p>Quét mã QR nhanh chóng bằng ứng dụng MoMo hoặc Mobile Banking bất kỳ.</p>
                  </div>
                </label>

                {/* 4. Web3 Crypto */}
                <label
                  className={`payment-option-card ${paymentMethod === 'CRYPTO' ? 'active' : ''}`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="CRYPTO"
                    checked={paymentMethod === 'CRYPTO'}
                    onChange={() => setPaymentMethod('CRYPTO')}
                    className="sr-only-radio"
                  />
                  <div className="custom-radio-circle">
                    {paymentMethod === 'CRYPTO' && <span className="custom-radio-dot" />}
                  </div>
                  <div className="payment-badge crypto-badge">
                    <FiGlobe className="badge-icon" />
                    <span>Web3</span>
                  </div>
                  <div className="payment-info">
                    <div className="payment-title-line">
                      <strong>Thanh Toán On-Chain Crypto (USDT)</strong>
                      <span className="pay-tag tag-web3">BSC / ERC20</span>
                    </div>
                    <p>Chuyển khoản USDT qua mạng Blockchain, xác thực tự động bằng mã TxHash.</p>
                  </div>
                </label>

                {/* 5. COD */}
                <label
                  className={`payment-option-card ${paymentMethod === 'COD' ? 'active' : ''}`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="COD"
                    checked={paymentMethod === 'COD'}
                    onChange={() => setPaymentMethod('COD')}
                    className="sr-only-radio"
                  />
                  <div className="custom-radio-circle">
                    {paymentMethod === 'COD' && <span className="custom-radio-dot" />}
                  </div>
                  <div className="payment-badge cod-badge">
                    <FiPackage className="badge-icon" />
                    <span>COD</span>
                  </div>
                  <div className="payment-info">
                    <div className="payment-title-line">
                      <strong>Thanh Toán Khi Nhận Hàng (COD)</strong>
                    </div>
                    <p>Kiểm tra kiện hàng và thanh toán tiền mặt trực tiếp cho nhân viên giao vận.</p>
                  </div>
                </label>
              </div>
            </section>
          </div>

          {/* ================= CỘT PHẢI: HÓA ĐƠN TÓM TẮT ĐƠN HÀNG (STICKY) ================= */}
          <aside className="checkout-summary-column">
            <div className="checkout-summary-card">
              <div className="summary-card-header">
                <div className="summary-title-group">
                  <FiShoppingBag className="summary-head-icon" />
                  <h3>Tóm Tắt Đơn Hàng</h3>
                </div>
                <span className="summary-count-pill">
                  {checkoutShopBlocks.length} shop • {totalItemCount} sản phẩm
                </span>
              </div>

              {/* Danh sách kiện hàng theo từng gian hàng */}
              <div className="checkout-shops-review">
                {checkoutShopBlocks.map((shop) => (
                  <div key={shop.cuaHangId} className="review-shop-item">
                    <div className="review-shop-header">
                      <div className="review-shop-name">
                        <FiShoppingBag className="shop-mini-icon" />
                        <span>{shop.tenShop}</span>
                      </div>
                      {shopVouchers[shop.cuaHangId] && (
                        <span className="review-shop-vc-badge">
                          <FiTag />
                          {shopVouchers[shop.cuaHangId].code || shopVouchers[shop.cuaHangId]}
                        </span>
                      )}
                    </div>

                    <ul className="review-items-list">
                      {shop.items.map((item) => (
                        <li key={item.sku}>
                          <div className="review-item-left">
                            <span className="item-qty-pill">x{item.quantity}</span>
                            <span className="item-name-text" title={item.name}>
                              {item.name}
                            </span>
                          </div>
                          <span className="item-price-text">
                            {Number(item.price * item.quantity).toLocaleString('vi-VN')} đ
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              {/* Thông báo số tiền tiết kiệm nếu có áp mã giảm giá */}
              {totalSaved > 0 && (
                <div className="savings-highlight-banner">
                  <FiTag />
                  <span>
                    Bạn tiết kiệm được{' '}
                    <strong>{Number(totalSaved).toLocaleString('vi-VN')} đ</strong> cho đơn hàng
                    này!
                  </span>
                </div>
              )}

              {/* Chi tiết cộng dồn tiền hàng & giảm giá */}
              <div className="summary-breakdown">
                <div className="breakdown-row">
                  <span>Tạm tính ({totalItemCount} sản phẩm)</span>
                  <span>{Number(currentTotal).toLocaleString('vi-VN')} đ</span>
                </div>

                {globalDiscount > 0 && (
                  <div className="breakdown-row discount">
                    <span>
                      <FiTag /> Voucher sàn{' '}
                      {location.state?.appliedVoucherCode
                        ? `(${location.state.appliedVoucherCode})`
                        : ''}
                    </span>
                    <span>-{Number(globalDiscount).toLocaleString('vi-VN')} đ</span>
                  </div>
                )}

                {totalShopDiscounts > 0 && (
                  <div className="breakdown-row discount">
                    <span>
                      <FiTag /> Voucher các gian hàng
                    </span>
                    <span>-{Number(totalShopDiscounts).toLocaleString('vi-VN')} đ</span>
                  </div>
                )}

                <div className="breakdown-row">
                  <span>Phí vận chuyển ({shippingProvider})</span>
                  <span className="free-ship-text">MIỄN PHÍ</span>
                </div>

                <div className="summary-divider" />

                <div className="breakdown-row total">
                  <div className="total-label-stack">
                    <span>Tổng Thanh Toán</span>
                    <small>Đã bao gồm VAT (nếu có)</small>
                  </div>
                  <span className="total-highlight">
                    {Number(finalTotal).toLocaleString('vi-VN')} đ
                  </span>
                </div>
              </div>

              {/* Nút Xác Nhận Đặt Hàng */}
              <button
                type="submit"
                className="btn-submit-order"
                disabled={isSubmitting}
              >
                {isSubmitting ? (
                  <>
                    <FiRefreshCw className="spin-icon" />
                    <span>Đang xử lý đơn hàng...</span>
                  </>
                ) : (
                  <>
                    {/* Đổi từ <FiLock /> sang <FiShoppingCart /> (hoặc <FiShoppingBag /> / <FiCreditCard />) */}
                    <FiShoppingCart className="btn-order-icon" />
                    <span>
                      Xác Nhận Đặt Hàng 
                    </span>
                  </>
                )}
              </button>

              {/* Cụm 3 Cam Kết Tin Cậy (Trust Badges) */}
              <div className="checkout-trust-badges">
                <div className="trust-item">
                  <FiShield />
                  <span>Bảo vệ người mua 100%</span>
                </div>
                <div className="trust-item">
                  <FiAward />
                  <span>Chính hãng đảm bảo</span>
                </div>
                <div className="trust-item">
                  <FiHeadphones />
                  <span>Hỗ trợ 24/7</span>
                </div>
              </div>

              <p className="terms-agree">
                Nhấn "Đặt Hàng Ngay" đồng nghĩa bạn đồng ý với Điều khoản dịch vụ và chính sách phân
                phối đa gian hàng của CTUT Marketplace.
              </p>
            </div>
          </aside>
        </form>
      </div>

      {/* ================= MODAL THANH TOÁN VIETQR / MOMO ================= */}
      {paymentModal?.isOpen &&
        (paymentModal.type === 'VIETQR' || paymentModal.type === 'MOMO') && (
          <div className="modal-overlay">
            <div className="payment-modal-card">
              <button
                type="button"
                className="modal-close-btn"
                aria-label="Đóng hộp thoại"
                onClick={() => setPaymentModal(null)}
              >
                <FiX />
              </button>

              <div className="modal-header">
                <div
                  className={`modal-brand-pill ${
                    paymentModal.type === 'VIETQR' ? 'pill-vietqr' : 'pill-momo'
                  }`}
                >
                  {paymentModal.type === 'VIETQR' ? <FiMaximize /> : <FiSmartphone />}
                  <span>{paymentModal.type === 'VIETQR' ? 'VietQR Auto' : 'MoMo Wallet'}</span>
                </div>
                <h4>
                  {paymentModal.type === 'VIETQR'
                    ? 'Quét Mã VietQR Chuyển Khoản'
                    : 'Quét Mã Thanh Toán MoMo'}
                </h4>
              </div>

              {/* Khung QR có viền góc scanner hiện đại */}
              <div className="qr-container">
                <div className="qr-frame">
                  <img src={paymentModal.qrCodeUrl} alt="Mã QR Thanh Toán" className="qr-image" />
                </div>
                <p className="qr-instruction">
                  Mở <strong>App Ngân Hàng</strong> (VCB, MBBank, ACB, TPBank...) hoặc{' '}
                  <strong>MoMo</strong> quét mã QR để điền sẵn số tiền & nội dung.
                </p>
              </div>

              {/* Bảng thông tin chuyển khoản có nút Copy thông minh */}
              <div className="transfer-info-box">
                <div className="t-row">
                  <span>
                    {paymentModal.type === 'VIETQR' ? 'Số tài khoản VCB' : 'Số điện thoại MoMo'}
                  </span>
                  <div className="t-value-copy">
                    <strong>{paymentModal.accountNumber}</strong>
                    <button
                      type="button"
                      className={`btn-copy-mini ${copiedField === 'account' ? 'copied' : ''}`}
                      onClick={() => handleCopyText(paymentModal.accountNumber, 'account')}
                    >
                      {copiedField === 'account' ? (
                        <>
                          <FiCheck /> Đã chép
                        </>
                      ) : (
                        <>
                          <FiCopy /> Chép
                        </>
                      )}
                    </button>
                  </div>
                </div>

                <div className="t-row">
                  <span>Chủ tài khoản</span>
                  <strong>{paymentModal.accountName}</strong>
                </div>

                <div className="t-row">
                  <span>Số tiền thanh toán</span>
                  <strong className="amount-highlight">
                    {Number(paymentModal.amount).toLocaleString('vi-VN')} đ
                  </strong>
                </div>

                <div className="t-row">
                  <span>Nội dung CK bắt buộc</span>
                  <div className="t-value-copy">
                    <strong className="code-highlight">
                      {paymentModal.transferContent || paymentModal.maGiaoDichGoc}
                    </strong>
                    <button
                      type="button"
                      className={`btn-copy-mini ${copiedField === 'content' ? 'copied' : ''}`}
                      onClick={() =>
                        handleCopyText(
                          paymentModal.transferContent || paymentModal.maGiaoDichGoc,
                          'content'
                        )
                      }
                    >
                      {copiedField === 'content' ? (
                        <>
                          <FiCheck /> Đã chép
                        </>
                      ) : (
                        <>
                          <FiCopy /> Chép
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>

              {/* Thanh trạng thái lắng nghe Webhook sống động */}
              {paymentModal.type === 'VIETQR' && (
                <div className="vietqr-live-status">
                  <div className="live-status-head">
                    <span className="live-pulse-dot" />
                    <span>
                      Đang tự động đối soát Webhook SePay/Casso mỗi 2 giây — xác nhận sau 1–3s
                    </span>
                  </div>
                  {vietQrHint && (
                    <div className="vietqr-hint-line">
                      <FiAlertCircle />
                      <span>{vietQrHint}</span>
                    </div>
                  )}
                </div>
              )}

              <div className="modal-actions">
                {paymentModal.type === 'VIETQR' ? (
                  <button
                    type="button"
                    className="btn-confirm-paid"
                    disabled={vietQrChecking}
                    onClick={handleCheckVietQrNow}
                  >
                    {vietQrChecking ? (
                      <>
                        <FiRefreshCw className="spin-icon" /> Đang kiểm tra giao dịch...
                      </>
                    ) : (
                      <>
                        <FiCheckCircle /> Kiểm Tra Đã Nhận Tiền Chưa
                      </>
                    )}
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      className="btn-confirm-paid"
                      onClick={handleConfirmMoMoPaid}
                    >
                      <FiCheckCircle /> Tôi Đã Chuyển Tiền / Hoàn Tất
                    </button>
                    <a
                      href={paymentModal.payUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="btn-open-momo-link"
                    >
                      Mở Cổng Thanh Toán MoMo <FiExternalLink />
                    </a>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

      {/* ================= MODAL THANH TOÁN WEB3 CRYPTO ================= */}
      {paymentModal?.isOpen && paymentModal.type === 'CRYPTO' && (
        <div className="modal-overlay">
          <div className="payment-modal-card">
            <button
              type="button"
              className="modal-close-btn"
              aria-label="Đóng hộp thoại"
              onClick={() => setPaymentModal(null)}
            >
              <FiX />
            </button>

            <div className="modal-header">
              <div className="modal-brand-pill pill-crypto">
                <FiGlobe />
                <span>Web3 On-Chain</span>
              </div>
              <h4>Thanh Toán Crypto (USDT)</h4>
            </div>

            <div className="crypto-details-box">
              <p>Chuyển chính xác số USDT (mạng BEP20 / ERC20) đến địa chỉ ví hệ thống:</p>
              <div className="wallet-address-box">
                <code>0x71C2d389F82935D62aA01684305DAbA94B85aB29</code>
                <button
                  type="button"
                  className={`btn-copy-mini ${copiedField === 'wallet' ? 'copied' : ''}`}
                  onClick={() =>
                    handleCopyText('0x71C2d389F82935D62aA01684305DAbA94B85aB29', 'wallet')
                  }
                >
                  {copiedField === 'wallet' ? <FiCheck /> : <FiCopy />}
                </button>
              </div>
              <div className="crypto-amount-box">
                <span>Số tiền quy đổi:</span>
                <strong>{paymentModal.cryptoAmount} USDT</strong>
              </div>
            </div>

            <div className="form-group txhash-group">
              <label>
                Nhập mã giao dịch Blockchain (TxHash) sau khi chuyển <span className="req">*</span>
              </label>
              <div className="input-with-icon">
                <FiShield className="input-lead-icon" />
                <input
                  type="text"
                  placeholder="0x4b78c92a..."
                  value={cryptoTxHash}
                  onChange={(e) => setCryptoTxHash(e.target.value)}
                />
              </div>
            </div>

            <div className="modal-actions">
              <button
                type="button"
                className="btn-confirm-paid"
                onClick={handleConfirmCryptoPaid}
              >
                <FiCheckCircle /> Xác Nhận Giao Dịch Web3
              </button>
              <button
                type="button"
                className="btn-cancel-modal"
                onClick={() => setPaymentModal(null)}
              >
                Hủy & Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Checkout;