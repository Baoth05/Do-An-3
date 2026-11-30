// src/pages/CustomerProfile.jsx
import React, { useState, useEffect } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';
import { authService } from '../services/authService';
import { marketplaceService } from '../services/marketplaceService';
import {
  formatDateInput,
  formatDateTimeVN,
  getWalletTxBadgeMeta,
  getWalletTxTitle,
  isCreditWalletTx,
} from '../utils/walletFormatters';
import {
  FiUser, FiCreditCard, FiPackage, FiTag, FiMessageSquare,
  FiShield, FiEdit3, FiLock, FiCheckCircle, FiClock, FiPlusCircle,
  FiSend, FiShoppingBag, FiTruck, FiAlertCircle, FiArrowRight, FiCopy, FiDollarSign, FiTrash2,
  FiBox, FiFileText, FiSettings, FiPhone, FiMapPin, FiMail, FiPlus, FiCheck, FiX, FiLogOut,
  FiBell, FiHeart, FiEye, FiRefreshCw, FiArrowUpRight, FiArrowDownLeft, FiAward, FiCalendar, FiExternalLink
} from 'react-icons/fi';
import './CustomerProfile.css';

const DEFAULT_STORES_CHAT = [
  {
    id: 1,
    name: 'Apple Store Chính Hãng CTUT',
    avatar: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=120',
    status: 'Trực tuyến 24/7',
    introMsg: '👋 Chào bạn! Cảm ơn bạn đã quan tâm đến Apple Store CTUT. Chúng mình có thể tư vấn dòng iPhone, iPad, Mac hay phụ kiện chính hãng nào cho bạn?'
  },
  {
    id: 2,
    name: 'CTUT Gaming & Gear Hub',
    avatar: 'https://images.unsplash.com/photo-1587202372775-e229f172b9d7?w=120',
    status: 'Phản hồi trong 5 phút',
    introMsg: '🎮 Xin chào game thủ! Bạn cần tư vấn cấu hình VGA RTX, linh kiện PC Master Catalog hay phụ kiện Gaming Gear?'
  },
  {
    id: 3,
    name: 'ASUS ROG Official Store',
    avatar: 'https://images.unsplash.com/photo-1603302576837-37561b2e2302?w=120',
    status: 'Trực tuyến',
    introMsg: '⚡ Chào bạn! ASUS ROG Store CTUT cam kết bảo hành 1 đổi 1 trong 30 ngày tại Kho Tổng. Bạn muốn kiểm tra tồn kho mã laptop hay mainboard nào?'
  },
  {
    id: 0,
    name: '🤖 Trợ Lý AI Toàn Sàn (Hỗ Trợ Khẩn)',
    avatar: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=120',
    status: 'AI Tự Động 24/7',
    introMsg: 'Xin chào! Mình là Trợ lý AI toàn sàn CTUT Gear, hỗ trợ tra cứu đơn hàng, giải quyết khiếu nại bưu tá và chính sách bảo hành.'
  }
];

const QUICK_CHAT_PROMPTS = [
  'Shop ơi sản phẩm này còn hàng sẵn trong kho không?',
  'Bao lâu shop soạn hàng và bàn giao cho bưu tá ạ?',
  'Sản phẩm này có được bảo hành 1 đổi 1 chính hãng không?',
  'Shop có mã giảm giá riêng độc quyền nào cho mình xin với!'
];

const ORDER_STATUS_META = {
  PENDING: { label: 'Chờ xác nhận', cls: 'pending' },
  CONFIRMED: { label: 'Đã tiếp nhận', cls: 'confirmed' },
  SHIPPING: { label: 'Đang vận chuyển', cls: 'delivering' },
  DELIVERING: { label: 'Đang vận chuyển', cls: 'delivering' },
  COMPLETED: { label: 'Đã giao thành công', cls: 'completed' },
  CANCELLED: { label: 'Đã hủy', cls: 'cancelled' },
  CANCELLED_PAYMENT_FAILED: { label: 'Hủy do lỗi thanh toán', cls: 'cancelled' },
};

const getOrderAmount = (ord) => Number(ord?.tongThanhToan ?? ord?.tongTienThanhToan ?? ord?.tongTien ?? 0);

const getOrderStatusCode = (ord) => ord?.trangThaiDonHang || ord?.trangThai || 'PENDING';

const getOrderStatusMeta = (ord) => {
  const code = getOrderStatusCode(ord);
  if (code === 'CONFIRMED' && (ord?.trangThaiGiaoHang === 'DELIVERING' || ord?.trangThaiGiaoHang === 'SHIPPING')) {
    return ORDER_STATUS_META.DELIVERING;
  }
  return ORDER_STATUS_META[code] || { label: code, cls: 'pending' };
};

const resolveOrderShopName = (ord, storesById) =>
  ord?.tenShop || storesById[Number(ord?.cuaHangId)] || `Gian hàng #${ord?.cuaHangId || ord?.khoHangId || '?'}`;

const CustomerProfile = () => {
  const navigate = useNavigate();
  const location = useLocation();

  const [customer, setCustomer] = useState(() => authService.getCurrentCustomer());
  const [activeTab, setActiveTab] = useState(location.state?.activeTab || 'info');
  const [toastMsg, setToastMsg] = useState('');

  // 1. Hồ sơ đầy đủ đồng bộ từ identity-service
  const [profileForm, setProfileForm] = useState({
    hoTen: customer?.hoTen || '',
    email: customer?.email || '',
    soDienThoai: customer?.soDienThoai || '',
    diaChi: customer?.diaChi || '',
    gioiTinh: customer?.gioiTinh || '',
    ngaySinh: customer?.ngaySinh || '',
    anhDaiDien: customer?.anhDaiDien || ''
  });

  // Đổi mật khẩu (nằm ở tab Bảo mật)
  const [passwordForm, setPasswordForm] = useState({
    matKhauCu: '',
    matKhauMoi: '',
    xacNhanMatKhau: ''
  });

  // Quản lý Sổ Địa Chỉ & Lịch Sử Địa Chỉ Đã Giao Hàng
  const [savedAddresses, setSavedAddresses] = useState(() => {
    try {
      const saved = localStorage.getItem(`customer_addresses_${customer?.taiKhoan}`);
      if (saved) return JSON.parse(saved);
      if (customer?.diaChi && customer.diaChi.trim()) {
        const initial = [
          {
            id: 'addr-default',
            hoTen: customer.hoTen || customer.taiKhoan,
            soDienThoai: customer.soDienThoai || '',
            diaChi: customer.diaChi.trim(),
            isDefault: true,
            ngayTao: 'Địa chỉ ban đầu'
          }
        ];
        localStorage.setItem(`customer_addresses_${customer?.taiKhoan}`, JSON.stringify(initial));
        return initial;
      }
      return [];
    } catch {
      return [];
    }
  });

  const [showAddAddrModal, setShowAddAddrModal] = useState(false);
  const [newAddrForm, setNewAddrForm] = useState({
    hoTen: customer?.hoTen || '',
    soDienThoai: customer?.soDienThoai || '',
    diaChi: '',
    isDefault: false
  });

  // 2. Ví Tiền Thật CTUT Pay (đồng bộ payment-service)
  const [walletData, setWalletData] = useState({
    soDu: 0,
    trangThai: 'ACTIVE',
    receiverBankName: 'Vietcombank (VCB)',
    receiverBankBin: '970436',
    receiverAccountNumber: '1040414143',
    receiverAccountName: 'TRUONG HOANG BAO',
    momoAccountNumber: '0971694448',
    momoAccountName: 'Trương Hoàng Bảo',
    transactions: []
  });
  const [walletLoading, setWalletLoading] = useState(false);
  const [showTopUpModal, setShowTopUpModal] = useState(false);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [topUpAmount, setTopUpAmount] = useState('2000');
  const [topUpMethod, setTopUpMethod] = useState('BANK_QR');
  const [topUpNote, setTopUpNote] = useState('');
  const [isCreatingTopUp, setIsCreatingTopUp] = useState(false);
  const [activeTopUpOrder, setActiveTopUpOrder] = useState(null);
  const [isCheckingTopUp, setIsCheckingTopUp] = useState(false);
  const [topUpCheckHint, setTopUpCheckHint] = useState('');
  const [transferForm, setTransferForm] = useState({
    taiKhoanNhan: '',
    soTien: '',
    noiDung: ''
  });
  const [recipientPreview, setRecipientPreview] = useState({ status: 'idle', data: null, message: '' });
  const [isTransferring, setIsTransferring] = useState(false);

  // Yêu thích & Đã xem gần đây
  const [wishlistItems, setWishlistItems] = useState(() => marketplaceService.getWishlist());
  const [viewedItems, setViewedItems] = useState(() => marketplaceService.getRecentlyViewed());
  const [wishlistSubTab, setWishlistSubTab] = useState('wishlist');

  // 3. Orders (Đơn hàng đã mua) & Danh bạ gian hàng thật từ wms_core_db
  const [orders, setOrders] = useState([]);
  const [storesById, setStoresById] = useState({});
  const [orderFilter, setOrderFilter] = useState('ALL');
  const [loadingOrders, setLoadingOrders] = useState(false);

  // 4. Vouchers
  const [savedVouchers, setSavedVouchers] = useState([]);

  // 5. Shopee-like Store Chat
  const [chatStores, setChatStores] = useState(DEFAULT_STORES_CHAT);
  const [selectedChatStore, setSelectedChatStore] = useState(() => {
    if (location.state?.targetStoreId) {
      const targetId = Number(location.state.targetStoreId);
      const found = DEFAULT_STORES_CHAT.find((s) => s.id === targetId);
      if (found) return found;
      return {
        id: targetId,
        name: location.state.storeName || `Gian hàng đối tác #${targetId}`,
        avatar: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=120',
        status: 'Trực tuyến',
        introMsg: `👋 Chào bạn! Cảm ơn bạn đã nhắn tin cho ${location.state.storeName || 'shop'}. Shop có thể hỗ trợ gì cho bạn?`
      };
    }
    return DEFAULT_STORES_CHAT[0];
  });
  const [chatMessages, setChatMessages] = useState({});
  const [inputMessage, setInputMessage] = useState('');
  const [isStoreTyping, setIsStoreTyping] = useState(false);

  // 6. Feedback & Tickets
  const [supportTickets, setSupportTickets] = useState(() => {
    try {
      const saved = localStorage.getItem('support_tickets');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // 7. Quản lý Gian Hàng / Đăng ký mở bán (Unified Seller & Customer Account)
  const [myStore, setMyStore] = useState(() => {
    try {
      const saved = localStorage.getItem(`seller_store_${customer?.taiKhoan}`);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.quanLyId === customer?.id || parsed.taiKhoan === customer?.taiKhoan) {
          return parsed;
        }
      }
      return null;
    } catch {
      return null;
    }
  });

  const [storeForm, setStoreForm] = useState({
    tenKho: '',
    maKho: '',
    diaChi: customer?.diaChi || '',
    soDienThoai: customer?.soDienThoai || '',
    email: customer?.email || '',
    sucChuaToiDa: 1000,
    anhDaiDienShop: '',
    moTaGianHang: '',
  });
  const [isRegisteringStore, setIsRegisteringStore] = useState(false);
  const [agreedStoreTerms, setAgreedStoreTerms] = useState(false);

  useEffect(() => {
    if (customer) {
      setStoreForm((prev) => ({
        ...prev,
        diaChi: prev.diaChi || customer.diaChi || '',
        soDienThoai: prev.soDienThoai || customer.soDienThoai || '',
        email: prev.email || customer.email || (customer.taiKhoan ? `${customer.taiKhoan}@seller.ctutgear.vn` : ''),
      }));
    }
  }, [customer]);

  useEffect(() => {
    const checkStore = async () => {
      if (!customer?.id) return;
      try {
        const storeRes = await marketplaceService.getStoreByManager(customer.id);
        if (storeRes && storeRes.id) {
          setMyStore(storeRes);
          localStorage.setItem(`seller_store_${customer.taiKhoan}`, JSON.stringify(storeRes));
          localStorage.setItem('seller_selected_store_id', String(storeRes.id));
        } else {
          const saved = localStorage.getItem(`seller_store_${customer.taiKhoan}`);
          if (saved) {
            try {
              const parsed = JSON.parse(saved);
              if (parsed && (parsed.quanLyId === customer.id || parsed.taiKhoan === customer.taiKhoan)) {
                setMyStore(parsed);
                return;
              }
            } catch { }
          }
          setMyStore(null);
        }
      } catch (e) {
        console.warn(e);
      }
    };
    checkStore();
  }, [customer]);

  const handleStoreNameChange = (e) => {
    const val = e.target.value;
    const clean = val
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]/g, '')
      .toUpperCase();
    const suggested = clean ? `STORE-${clean.substring(0, 10)}` : '';
    setStoreForm((prev) => ({
      ...prev,
      tenKho: val,
      maKho: suggested,
    }));
  };

  const handleRegisterStore = async (e) => {
    e.preventDefault();
    if (!storeForm.tenKho.trim()) {
      alert('Vui lòng nhập tên gian hàng của bạn!');
      return;
    }
    if (!agreedStoreTerms) {
      alert('Vui lòng chấp thuận Quy chế bán hàng và cam kết ký hợp đồng cung ứng số!');
      return;
    }

    setIsRegisteringStore(true);
    try {
      const cleanMaKho = storeForm.maKho.trim().toUpperCase() || `STORE-${Date.now().toString().slice(-6)}`;
      const result = await authService.upgradeCustomerToSeller({
        ...storeForm,
        maKho: cleanMaKho,
        tenKho: storeForm.tenKho.trim(),
        diaChi: storeForm.diaChi.trim() || customer.diaChi || '',
        soDienThoai: storeForm.soDienThoai.trim() || customer.soDienThoai || '',
        email: storeForm.email.trim() || customer.email || (customer.taiKhoan ? `${customer.taiKhoan}@seller.ctutgear.vn` : ''),
        sucChuaToiDa: Number(storeForm.sucChuaToiDa) || 1000,
        anhDaiDienShop: storeForm.anhDaiDienShop.trim() || 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=200&auto=format&fit=crop',
        moTaGianHang: storeForm.moTaGianHang.trim() || `Gian hàng chính thức của ${storeForm.tenKho} trên Sàn CTUT Gear.`,
      });

      setMyStore(result.store);
      setCustomer(result.customer);
      showToast('🎉 Chúc mừng bạn đã chính thức mở gian hàng & trở thành Người Bán Hàng!');
    } catch (err) {
      alert('Lỗi đăng ký mở gian hàng: ' + (err.response?.data || err.message));
    } finally {
      setIsRegisteringStore(false);
    }
  };

  const loadWalletData = async (silent = false) => {
    if (!silent) setWalletLoading(true);
    try {
      const res = await marketplaceService.getMyWallet();
      setWalletData({
        soDu: Number(res?.soDu || 0),
        trangThai: res?.trangThai || 'ACTIVE',
        receiverBankName: res?.receiverBankName || 'Vietcombank (VCB)',
        receiverBankBin: res?.receiverBankBin || '970436',
        receiverAccountNumber: res?.receiverAccountNumber || '1040414143',
        receiverAccountName: res?.receiverAccountName || 'TRUONG HOANG BAO',
        momoAccountNumber: res?.momoAccountNumber || '0971694448',
        momoAccountName: res?.momoAccountName || 'Trương Hoàng Bảo',
        transactions: Array.isArray(res?.transactions) ? res.transactions : []
      });
    } catch (err) {
      if (!silent) showToast('⚠️ ' + (err.message || 'Không thể tải ví CTUT Pay'));
    } finally {
      if (!silent) setWalletLoading(false);
    }
  };

  // Check auth & synchronize data according to active logged-in customer
  useEffect(() => {
    const handleSyncUser = async () => {
      const cur = authService.getCurrentCustomer();
      if (!cur) {
        navigate('/login', { state: { from: location } });
        return;
      }
      setCustomer(cur);
      setProfileForm({
        hoTen: cur.hoTen || '',
        email: cur.email || '',
        soDienThoai: cur.soDienThoai || '',
        diaChi: cur.diaChi || '',
        gioiTinh: cur.gioiTinh || '',
        ngaySinh: cur.ngaySinh || '',
        anhDaiDien: cur.anhDaiDien || ''
      });
      setWishlistItems(marketplaceService.getWishlist());
      setViewedItems(marketplaceService.getRecentlyViewed());

      // Đồng bộ hồ sơ thật từ PostgreSQL (identity-service) & ví thật từ payment-service
      marketplaceService
        .getCustomerProfile(cur.taiKhoan)
        .then((profile) => {
          const normalized = {
            hoTen: profile.hoTen || cur.hoTen || '',
            email: profile.email || cur.email || '',
            soDienThoai: profile.soDienThoai || '',
            diaChi: profile.diaChi || '',
            gioiTinh: profile.gioiTinh || '',
            ngaySinh: formatDateInput(profile.ngaySinh),
            anhDaiDien: profile.anhDaiDien || ''
          };
          setProfileForm(normalized);
          const merged = { ...cur, ...normalized };
          localStorage.setItem('customer_user', JSON.stringify(merged));
          setCustomer(merged);

          // Đồng bộ địa chỉ mặc định từ PostgreSQL vào Sổ địa chỉ
          if (normalized.diaChi && normalized.diaChi.trim()) {
            const dbAddr = normalized.diaChi.trim();
            setSavedAddresses((prev) => {
              const list = Array.isArray(prev) ? [...prev] : [];
              const existingIdx = list.findIndex((a) => a.diaChi?.trim().toLowerCase() === dbAddr.toLowerCase());
              let nextList;
              if (existingIdx >= 0) {
                nextList = list.map((a, idx) => ({
                  ...a,
                  hoTen: idx === existingIdx ? (normalized.hoTen || a.hoTen) : a.hoTen,
                  soDienThoai: idx === existingIdx ? (normalized.soDienThoai || a.soDienThoai) : a.soDienThoai,
                  isDefault: idx === existingIdx,
                }));
              } else {
                nextList = [
                  {
                    id: 'addr-db-default',
                    hoTen: normalized.hoTen || cur.taiKhoan,
                    soDienThoai: normalized.soDienThoai || '',
                    diaChi: dbAddr,
                    isDefault: true,
                    ngayTao: 'Đồng bộ từ CSDL',
                  },
                  ...list.map((a) => ({ ...a, isDefault: false })),
                ];
              }
              localStorage.setItem(`customer_addresses_${cur.taiKhoan}`, JSON.stringify(nextList));
              return nextList;
            });
          }
        })
        .catch(() => {});

      loadWalletData(true);

      // Tải sẵn đơn hàng, danh bạ gian hàng và voucher từ DB để badge & thông báo luôn chính xác
      if (cur.id) {
        marketplaceService.getUserOrders(cur.id)
          .then((data) => setOrders(Array.isArray(data) ? data : []))
          .catch(() => {});
      }
      marketplaceService.getStores()
        .then((storeList) => {
          const map = {};
          (storeList || []).forEach((s) => {
            map[Number(s.id)] = s.tenKhoCuaHang || s.tenCuaHang || `Gian hàng #${s.id}`;
          });
          setStoresById(map);
          if (Array.isArray(storeList) && storeList.length > 0) {
            const realChatStores = storeList.map((s) => ({
              id: Number(s.id),
              name: s.tenKhoCuaHang || s.tenCuaHang || `Gian hàng #${s.id}`,
              avatar: s.anhDaiDienShop || 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=120',
              status: 'Trực tuyến',
              introMsg: `👋 Chào bạn! Cảm ơn bạn đã ghé thăm ${s.tenKhoCuaHang || 'gian hàng'}. Shop có thể hỗ trợ gì cho bạn?`,
            }));
            setChatStores([...realChatStores, DEFAULT_STORES_CHAT[DEFAULT_STORES_CHAT.length - 1]]);
          }
        })
        .catch(() => {});
      marketplaceService.getUserSavedVouchers()
        .then((saved) => setSavedVouchers(Array.isArray(saved) ? saved : []))
        .catch(() => {});

      try {
        const storeSaved = localStorage.getItem(`seller_store_${cur.taiKhoan}`);
        if (storeSaved) {
          const parsed = JSON.parse(storeSaved);
          if (parsed && (parsed.quanLyId === cur.id || parsed.taiKhoan === cur.taiKhoan)) {
            setMyStore(parsed);
          } else {
            setMyStore(null);
          }
        } else {
          setMyStore(null);
        }
      } catch {
        setMyStore(null);
      }

      try {
        const addrSaved = localStorage.getItem(`customer_addresses_${cur.taiKhoan}`);
        if (addrSaved) {
          setSavedAddresses(JSON.parse(addrSaved));
        } else if (cur.diaChi && cur.diaChi.trim()) {
          const initial = [{
            id: 'addr-default',
            hoTen: cur.hoTen || cur.taiKhoan,
            soDienThoai: cur.soDienThoai || '',
            diaChi: cur.diaChi.trim(),
            isDefault: true,
            ngayTao: 'Địa chỉ ban đầu'
          }];
          localStorage.setItem(`customer_addresses_${cur.taiKhoan}`, JSON.stringify(initial));
          setSavedAddresses(initial);
        } else {
          setSavedAddresses([]);
        }
      } catch {
        setSavedAddresses([]);
      }
    };

    handleSyncUser();

    window.addEventListener('customer-user-updated', handleSyncUser);
    window.addEventListener('customer-auth-changed', handleSyncUser);
    window.addEventListener('customer-wishlist-updated', () => {
      setWishlistItems(marketplaceService.getWishlist());
    });
    window.addEventListener('storage', handleSyncUser);
    return () => {
      window.removeEventListener('customer-user-updated', handleSyncUser);
      window.removeEventListener('customer-auth-changed', handleSyncUser);
      window.removeEventListener('storage', handleSyncUser);
    };
  }, [location.pathname]);

  useEffect(() => {
    if (location.state?.activeTab) {
      setActiveTab(location.state.activeTab);
    }
    if (location.state?.targetStoreId) {
      const targetId = Number(location.state.targetStoreId);
      const found = DEFAULT_STORES_CHAT.find((s) => s.id === targetId);
      if (found) {
        setSelectedChatStore(found);
      } else {
        setSelectedChatStore({
          id: targetId,
          name: location.state.storeName || `Gian hàng đối tác #${targetId}`,
          avatar: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=120',
          status: 'Trực tuyến',
          introMsg: `👋 Chào bạn! Cảm ơn bạn đã nhắn tin cho ${location.state.storeName || 'shop'}. Shop có thể hỗ trợ gì cho bạn?`
        });
      }
    }
  }, [location.state]);

  // Load orders
  useEffect(() => {
    const fetchOrders = async () => {
      if (!customer) return;
      setLoadingOrders(true);
      try {
        const data = await marketplaceService.getUserOrders(customer.id);
        setOrders(data);
      } catch (err) {
        console.error(err);
      } finally {
        setLoadingOrders(false);
      }
    };
    if (activeTab === 'orders') {
      fetchOrders();
    }
  }, [activeTab, customer]);

  // Load vouchers
  useEffect(() => {
    const fetchVouchers = async () => {
      try {
        const saved = await marketplaceService.getUserSavedVouchers();
        setSavedVouchers(saved);
      } catch (e) {
        console.warn(e);
      }
    };
    if (activeTab === 'vouchers') {
      fetchVouchers();
    }
  }, [activeTab]);

  const handleRemoveSavedVoucher = async (code) => {
    const nextList = await marketplaceService.removeUserSavedVoucher(code);
    setSavedVouchers(nextList);
    setToastMsg(`Đã gỡ mã "${code}" khỏi ví voucher!`);
    setTimeout(() => setToastMsg(''), 2500);
  };

  const handleCopyVoucher = (code) => {
    navigator.clipboard?.writeText(code);
    setToastMsg(`Đã sao chép mã "${code}" vào bộ nhớ tạm!`);
    setTimeout(() => setToastMsg(''), 2500);
  };

  // Load chat messages from localStorage
  useEffect(() => {
    if (!customer) return;
    try {
      const savedChat = localStorage.getItem(`customer_chat_history_${customer.taiKhoan}`);
      if (savedChat) {
        setChatMessages(JSON.parse(savedChat));
      } else {
        // Khởi tạo tin nhắn chào mừng cho từng shop
        const initial = {};
        DEFAULT_STORES_CHAT.forEach((s) => {
          initial[s.id] = [
            {
              id: Date.now() + s.id,
              sender: 'store',
              senderName: s.name,
              text: s.introMsg,
              time: 'Vừa xong'
            }
          ];
        });
        setChatMessages(initial);
      }
    } catch (e) {
      console.warn(e);
    }
  }, [customer]);

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 3000);
  };

  // Tự động đồng bộ các địa chỉ từ lịch sử đơn hàng cũ vào sổ địa chỉ
  useEffect(() => {
    if (!customer?.id) return;
    const syncPastOrderAddresses = async () => {
      try {
        const pastOrders = await marketplaceService.getUserOrders(customer.id);
        if (Array.isArray(pastOrders) && pastOrders.length > 0) {
          setSavedAddresses((prev) => {
            const currentList = [...prev];
            let changed = false;
            pastOrders.forEach((o) => {
              if (o.diaChiGiaoHang && o.diaChiGiaoHang.trim()) {
                const addrText = o.diaChiGiaoHang.trim();
                const exists = currentList.some((a) => a.diaChi.trim().toLowerCase() === addrText.toLowerCase());
                if (!exists) {
                  currentList.push({
                    id: 'addr-order-' + (o.id || o.maDonHang || Math.random().toString(36).substring(2, 8)),
                    hoTen: o.hoTen || o.nguoiNhan || customer.hoTen,
                    soDienThoai: o.soDienThoai || customer.soDienThoai,
                    diaChi: addrText,
                    isDefault: currentList.length === 0,
                    ngayTao: o.createdAt ? formatDateTimeVN(o.createdAt) : 'Đã giao trước đó',
                  });
                  changed = true;
                }
              }
            });
            if (changed) {
              localStorage.setItem(`customer_addresses_${customer.taiKhoan}`, JSON.stringify(currentList));
              return currentList;
            }
            return prev;
          });
        }
      } catch (e) {
        console.warn('Lỗi đồng bộ địa chỉ cũ:', e);
      }
    };
    syncPastOrderAddresses();
  }, [customer]);

  // Đặt một địa chỉ làm mặc định trong sổ địa chỉ & đồng bộ sang hồ sơ
  const handleSetDefaultAddress = async (addr) => {
    const updated = savedAddresses.map((item) => ({
      ...item,
      isDefault: item.id === addr.id
    }));
    setSavedAddresses(updated);
    localStorage.setItem(`customer_addresses_${customer?.taiKhoan}`, JSON.stringify(updated));
    setProfileForm((prev) => ({
      ...prev,
      diaChi: addr.diaChi,
      hoTen: addr.hoTen || prev.hoTen,
      soDienThoai: addr.soDienThoai || prev.soDienThoai
    }));
    if (customer?.id && addr.diaChi) {
      try {
        await marketplaceService.updateUserProfile(customer.id, { diaChi: addr.diaChi });
        const merged = { ...customer, diaChi: addr.diaChi };
        localStorage.setItem('customer_user', JSON.stringify(merged));
        setCustomer(merged);
      } catch {
        // vẫn cập nhật trong sổ địa chỉ localStorage nếu chưa gọi được API
      }
    }
    showToast(`📍 Đã đặt địa chỉ mặc định: ${addr.diaChi}`);
  };

  // Chọn địa chỉ cũ đã giao làm địa chỉ áp dụng
  const handleSelectSavedAddress = (addr) => {
    handleSetDefaultAddress(addr);
  };

  // Xóa địa chỉ khỏi sổ & cập nhật địa chỉ mặc định về DB nếu xóa trúng mặc định
  const handleDeleteSavedAddress = async (addrId) => {
    const target = savedAddresses.find((a) => a.id === addrId);
    let updated = savedAddresses.filter((a) => a.id !== addrId);
    if (target?.isDefault && updated.length > 0) {
      updated = updated.map((a, i) => ({ ...a, isDefault: i === 0 }));
    }
    setSavedAddresses(updated);
    localStorage.setItem(`customer_addresses_${customer?.taiKhoan}`, JSON.stringify(updated));
    if (target?.isDefault) {
      const nextDefault = updated.find((a) => a.isDefault)?.diaChi || '';
      setProfileForm((prev) => ({ ...prev, diaChi: nextDefault }));
      if (customer?.id) {
        try {
          await marketplaceService.updateUserProfile(customer.id, { diaChi: nextDefault });
          const merged = { ...customer, diaChi: nextDefault };
          localStorage.setItem('customer_user', JSON.stringify(merged));
          setCustomer(merged);
        } catch {
          // bỏ qua nếu tạm thời mất kết nối
        }
      }
    }
    showToast('🗑️ Đã xóa địa chỉ khỏi danh bạ!');
  };

  // Thêm địa chỉ mới từ Modal & đồng bộ xuống DB nếu đặt mặc định
  const handleAddNewAddressSubmit = async (e) => {
    e.preventDefault();
    if (!newAddrForm.diaChi.trim()) {
      alert('Vui lòng nhập địa chỉ chi tiết!');
      return;
    }
    const newAddr = {
      id: 'addr-' + Date.now(),
      hoTen: newAddrForm.hoTen.trim() || profileForm.hoTen || customer?.hoTen,
      soDienThoai: newAddrForm.soDienThoai.trim() || profileForm.soDienThoai || customer?.soDienThoai,
      diaChi: newAddrForm.diaChi.trim(),
      isDefault: Boolean(newAddrForm.isDefault || savedAddresses.length === 0),
      ngayTao: new Date().toLocaleDateString('vi-VN')
    };

    let updatedList = [];
    if (newAddr.isDefault) {
      updatedList = [newAddr, ...savedAddresses.map(a => ({ ...a, isDefault: false }))];
    } else {
      updatedList = [newAddr, ...savedAddresses];
    }

    setSavedAddresses(updatedList);
    localStorage.setItem(`customer_addresses_${customer?.taiKhoan}`, JSON.stringify(updatedList));
    if (newAddr.isDefault) {
      setProfileForm((prev) => ({
        ...prev,
        diaChi: newAddr.diaChi,
        hoTen: newAddr.hoTen || prev.hoTen,
        soDienThoai: newAddr.soDienThoai || prev.soDienThoai
      }));
      if (customer?.id) {
        try {
          await marketplaceService.updateUserProfile(customer.id, {
            diaChi: newAddr.diaChi,
            hoTen: newAddr.hoTen || undefined,
            soDienThoai: newAddr.soDienThoai || undefined,
          });
          const merged = { ...customer, diaChi: newAddr.diaChi };
          localStorage.setItem('customer_user', JSON.stringify(merged));
          setCustomer(merged);
        } catch {
          // vẫn giữ ở sổ địa chỉ local nếu chưa gọi được API
        }
      }
    }
    setShowAddAddrModal(false);
    setNewAddrForm({
      hoTen: customer?.hoTen || '',
      soDienThoai: customer?.soDienThoai || '',
      diaChi: '',
      isDefault: false
    });
    showToast('🎉 Đã lưu địa chỉ nhận hàng mới!');
  };

  // Đổi mật khẩu
  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (passwordForm.matKhauMoi.length < 6) {
      alert('Mật khẩu mới phải có tối thiểu 6 ký tự!');
      return;
    }
    if (passwordForm.matKhauMoi !== passwordForm.xacNhanMatKhau) {
      alert('Xác nhận mật khẩu không khớp!');
      return;
    }

    try {
      await marketplaceService.changePassword(customer.taiKhoan, {
        matKhauCu: passwordForm.matKhauCu,
        matKhauMoi: passwordForm.matKhauMoi
      });
      alert('✅ Đổi mật khẩu thành công!');
      setPasswordForm({ matKhauCu: '', matKhauMoi: '', xacNhanMatKhau: '' });
    } catch (err) {
      alert('Lỗi đổi mật khẩu: ' + (err.response?.data?.message || err.message));
    }
  };

  // Tạo lệnh nạp tiền thật (VietQR BANK_QR hoặc MoMo) và mở màn hình QR theo dõi trực tiếp
  const handleCreateTopUp = async (e) => {
    e.preventDefault();
    const numericAmount = Number(topUpAmount);
    if (!Number.isFinite(numericAmount) || numericAmount < 1000) {
      alert('Số tiền nạp tối thiểu là 1.000 đ!');
      return;
    }
    setIsCreatingTopUp(true);
    setTopUpCheckHint('');
    try {
      const tx = await marketplaceService.topUpWallet({
        soTien: numericAmount,
        phuongThuc: topUpMethod,
        ghiChu: topUpNote.trim() || `Nạp ví CTUT Pay @${customer?.taiKhoan}`
      });
      setActiveTopUpOrder(tx);
      setTopUpNote('');
      setShowTopUpModal(true);
      await loadWalletData(true);
      showToast(`📩 Đã tạo lệnh nạp ${numericAmount.toLocaleString('vi-VN')} đ (${tx.maGiaoDich}) — đang theo dõi nhận tiền!`);
    } catch (err) {
      alert('Không thể tạo lệnh nạp: ' + err.message);
    } finally {
      setIsCreatingTopUp(false);
    }
  };

  // Kiểm tra trạng thái lệnh nạp tiền theo thời gian thực (tự động polling hoặc người dùng bấm kiểm tra ngay)
  const checkTopUpProgress = async (maGiaoDich, manual = false) => {
    if (!maGiaoDich) return;
    if (manual) setIsCheckingTopUp(true);
    try {
      const latest = await marketplaceService.getTopUpStatus(maGiaoDich);
      setActiveTopUpOrder((prev) => (prev && prev.maGiaoDich === latest.maGiaoDich ? latest : prev));
      if (latest.trangThai === 'COMPLETED') {
        setTopUpCheckHint('');
        await loadWalletData(true);
        showToast(`🎉 Nạp tiền thành công! +${Number(latest.soTien).toLocaleString('vi-VN')} đ đã cộng vào Ví CTUT Pay!`);
      } else if (latest.trangThai === 'REJECTED' || latest.trangThai === 'FAILED') {
        setTopUpCheckHint('');
        await loadWalletData(true);
        showToast(`❌ Lệnh nạp ${latest.maGiaoDich} không thành công: ${latest.ghiChuAdmin || latest.trangThai}`);
      } else if (manual) {
        setTopUpCheckHint(
          '⏳ Hệ thống chưa ghi nhận tiền vào tài khoản. Nếu bạn vừa chuyển xong, tiền sẽ được cộng ngay khi Webhook ngân hàng VCB hoặc Quản trị viên xác nhận.'
        );
      }
    } catch (err) {
      if (manual) setTopUpCheckHint('⚠️ ' + (err.message || 'Không thể kiểm tra trạng thái lúc này.'));
    } finally {
      if (manual) setIsCheckingTopUp(false);
    }
  };

  // Tự động theo dõi giao dịch nạp đang PENDING mỗi 3 giây
  useEffect(() => {
    const activePending = activeTopUpOrder?.trangThai === 'PENDING' ? activeTopUpOrder.maGiaoDich : null;
    const latestListPending = !activePending
      ? walletData.transactions.find((t) => t.loaiGiaoDich === 'NAP_TIEN' && t.trangThai === 'PENDING')?.maGiaoDich
      : null;
    const targetCode = activePending || latestListPending;
    if (!targetCode) return undefined;

    const timer = setInterval(async () => {
      try {
        const latest = await marketplaceService.getTopUpStatus(targetCode);
        if (activePending && latest.maGiaoDich === activePending) {
          setActiveTopUpOrder(latest);
        }
        if (latest.trangThai === 'COMPLETED') {
          await loadWalletData(true);
          showToast(`🎉 Nạp tiền thành công! +${Number(latest.soTien).toLocaleString('vi-VN')} đ đã vào Ví CTUT Pay!`);
        } else if (latest.trangThai === 'REJECTED' || latest.trangThai === 'FAILED') {
          await loadWalletData(true);
          showToast(`❌ Lệnh nạp ${latest.maGiaoDich} bị từ chối: ${latest.ghiChuAdmin || ''}`);
        }
      } catch {
        // bỏ qua lỗi mạng tạm thời trong lúc polling nền
      }
    }, 2000);

    return () => clearInterval(timer);
  }, [activeTopUpOrder?.maGiaoDich, activeTopUpOrder?.trangThai, walletData.transactions]);

  // Tự động tra cứu họ tên tài khoản người nhận trong Modal Chuyển Tiền P2P
  useEffect(() => {
    if (!showTransferModal) {
      setRecipientPreview({ status: 'idle', data: null, message: '' });
      return undefined;
    }
    const cleanAcc = transferForm.taiKhoanNhan.trim().replace(/^@/, '');
    if (!cleanAcc || cleanAcc.length < 2) {
      setRecipientPreview({ status: 'idle', data: null, message: '' });
      return undefined;
    }
    if (customer?.taiKhoan && cleanAcc.toLowerCase() === customer.taiKhoan.toLowerCase()) {
      setRecipientPreview({ status: 'error', data: null, message: 'Không thể tự chuyển tiền cho chính mình.' });
      return undefined;
    }

    setRecipientPreview({ status: 'loading', data: null, message: 'Đang kiểm tra tài khoản...' });
    const timer = setTimeout(async () => {
      try {
        const res = await marketplaceService.checkTransferRecipient(cleanAcc);
        if (res?.trangThai === false) {
          setRecipientPreview({ status: 'error', data: null, message: 'Tài khoản này đang bị khóa.' });
        } else {
          setRecipientPreview({ status: 'ok', data: res, message: '' });
        }
      } catch (err) {
        setRecipientPreview({
          status: 'error',
          data: null,
          message: err.message || 'Không tìm thấy tài khoản người nhận.',
        });
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [showTransferModal, transferForm.taiKhoanNhan, customer?.taiKhoan]);

  // Chuyển tiền trực tiếp sang tài khoản khác
  const handleTransferSubmit = async (e) => {
    e.preventDefault();
    const recipient = transferForm.taiKhoanNhan.trim().replace(/^@/, '');
    const amount = Number(transferForm.soTien);
    if (!recipient) {
      alert('Vui lòng nhập tên tài khoản người nhận!');
      return;
    }
    if (!Number.isFinite(amount) || amount < 1000) {
      alert('Số tiền chuyển tối thiểu là 1.000 đ!');
      return;
    }
    if (amount > walletData.soDu) {
      alert('Số dư khả dụng không đủ để thực hiện giao dịch này!');
      return;
    }

    setIsTransferring(true);
    try {
      await marketplaceService.transferWallet({
        taiKhoanNhan: recipient,
        soTien: amount,
        noiDung: transferForm.noiDung.trim() || `Chuyển tiền từ @${customer?.taiKhoan}`
      });
      setTransferForm({ taiKhoanNhan: '', soTien: '', noiDung: '' });
      setShowTransferModal(false);
      await loadWalletData(true);
      showToast(`✅ Đã chuyển ${amount.toLocaleString('vi-VN')} đ tới @${recipient}!`);
    } catch (err) {
      alert('Lỗi chuyển tiền: ' + err.message);
    } finally {
      setIsTransferring(false);
    }
  };

  // Gửi tin nhắn chat tới Shop
  const handleSendChatMessage = (textToSend) => {
    const text = textToSend || inputMessage;
    if (!text.trim() || !selectedChatStore) return;

    const currentStoreId = selectedChatStore.id;
    const storeMsgs = chatMessages[currentStoreId] || [];

    const userMsg = {
      id: Date.now(),
      sender: 'user',
      senderName: customer?.hoTen || customer?.taiKhoan || 'Bạn',
      text: text.trim(),
      time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
    };

    const updated = {
      ...chatMessages,
      [currentStoreId]: [...storeMsgs, userMsg]
    };

    setChatMessages(updated);
    if (!textToSend) setInputMessage('');
    localStorage.setItem(`customer_chat_history_${customer.taiKhoan}`, JSON.stringify(updated));

    // Shop tự động trả lời
    setIsStoreTyping(true);
    setTimeout(() => {
      let reply = `Dạ ${selectedChatStore.name} xin chào bạn! Cảm ơn bạn đã nhắn tin. Chúng mình đã nhận câu hỏi: "${text.trim()}". Sản phẩm hiện đang có sẵn trong kho, bạn có thể bấm đặt hàng ngay để được giao hỏa tốc 2H nhé!`;

      const q = text.toLowerCase();
      if (q.includes('còn hàng')) {
        reply = `Dạ sản phẩm này bên kho của ${selectedChatStore.name} còn hàng sẵn bạn nha! Hàng mới 100% nguyên seal chuẩn Master Catalog ạ.`;
      } else if (q.includes('bảo hành')) {
        reply = `Dạ chính sách của shop là 1 ĐỔI 1 trực tiếp tại Kho Tổng trong 30 ngày đầu tiên nếu phát sinh lỗi phần cứng, và bảo hành hãng từ 12 đến 36 tháng bạn nhé!`;
      } else if (q.includes('voucher') || q.includes('giảm giá')) {
        reply = `Dạ các mã ưu đãi đang còn hiệu lực của shop được hiển thị ở mục "Voucher của Shop" trên trang gian hàng. Bạn bấm Lưu để thêm vào ví và áp dụng khi thanh toán nhé!`;
      }

      const storeReplyMsg = {
        id: Date.now() + 1,
        sender: 'store',
        senderName: selectedChatStore.name,
        text: reply,
        time: new Date().toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
      };

      const finalUpdated = {
        ...updated,
        [currentStoreId]: [...updated[currentStoreId], storeReplyMsg]
      };
      setChatMessages(finalUpdated);
      setIsStoreTyping(false);
      localStorage.setItem(`customer_chat_history_${customer.taiKhoan}`, JSON.stringify(finalUpdated));
    }, 1000);
  };

  const filteredOrders = orders.filter((o) => {
    if (orderFilter === 'ALL') return true;
    const status = getOrderStatusCode(o);
    if (orderFilter === 'DELIVERING') {
      return status === 'DELIVERING' || status === 'SHIPPING' || o.trangThaiGiaoHang === 'DELIVERING' || o.trangThaiGiaoHang === 'SHIPPING';
    }
    if (orderFilter === 'CANCELLED') {
      return String(status).startsWith('CANCELLED');
    }
    return status === orderFilter;
  });

  const profileFieldsForScore = [
    { key: 'hoTen', label: 'Họ và tên', val: profileForm.hoTen },
    { key: 'email', label: 'Email', val: profileForm.email },
    { key: 'soDienThoai', label: 'Số điện thoại', val: profileForm.soDienThoai },
    { key: 'gioiTinh', label: 'Giới tính', val: profileForm.gioiTinh },
    { key: 'ngaySinh', label: 'Ngày sinh', val: profileForm.ngaySinh },
    { key: 'diaChi', label: 'Địa chỉ mặc định', val: profileForm.diaChi },
    { key: 'anhDaiDien', label: 'Ảnh đại diện', val: profileForm.anhDaiDien },
  ];
  const completedProfileCount = profileFieldsForScore.filter((f) => Boolean(String(f.val || '').trim())).length;
  const profileCompletionPct = Math.round((completedProfileCount / profileFieldsForScore.length) * 100);
  const missingProfileFields = profileFieldsForScore.filter((f) => !String(f.val || '').trim());

  const recentWalletTransactions = walletData.transactions.slice(0, 3);

  const notificationsFeed = [
    ...walletData.transactions.slice(0, 8).map((tx) => ({
      id: `w-${tx.id || tx.maGiaoDich}`,
      category: 'wallet',
      title:
        tx.loaiGiaoDich === 'NAP_TIEN'
          ? `Lệnh nạp ví ${Number(tx.soTien || 0).toLocaleString('vi-VN')} đ (${tx.trangThai})`
          : tx.loaiGiaoDich === 'CHUYEN_DI'
          ? `Đã chuyển ${Number(tx.soTien || 0).toLocaleString('vi-VN')} đ tới @${tx.doiTacTaiKhoan}`
          : tx.loaiGiaoDich === 'NHAN_TIEN'
          ? `Nhận ${Number(tx.soTien || 0).toLocaleString('vi-VN')} đ từ @${tx.doiTacTaiKhoan}`
          : `Thanh toán đơn ${tx.maGiaoDichGoc || tx.donHangId}: -${Number(tx.soTien || 0).toLocaleString('vi-VN')} đ`,
      detail: tx.noiDung || tx.ghiChuAdmin || `Mã giao dịch: ${tx.maGiaoDich}`,
      time: formatDateTimeVN(tx.ngayTao || tx.createdAt),
      targetTab: 'wallet',
    })),
    ...orders.slice(0, 8).map((ord) => {
      const st = getOrderStatusMeta(ord);
      return {
        id: `o-${ord.id || ord.maDonHang}`,
        category: 'order',
        title: `Đơn hàng #${ord.maDonHang || `ORD-${ord.id}`}: ${st.label}`,
        detail: `Tổng thanh toán ${getOrderAmount(ord).toLocaleString('vi-VN')} đ • ${resolveOrderShopName(ord, storesById)}`,
        time: formatDateTimeVN(ord.createdAt || ord.ngayTao),
        targetTab: 'orders',
      };
    }),
    ...savedVouchers.slice(0, 5).map((vc) => ({
      id: `v-${vc.maVoucher || vc.id}`,
      category: 'voucher',
      title: `Voucher đã lưu: ${vc.maVoucher}`,
      detail: vc.moTa || 'Áp dụng ngay tại bước thanh toán giỏ hàng.',
      time: 'Đang hiệu lực',
      targetTab: 'vouchers',
    })),
  ];

  const renderTxBadge = (status) => {
    const badge = getWalletTxBadgeMeta(status);
    return <span className={`tx-status-pill ${badge.cls}`}>{badge.label}</span>;
  };

  return (
    <div className="customer-profile-page">
      {/* Toast thông báo */}
      {toastMsg && (
        <div className="profile-toast">
          <FiCheckCircle size={18} /> {toastMsg}
        </div>
      )}

      <div className="container profile-container">
        {/* Sidebar Menu Cá Nhân Kiểu Shopee */}
        <aside className="profile-sidebar">
          <div className="profile-user-summary">
            <div className="profile-avatar-box">
              {profileForm.anhDaiDien ? (
                <img src={profileForm.anhDaiDien} alt={customer?.hoTen || customer?.taiKhoan} className="avatar-photo" />
              ) : (
                <span className="avatar-letter">
                  {(profileForm.hoTen || customer?.hoTen || customer?.taiKhoan || 'U').charAt(0).toUpperCase()}
                </span>
              )}
            </div>
            <div className="profile-user-meta">
              <h4>{profileForm.hoTen || customer?.hoTen || customer?.taiKhoan}</h4>
              <span className={myStore ? "user-vip-pill seller-pill" : "user-vip-pill"}>
                {myStore ? '🏪 NGƯỜI BÁN & MUA SẮM' : '✨ KHÁCH HÀNG THÀNH VIÊN'}
              </span>
              <small className="user-login-id">@{customer?.taiKhoan}</small>
            </div>
          </div>

          <div className="profile-balance-glance" onClick={() => setActiveTab('wallet')} style={{ cursor: 'pointer' }}>
            <span className="bal-label">Số dư Ví CTUT Pay (Tiền thật):</span>
            <strong className="bal-num">{Number(walletData.soDu || 0).toLocaleString('vi-VN')} đ</strong>
          </div>

          <nav className="profile-nav-tabs">
            {/* Lối Tắt Đăng Ký / Quản Lý Bán Hàng */}
            <button
              className={`p-nav-btn seller-upgrade-tab ${activeTab === 'seller' ? 'active' : ''}`}
              onClick={() => setActiveTab('seller')}
            >
              <FiShoppingBag /> {myStore ? '🏬 Gian Hàng Của Tôi' : '🚀 Mở Gian Hàng Bán Hàng'}
            </button>
            <div className="profile-seller-divider"></div>

            <button
              className={`p-nav-btn ${activeTab === 'info' ? 'active' : ''}`}
              onClick={() => setActiveTab('info')}
            >
              <FiUser /> Hồ Sơ &amp; Sổ Địa Chỉ
            </button>
            <button
              className={`p-nav-btn ${activeTab === 'wallet' ? 'active' : ''}`}
              onClick={() => setActiveTab('wallet')}
            >
              <FiCreditCard /> Ví CTUT Pay (Tiền Thật)
            </button>
            <button
              className={`p-nav-btn ${activeTab === 'orders' ? 'active' : ''}`}
              onClick={() => setActiveTab('orders')}
            >
              <FiPackage /> Đơn Mua Của Tôi ({orders.length})
            </button>
            <button
              className={`p-nav-btn ${activeTab === 'wishlist' ? 'active' : ''}`}
              onClick={() => setActiveTab('wishlist')}
            >
              <FiHeart /> Yêu Thích &amp; Đã Xem ({wishlistItems.length})
            </button>
            <button
              className={`p-nav-btn ${activeTab === 'notifications' ? 'active' : ''}`}
              onClick={() => setActiveTab('notifications')}
            >
              <FiBell /> Thông Báo ({notificationsFeed.length})
            </button>
            <button
              className={`p-nav-btn ${activeTab === 'vouchers' ? 'active' : ''}`}
              onClick={() => setActiveTab('vouchers')}
            >
              <FiTag /> Kho Voucher Đã Lưu ({savedVouchers.length})
            </button>
            <button
              className={`p-nav-btn ${activeTab === 'chat' ? 'active' : ''}`}
              onClick={() => setActiveTab('chat')}
            >
              <FiMessageSquare /> Trò Chuyện Với Cửa Hàng
            </button>
            <button
              className={`p-nav-btn ${activeTab === 'security' ? 'active' : ''}`}
              onClick={() => setActiveTab('security')}
            >
              <FiLock /> Bảo Mật &amp; Mật Khẩu
            </button>
            <button
              className={`p-nav-btn ${activeTab === 'feedback' ? 'active' : ''}`}
              onClick={() => setActiveTab('feedback')}
            >
              <FiShield /> Khiếu Nại &amp; Hỗ Trợ ({supportTickets.length})
            </button>

            <div style={{ margin: '14px 0', borderTop: '1px solid #f1f5f9' }}></div>

            <button
              className="p-nav-btn logout-nav-btn"
              style={{ color: '#ef4444', fontWeight: '600' }}
              onClick={() => {
                if (window.confirm('Bạn có chắc chắn muốn đăng xuất tài khoản?')) {
                  authService.logoutCustomer();
                  navigate('/login');
                }
              }}
            >
              <FiLogOut /> Đăng Xuất Tài Khoản
            </button>
          </nav>
        </aside>

        {/* Khung Nội Dung Chính Của Tab */}
        <main className="profile-main-content">
          {/* TAB 1: HỒ SƠ CỦA TÔI (XEM THÔNG TIN & QUẢN LÝ SỔ ĐỊA CHỈ) */}
          {activeTab === 'info' && (
            <div className="tab-pane info-pane">
              <div className="pane-header pane-header-flex">
                <div>
                  <h3>Hồ Sơ Của Tôi</h3>
                  <p>Xem thông tin tài khoản thành viên và quản lý sổ địa chỉ giao hàng mặc định</p>
                </div>
                <Link to="/profile/edit" className="btn-goto-edit-profile">
                  <FiEdit3 /> Chỉnh Sửa &amp; Hoàn Thiện Hồ Sơ
                </Link>
              </div>

              {/* Thanh tiến độ hoàn thiện hồ sơ */}
              <div className="profile-completeness-banner">
                <div className="completeness-top">
                  <div>
                    <strong>Mức độ hoàn thiện hồ sơ: {profileCompletionPct}%</strong>
                    <p>
                      {missingProfileFields.length === 0
                        ? 'Hồ sơ của bạn đã đầy đủ 100%, sẵn sàng giao dịch và nhận hàng nhanh chóng.'
                        : `Còn thiếu: ${missingProfileFields.map((f) => f.label).join(', ')}.`}
                    </p>
                  </div>
                  <Link to="/profile/edit" className="btn-complete-now">
                    {missingProfileFields.length === 0 ? 'Cập nhật hồ sơ' : 'Bổ sung ngay →'}
                  </Link>
                </div>
                <div className="completeness-track">
                  <div className="completeness-fill" style={{ width: `${profileCompletionPct}%` }} />
                </div>
              </div>

              {/* Khối thông tin cá nhân chỉ đọc */}
              <div className="readonly-profile-card">
                <div className="readonly-info-grid">
                  <div className="readonly-info-item">
                    <span className="ro-label"><FiUser /> Tên đăng nhập</span>
                    <strong className="ro-value">@{customer?.taiKhoan || '—'}</strong>
                  </div>
                  <div className="readonly-info-item">
                    <span className="ro-label"><FiUser /> Họ và tên</span>
                    <strong className="ro-value">{profileForm.hoTen || <em className="ro-missing">Chưa cập nhật</em>}</strong>
                  </div>
                  <div className="readonly-info-item">
                    <span className="ro-label"><FiMail /> Địa chỉ Email</span>
                    <strong className="ro-value">{profileForm.email || <em className="ro-missing">Chưa cập nhật</em>}</strong>
                  </div>
                  <div className="readonly-info-item">
                    <span className="ro-label"><FiPhone /> Số điện thoại</span>
                    <strong className="ro-value">{profileForm.soDienThoai || <em className="ro-missing">Chưa cập nhật</em>}</strong>
                  </div>
                  <div className="readonly-info-item">
                    <span className="ro-label"><FiAward /> Giới tính</span>
                    <strong className="ro-value">{profileForm.gioiTinh || <em className="ro-missing">Chưa cập nhật</em>}</strong>
                  </div>
                  <div className="readonly-info-item">
                    <span className="ro-label"><FiCalendar /> Ngày sinh</span>
                    <strong className="ro-value">{profileForm.ngaySinh || <em className="ro-missing">Chưa cập nhật</em>}</strong>
                  </div>
                  <div className="readonly-info-item full-span">
                    <span className="ro-label"><FiMapPin /> Địa chỉ liên hệ / Mặc định</span>
                    <strong className="ro-value">{profileForm.diaChi || <em className="ro-missing">Chưa có địa chỉ mặc định</em>}</strong>
                  </div>
                </div>
              </div>

              {/* Sổ Địa Chỉ Giao Hàng & Nhận Hàng */}
              <div className="profile-address-box-wrapper" style={{ marginTop: 22 }}>
                <div className="address-box-header">
                  <div className="addr-header-text">
                    <label className="addr-title-label">
                      <FiMapPin className="pin-icon" /> Sổ Địa Chỉ Giao Hàng &amp; Nhận Hàng
                    </label>
                    <span className="addr-desc-hint">
                      Quản lý các địa chỉ giao hàng để chọn nhanh khi thanh toán đơn hàng.
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn-add-new-addr"
                    onClick={() => setShowAddAddrModal(true)}
                  >
                    <FiPlus size={14} /> Thêm Địa Chỉ Mới
                  </button>
                </div>

                {savedAddresses && savedAddresses.length > 0 ? (
                  <div className="saved-address-list">
                    <div className="addr-cards-grid">
                      {savedAddresses.map((addr) => {
                        const isSelected = Boolean(addr.isDefault) || (profileForm.diaChi && profileForm.diaChi.trim() === addr.diaChi.trim());
                        return (
                          <div
                            key={addr.id}
                            className={`addr-select-card ${isSelected ? 'active-selected' : ''}`}
                          >
                            <div className="addr-card-top">
                              <div className="addr-card-user">
                                <strong>{addr.hoTen || profileForm.hoTen || customer?.taiKhoan}</strong>
                                <span className="addr-card-tel">• {addr.soDienThoai || profileForm.soDienThoai || 'Chưa có SĐT'}</span>
                              </div>
                              {addr.isDefault && <span className="addr-status-badge default">Mặc Định</span>}
                            </div>
                            <p className="addr-card-detail">{addr.diaChi}</p>
                            <div className="addr-card-bottom">
                              <button
                                type="button"
                                className={`btn-choose-addr ${addr.isDefault ? 'chosen' : ''}`}
                                onClick={() => handleSetDefaultAddress(addr)}
                              >
                                {addr.isDefault ? '✓ Đang làm mặc định' : 'Đặt làm mặc định'}
                              </button>
                              <button
                                type="button"
                                className="btn-remove-addr"
                                onClick={() => handleDeleteSavedAddress(addr.id)}
                                title="Xóa địa chỉ này"
                              >
                                <FiTrash2 size={13} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="no-saved-addr-notice">
                    <FiMapPin size={22} color="#94a3b8" />
                    <div>
                      <strong>Chưa có địa chỉ giao hàng nào được lưu</strong>
                      <p>Nhấn nút <strong>+ Thêm Địa Chỉ Mới</strong> ở góc phải để thêm địa chỉ nhận hàng của bạn.</p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: VÍ ĐIỆN TỬ CTUT PAY (TIỀN THẬT - NẠP & CHUYỂN TRỰC TIẾP) */}
          {activeTab === 'wallet' && (
            <div className="tab-pane wallet-pane">
              <div className="pane-header pane-header-flex">
                <div>
                  <h3>
                    Ví Điện Tử CTUT Pay{' '}
                    <small className="real-wallet-badge">Tiền Thật • PostgreSQL</small>
                  </h3>
                  <p>
                    Nạp tiền qua VietQR / MoMo (xác nhận giao dịch thật), chuyển tiền trực tiếp giữa các tài khoản và thanh toán đơn hàng.
                  </p>
                </div>
                <button
                  type="button"
                  className="btn-refresh-wallet"
                  onClick={() => loadWalletData(false)}
                  disabled={walletLoading}
                >
                  <FiRefreshCw /> {walletLoading ? 'Đang tải...' : 'Làm mới số dư'}
                </button>
              </div>

              <div className="wallet-card-hero real-hero">
                <div className="wallet-card-chip">
                  <span className="card-brand">CTUT GEAR PAY • TÀI KHOẢN TIỀN THẬT</span>
                  <span className="wallet-status-pill">{walletData.trangThai || 'ACTIVE'}</span>
                </div>
                <div className="wallet-card-body">
                  <span className="wallet-label">SỐ DƯ KHẢ DỤNG HIỆN TẠI</span>
                  <h2 className="wallet-amount">{Number(walletData.soDu || 0).toLocaleString('vi-VN')} đ</h2>
                  <span className="wallet-holder">
                    CHỦ VÍ: {(profileForm.hoTen || customer?.hoTen || customer?.taiKhoan || '').toUpperCase()} (@{customer?.taiKhoan})
                  </span>
                </div>
                <div className="wallet-hero-actions">
                  <button
                    type="button"
                    className="btn-hero-topup"
                    onClick={() => {
                      setActiveTopUpOrder(null);
                      setTopUpCheckHint('');
                      setShowTopUpModal(true);
                    }}
                  >
                    <FiArrowDownLeft /> Nạp Tiền Vào Ví
                  </button>
                  <button
                    type="button"
                    className="btn-hero-transfer"
                    onClick={() => setShowTransferModal(true)}
                  >
                    <FiArrowUpRight /> Chuyển Tiền P2P
                  </button>
                </div>
              </div>

              {/* Thanh theo dõi nếu đang có lệnh nạp tiền PENDING */}
              {(() => {
                const pendingTx = walletData.transactions.find(
                  (t) => t.loaiGiaoDich === 'NAP_TIEN' && t.trangThai === 'PENDING'
                );
                if (!pendingTx) return null;
                return (
                  <div className="wallet-pending-tracker-bar">
                    <div className="tracker-bar-info">
                      <span className="tracker-pulse-dot" />
                      <div>
                        <strong>
                          Đang chờ xác nhận nạp +{Number(pendingTx.soTien).toLocaleString('vi-VN')} đ ({pendingTx.maGiaoDich})
                        </strong>
                        <p>Hệ thống tự động kiểm tra trạng thái mỗi 3 giây và thông báo ngay khi nhận được tiền.</p>
                      </div>
                    </div>
                    <button
                      type="button"
                      className="btn-reopen-qr"
                      onClick={() => {
                        setActiveTopUpOrder(pendingTx);
                        setTopUpCheckHint('');
                        setShowTopUpModal(true);
                      }}
                    >
                      Xem Mã QR &amp; Theo Dõi
                    </button>
                  </div>
                );
              })()}

              {/* Chỉ hiển thị 3 biến động / thông báo ví gần nhất; xem đầy đủ ở trang Lịch sử ví */}
              <div className="wallet-history-section">
                <div className="history-header-bar">
                  <div>
                    <h4>Thông Báo &amp; Biến Động Ví Gần Nhất</h4>
                    <small className="wallet-recent-sub">
                      Hiển thị tối đa 3 thông báo gần nhất trong ví (tổng {walletData.transactions.length} giao dịch)
                    </small>
                  </div>
                  <Link to="/wallet-history" className="btn-view-all-wallet">
                    Xem tất cả ({walletData.transactions.length}) <FiArrowRight size={14} />
                  </Link>
                </div>

                {recentWalletTransactions.length === 0 ? (
                  <div className="pane-empty-state" style={{ padding: '32px 16px' }}>
                    <FiCreditCard size={40} color="#cbd5e1" />
                    <p>Chưa có biến động hoặc thông báo ví nào phát sinh.</p>
                  </div>
                ) : (
                  <>
                    <div className="wallet-history-list">
                      {recentWalletTransactions.map((tx) => {
                        const isCredit = isCreditWalletTx(tx);
                        const txTime = formatDateTimeVN(tx.ngayTao || tx.createdAt);
                        return (
                          <div
                            key={tx.id || tx.maGiaoDich}
                            className="history-tx-item"
                            style={tx.loaiGiaoDich === 'NAP_TIEN' && tx.trangThai === 'PENDING' ? { cursor: 'pointer' } : undefined}
                            onClick={() => {
                              if (tx.loaiGiaoDich === 'NAP_TIEN' && tx.trangThai === 'PENDING') {
                                setActiveTopUpOrder(tx);
                                setTopUpCheckHint('');
                                setShowTopUpModal(true);
                              }
                            }}
                          >
                            <div className="tx-left">
                              <span className={`tx-icon ${isCredit ? 'DEPOSIT' : 'OUT'}`}>
                                {isCredit ? '+' : '-'}
                              </span>
                              <div>
                                <strong>{getWalletTxTitle(tx)}</strong>
                                <div className="tx-subline">
                                  <span>{tx.maGiaoDich}</span>
                                  {tx.noiDung && <span>• {tx.noiDung}</span>}
                                  {txTime && <span>• {txTime}</span>}
                                </div>
                                {tx.ghiChuAdmin && (
                                  <small className="tx-admin-note">Ghi chú hệ thống: {tx.ghiChuAdmin}</small>
                                )}
                              </div>
                            </div>
                            <div className="tx-right-col">
                              <div className={`tx-amount ${isCredit ? 'DEPOSIT' : 'OUT'}`}>
                                {isCredit ? '+' : '-'}{Number(tx.soTien || 0).toLocaleString('vi-VN')} đ
                              </div>
                              {renderTxBadge(tx.trangThai)}
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {walletData.transactions.length > 3 && (
                      <div className="wallet-history-more-footer">
                        <Link to="/wallet-history" className="btn-wallet-see-more-page">
                          Xem thêm {walletData.transactions.length - 3} biến động ví khác tại Trang Lịch Sử Giao Dịch →
                        </Link>
                      </div>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          {/* TAB MỚI: SẢN PHẨM YÊU THÍCH & ĐÃ XEM GẦN ĐÂY */}
          {activeTab === 'wishlist' && (
            <div className="tab-pane wishlist-pane">
              <div className="pane-header pane-header-flex">
                <div>
                  <h3>Sản Phẩm Yêu Thích &amp; Đã Xem</h3>
                  <p>Lưu nhanh sản phẩm bạn quan tâm hoặc xem lại những mặt hàng vừa ghé qua</p>
                </div>
                <div className="wishlist-toggle-pills">
                  <button
                    type="button"
                    className={`wl-pill ${wishlistSubTab === 'wishlist' ? 'active' : ''}`}
                    onClick={() => setWishlistSubTab('wishlist')}
                  >
                    <FiHeart /> Yêu Thích ({wishlistItems.length})
                  </button>
                  <button
                    type="button"
                    className={`wl-pill ${wishlistSubTab === 'viewed' ? 'active' : ''}`}
                    onClick={() => setWishlistSubTab('viewed')}
                  >
                    <FiEye /> Đã Xem Gần Đây ({viewedItems.length})
                  </button>
                </div>
              </div>

              {(() => {
                const list = wishlistSubTab === 'wishlist' ? wishlistItems : viewedItems;
                if (list.length === 0) {
                  return (
                    <div className="pane-empty-state">
                      <FiHeart size={44} color="#cbd5e1" />
                      <p>
                        {wishlistSubTab === 'wishlist'
                          ? 'Bạn chưa thêm sản phẩm yêu thích nào. Nhấn biểu tượng Trái Tim ở trang chi tiết sản phẩm để lưu!'
                          : 'Bạn chưa xem sản phẩm nào gần đây.'}
                      </p>
                      <Link to="/" className="btn-go-shopping">Khám Phá Sản Phẩm Ngay →</Link>
                    </div>
                  );
                }
                return (
                  <div className="wishlist-grid">
                    {list.map((item) => {
                      const productRouteId = item.id || item.maHangHoa;
                      return (
                        <div key={item.maHangHoa || item.id} className="wishlist-card">
                          <Link to={`/products/${productRouteId}`} className="wl-img-box">
                            <img
                              src={item.hinhAnh || 'https://images.unsplash.com/photo-1587829741301-dc798b83add3?w=400'}
                              alt={item.tenHangHoa}
                            />
                          </Link>
                          <div className="wl-body">
                            <Link to={`/products/${productRouteId}`} className="wl-title">
                              {item.tenHangHoa}
                            </Link>
                            <div className="wl-price">{Number(item.giaBanLe || 0).toLocaleString('vi-VN')} đ</div>
                            {item.tenGianHang && <small className="wl-shop">🏪 {item.tenGianHang}</small>}
                            <div className="wl-actions">
                              <Link to={`/products/${productRouteId}`} className="btn-wl-view">
                                Xem Chi Tiết
                              </Link>
                              {wishlistSubTab === 'wishlist' && (
                                <button
                                  type="button"
                                  className="btn-wl-remove"
                                  onClick={() => setWishlistItems(marketplaceService.toggleWishlist(item))}
                                >
                                  Bỏ thích
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                );
              })()}
            </div>
          )}

          {/* TAB MỚI: TRUNG TÂM THÔNG BÁO HOẠT ĐỘNG */}
          {activeTab === 'notifications' && (
            <div className="tab-pane notifications-pane">
              <div className="pane-header">
                <h3>Thông Báo Của Tôi</h3>
                <p>Cập nhật tự động theo trạng thái đơn hàng, biến động Ví CTUT Pay và ưu đãi đã lưu</p>
              </div>

              {notificationsFeed.length === 0 ? (
                <div className="pane-empty-state">
                  <FiBell size={44} color="#cbd5e1" />
                  <p>Hiện chưa có thông báo hoạt động mới nào.</p>
                </div>
              ) : (
                <div className="notif-feed-list">
                  {notificationsFeed.map((n) => (
                    <div
                      key={n.id}
                      className={`notif-feed-item ${n.category}`}
                      onClick={() => setActiveTab(n.targetTab)}
                    >
                      <div className="notif-icon-dot">
                        {n.category === 'wallet' && <FiCreditCard />}
                        {n.category === 'order' && <FiPackage />}
                        {n.category === 'voucher' && <FiTag />}
                      </div>
                      <div className="notif-content">
                        <strong>{n.title}</strong>
                        <p>{n.detail}</p>
                        {n.time && <small>{n.time}</small>}
                      </div>
                      <FiArrowRight className="notif-arrow" />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB MỚI: BẢO MẬT & ĐỔI MẬT KHẨU */}
          {activeTab === 'security' && (
            <div className="tab-pane security-pane">
              <div className="pane-header">
                <h3>Bảo Mật Tài Khoản &amp; Mật Khẩu</h3>
                <p>Bảo vệ tài khoản mua sắm và giao dịch Ví CTUT Pay bằng mật khẩu mạnh</p>
              </div>

              <div className="security-summary-grid">
                <div className="sec-status-card">
                  <FiCheckCircle color="#16a34a" size={22} />
                  <div>
                    <strong>Tài khoản đã kích hoạt</strong>
                    <p>Tên đăng nhập: @{customer?.taiKhoan} • Email: {profileForm.email || customer?.email}</p>
                  </div>
                </div>
                <div className="sec-status-card">
                  <FiUser color="#ee4d2d" size={22} />
                  <div>
                    <strong>Thông tin định danh hồ sơ ({profileCompletionPct}%)</strong>
                    <p>
                      <Link to="/profile/edit">Cập nhật tại trang Chỉnh sửa &amp; Hoàn thiện hồ sơ →</Link>
                    </p>
                  </div>
                </div>
              </div>

              <div className="password-change-box" style={{ marginTop: 24, borderTop: 'none', paddingTop: 0 }}>
                <h4><FiLock /> Đổi Mật Khẩu Đăng Nhập</h4>
                <form onSubmit={handleChangePassword} className="pass-form-grid">
                  <input
                    type="password"
                    required
                    placeholder="Mật khẩu hiện tại"
                    value={passwordForm.matKhauCu}
                    onChange={(e) => setPasswordForm({ ...passwordForm, matKhauCu: e.target.value })}
                  />
                  <input
                    type="password"
                    required
                    placeholder="Mật khẩu mới (tối thiểu 6 ký tự)"
                    value={passwordForm.matKhauMoi}
                    onChange={(e) => setPasswordForm({ ...passwordForm, matKhauMoi: e.target.value })}
                  />
                  <input
                    type="password"
                    required
                    placeholder="Nhập lại mật khẩu mới"
                    value={passwordForm.xacNhanMatKhau}
                    onChange={(e) => setPasswordForm({ ...passwordForm, xacNhanMatKhau: e.target.value })}
                  />
                  <button type="submit" className="btn-update-pass">Cập Nhật Mật Khẩu</button>
                </form>
              </div>
            </div>
          )}

          {/* TAB 3: ĐƠN MUA CỦA TÔI */}
          {activeTab === 'orders' && (
            <div className="tab-pane orders-pane">
              <div className="pane-header">
                <h3>Đơn Mua Của Tôi</h3>
                <p>Theo dõi quá trình đóng gói từ kho riêng của từng shop và hành trình bưu tá giao nhận</p>
              </div>

              <div className="orders-filter-bar">
                {[
                  { key: 'ALL', label: 'Tất Cả' },
                  { key: 'PENDING', label: 'Chờ Xác Nhận' },
                  { key: 'CONFIRMED', label: 'Đã Tiếp Nhận' },
                  { key: 'DELIVERING', label: 'Đang Vận Chuyển' },
                  { key: 'COMPLETED', label: 'Đã Giao Thành Công' },
                  { key: 'CANCELLED', label: 'Đã Hủy' }
                ].map((tab) => (
                  <button
                    key={tab.key}
                    className={`order-tab-btn ${orderFilter === tab.key ? 'active' : ''}`}
                    onClick={() => setOrderFilter(tab.key)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {loadingOrders ? (
                <div className="pane-loading"><div className="spinner"></div> Đang tải đơn hàng...</div>
              ) : filteredOrders.length === 0 ? (
                <div className="pane-empty-state">
                  <FiPackage size={48} color="#cbd5e1" />
                  <p>Chưa có đơn hàng nào trong mục này.</p>
                  <Link to="/" className="btn-go-shopping">Khám Phá Sản Phẩm Ngay →</Link>
                </div>
              ) : (
                <div className="profile-orders-list">
                  {filteredOrders.map((ord) => {
                    const st = getOrderStatusMeta(ord);
                    const totalPaid = getOrderAmount(ord);
                    const paidLabel = ord.trangThaiThanhToan === 'PAID' || ord.trangThaiThanhToan === 'ĐÃ THANH TOÁN'
                      ? 'Đã thanh toán'
                      : ord.trangThaiThanhToan || 'Chờ thanh toán';
                    const itemCount = Array.isArray(ord.chiTietDonHangs) ? ord.chiTietDonHangs.length : 0;
                    return (
                      <div key={ord.id || ord.maDonHang} className="profile-order-card">
                        <div className="order-card-top">
                          <span className="order-shop-tag">🏪 {resolveOrderShopName(ord, storesById)}</span>
                          <span className={`order-status-badge ${st.cls}`}>{st.label}</span>
                        </div>
                        <div className="order-items-snippet">
                          <div className="order-code-text">
                            Mã Đơn: <strong>#{ord.maDonHang || `ORD-${ord.id}`}</strong>
                            {itemCount > 0 && <span className="order-item-count"> • {itemCount} sản phẩm</span>}
                          </div>
                          <div className="order-date-text">
                            <FiClock size={12} /> {formatDateTimeVN(ord.createdAt || ord.ngayTao) || 'Vừa đặt'}
                          </div>
                          <div className="order-money-text">
                            Tổng thanh toán:{' '}
                            <strong className="order-money-highlight">
                              {totalPaid.toLocaleString('vi-VN')} đ
                            </strong>
                            <span className="order-pay-method">
                              {' '}• {ord.phuongThucThanhToan || 'COD'} ({paidLabel})
                            </span>
                          </div>
                        </div>
                        <div className="order-actions-bottom">
                          <Link to="/my-orders" className="btn-detail-link">Xem Chi Tiết &amp; Vận Chuyển →</Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: KHO VOUCHER & ƯU ĐÃI ĐÃ LƯU */}
          {activeTab === 'vouchers' && (
            <div className="tab-pane vouchers-pane">
              <div className="pane-header">
                <div className="profile-v-header-row">
                  <div>
                    <h3>Kho Voucher & Mã Giảm Giá Đã Lưu ({savedVouchers.length})</h3>
                    <p>Các mã ưu đãi độc quyền từ Gian Hàng và Toàn Sàn đã được lưu vào ví của bạn</p>
                  </div>
                  <Link to="/vouchers" className="btn-collect-more-v">
                    + Thu Thập Thêm Mã
                  </Link>
                </div>
              </div>

              {savedVouchers.length === 0 ? (
                <div className="empty-profile-vouchers">
                  <FiTag size={48} className="empty-v-icon" />
                  <h4>Ví voucher của bạn đang trống</h4>
                  <p>Hãy dạo quanh các gian hàng và kho voucher toàn sàn để thu thập những ưu đãi giảm giá tốt nhất!</p>
                  <Link to="/vouchers" className="btn-explore-vouchers">Khám Phá Kho Voucher</Link>
                </div>
              ) : (
                <div className="saved-vouchers-grid">
                  {savedVouchers.map((v) => (
                    <div key={v.id || v.maVoucher} className="saved-voucher-box">
                      <div className="v-box-left">
                        <span className="v-box-pct">GIẢM {v.phanTramGiam}%</span>
                        <small>Tối đa {Number(v.giamToiDa || 50000).toLocaleString('vi-VN')} đ</small>
                      </div>
                      <div className="v-box-right">
                        <div className="v-box-header">
                          <span className="v-box-code">{v.maVoucher}</span>
                          <button
                            type="button"
                            className="btn-trash-v"
                            onClick={() => handleRemoveSavedVoucher(v.maVoucher)}
                            title="Xóa voucher này"
                          >
                            <FiTrash2 size={13} />
                          </button>
                        </div>
                        <p className="v-box-desc">{v.moTa || `Đơn tối thiểu ${Number(v.donHangToiThieu || 150000).toLocaleString('vi-VN')} đ`}</p>
                        <span className="v-box-store">
                          {v.cuaHangId ? (
                            <>🏪 {v.storeName || `Gian hàng #${v.cuaHangId}`}</>
                          ) : (
                            <>🌐 Áp dụng toàn sàn</>
                          )}
                        </span>
                        <div className="v-box-actions-row">
                          <button
                            type="button"
                            className="btn-copy-v-pill"
                            onClick={() => handleCopyVoucher(v.maVoucher)}
                          >
                            <FiCopy size={12} /> Sao Chép
                          </button>
                          <Link
                            to="/cart"
                            state={{ autoApplyCode: v.maVoucher, targetShopId: v.cuaHangId }}
                            className="btn-use-now"
                          >
                            Dùng Ngay →
                          </Link>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 5: TRÒ CHUYỆN VỚI CỬA HÀNG (SHOPEE-LIKE MULTI-STORE CHAT) */}
          {activeTab === 'chat' && (
            <div className="tab-pane chat-pane">
              <div className="pane-header">
                <h3>Trò Chuyện Trực Tuyến Với Cửa Hàng</h3>
                <p>Trao đổi trực tiếp với từng Gian hàng đối tác về tồn kho, bảo hành và chính sách giao nhận</p>
              </div>

              <div className="shopee-chat-window">
                {/* Cột Trái: Danh Sách Cửa Hàng Chat */}
                <div className="chat-store-list">
                  <div className="store-list-header">
                    <span>Đoạn Hội Thoại ({chatStores.length})</span>
                  </div>
                  <div className="store-items-scroll">
                    {chatStores.map((store) => (
                      <div
                        key={store.id}
                        className={`chat-store-item ${selectedChatStore?.id === store.id ? 'active' : ''}`}
                        onClick={() => setSelectedChatStore(store)}
                      >
                        <div className="store-chat-avatar">
                          <img src={store.avatar} alt={store.name} />
                          <span className="active-dot"></span>
                        </div>
                        <div className="store-chat-meta">
                          <strong>{store.name}</strong>
                          <small>{store.status}</small>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Cột Phải: Khung Hội Thoại Đang Chọn */}
                <div className="chat-conversation-pane">
                  {selectedChatStore ? (
                    <>
                      <div className="convo-header">
                        <div className="convo-store-info">
                          <img src={selectedChatStore.avatar} alt={selectedChatStore.name} />
                          <div>
                            <h4>{selectedChatStore.name}</h4>
                            <span>{selectedChatStore.status}</span>
                          </div>
                        </div>
                        {selectedChatStore.id > 0 && (
                          <Link to={`/stores/${selectedChatStore.id}`} className="btn-view-shop-convo">
                            Xem Shop →
                          </Link>
                        )}
                      </div>

                      <div className="convo-messages-body">
                        {(chatMessages[selectedChatStore.id] || []).map((msg) => (
                          <div
                            key={msg.id}
                            className={`convo-msg-row ${msg.sender === 'user' ? 'outgoing' : 'incoming'}`}
                          >
                            <div className="convo-msg-bubble">
                              <span className="msg-sender-name">{msg.senderName}</span>
                              <p>{msg.text}</p>
                              <span className="msg-time">{msg.time}</span>
                            </div>
                          </div>
                        ))}

                        {isStoreTyping && (
                          <div className="convo-msg-row incoming">
                            <div className="convo-typing-bubble">
                              <span></span><span></span><span></span>
                            </div>
                          </div>
                        )}
                      </div>

                      {/* Gợi ý câu hỏi nhanh 1 chạm */}
                      <div className="quick-chat-prompts-bar">
                        {QUICK_CHAT_PROMPTS.map((prompt, idx) => (
                          <button
                            key={idx}
                            className="btn-quick-prompt"
                            onClick={() => handleSendChatMessage(prompt)}
                          >
                            {prompt}
                          </button>
                        ))}
                      </div>

                      {/* Thanh nhập tin nhắn */}
                      <div className="convo-input-row">
                        <input
                          type="text"
                          placeholder={`Nhập tin nhắn gửi tới ${selectedChatStore.name}...`}
                          value={inputMessage}
                          onChange={(e) => setInputMessage(e.target.value)}
                          onKeyDown={(e) => e.key === 'Enter' && handleSendChatMessage()}
                        />
                        <button
                          className="btn-send-convo"
                          onClick={() => handleSendChatMessage()}
                          disabled={!inputMessage.trim()}
                        >
                          <FiSend size={16} /> Gửi
                        </button>
                      </div>
                    </>
                  ) : (
                    <div className="no-convo-selected">
                      <p>Vui lòng chọn một cửa hàng ở danh sách bên trái để bắt đầu trò chuyện.</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: ĐÁNH GIÁ & KHIẾU NẠI BÁO LỖI (PHẢN HỒI) */}
          {activeTab === 'feedback' && (
            <div className="tab-pane feedback-pane">
              <div className="pane-header">
                <h3>Phản Hồi & Khiếu Nại Báo Lỗi</h3>
                <p>Theo dõi các yêu cầu hỗ trợ kỹ thuật và phiếu khiếu nại đã gửi tới Ban Quản Trị</p>
              </div>

              <div className="tickets-summary-section">
                <h4>Phiếu Tiếp Nhận Đã Tạo ({supportTickets.length}):</h4>
                {supportTickets.length === 0 ? (
                  <div className="pane-empty-state">
                    <FiShield size={48} color="#cbd5e1" />
                    <p>Hiện bạn chưa có khiếu nại hay báo lỗi nào đang xử lý.</p>
                  </div>
                ) : (
                  <div className="tickets-grid">
                    {supportTickets.map((tk) => (
                      <div key={tk.ticketId} className="ticket-item-card">
                        <div className="tk-header">
                          <span className="tk-id">#{tk.ticketId}</span>
                          <span className="tk-status-pill">{tk.status}</span>
                        </div>
                        <div className="tk-cat"><strong>Vấn đề:</strong> {tk.category}</div>
                        <div className="tk-desc">{tk.description}</div>
                        <div className="tk-meta">
                          <span>Mã Đơn: {tk.orderId || 'N/A'}</span>
                          <span><FiClock size={11} /> {tk.createdAt}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 7: ĐĂNG KÝ MỞ GIAN HÀNG / QUẢN LÝ GIAN HÀNG CỦA TÔI */}
          {activeTab === 'seller' && (
            <div className="tab-pane seller-pane">
              {myStore ? (
                /* GIAO DIỆN KHI ĐÃ CÓ GIAN HÀNG */
                <div className="my-store-active-view">
                  <div className="pane-header">
                    <div className="pane-header-title-row">
                      <div>
                        <h3>Gian Hàng Của Tôi</h3>
                        <p>Tài khoản của bạn đã được kích hoạt chức năng <strong>Người Bán Hàng</strong> và liên kết với Kho Riêng.</p>
                      </div>
                      <span className="badge-seller-active">
                        <FiCheckCircle /> ĐANG HOẠT ĐỘNG
                      </span>
                    </div>
                  </div>

                  {/* Thẻ thông tin tổng quan gian hàng */}
                  <div className="my-store-summary-card">
                    <div className="store-avatar-wrap">
                      <img
                        src={myStore.anhDaiDienShop || 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=200'}
                        alt={myStore.tenKho}
                      />
                    </div>
                    <div className="store-summary-details">
                      <div className="store-badges">
                        <span className="store-type-badge">🏬 KHO CỬA HÀNG RIÊNG</span>
                        <span className="store-code-badge">Mã Kho: {myStore.maKho}</span>
                        <span className="store-id-badge">ID: #{myStore.id}</span>
                      </div>
                      <h2 className="store-display-name">{myStore.tenKho}</h2>
                      <p className="store-intro">{myStore.moTaGianHang || 'Gian hàng phân phối chính hãng thuộc hệ sinh thái CTUT Gear.'}</p>

                      <div className="store-meta-grid">
                        <div className="meta-item">
                          <FiMapPin /> <span>Địa chỉ kho: <strong>{myStore.diaChi || 'Cần Thơ'}</strong></span>
                        </div>
                        <div className="meta-item">
                          <FiPhone /> <span>Hotline: <strong>{myStore.soDienThoai || 'Chưa cập nhật'}</strong></span>
                        </div>
                        <div className="meta-item">
                          <FiMail /> <span>Email: <strong>{myStore.email || `${customer?.taiKhoan}@seller.ctutgear.vn`}</strong></span>
                        </div>
                        <div className="meta-item">
                          <FiBox /> <span>Sức chứa kho: <strong>{myStore.sucChuaToiDa || 1000} kiện hàng</strong></span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Banner Chuyển Hướng Nhanh Vào Kênh Người Bán */}
                  <div className="enter-seller-channel-banner">
                    <div className="banner-text">
                      <h4>🚀 Cổng Quản Trị Kênh Người Bán (Seller Portal)</h4>
                      <p>
                        Truy cập Dashboard chuyên biệt để ký hợp đồng nhập hàng từ Kho Tổng, đăng bán sản phẩm lên sàn,
                        xử lý các đơn đặt của khách hàng và phát hành voucher khuyến mãi shop.
                      </p>
                    </div>
                    <Link to="/seller" className="btn-enter-seller-portal">
                      <FiShoppingBag /> VÀO KÊNH NGƯỜI BÁN NGAY →
                    </Link>
                  </div>

                  {/* Lối tắt các chức năng người bán */}
                  <div className="seller-quick-actions-section">
                    <h4>Các Chức Năng Bán Hàng Nhanh:</h4>
                    <div className="seller-shortcuts-grid">
                      <Link to="/seller/contracts" className="seller-shortcut-card">
                        <div className="sc-icon icon-contract"><FiFileText /></div>
                        <div className="sc-info">
                          <strong>Ký Hợp Đồng Kho Tổng</strong>
                          <p>Ký số hợp đồng B2B để nhập hàng về kho riêng</p>
                        </div>
                      </Link>

                      <Link to="/seller/products" className="seller-shortcut-card">
                        <div className="sc-icon icon-product"><FiBox /></div>
                        <div className="sc-info">
                          <strong>Hàng Hóa & Đăng Bán</strong>
                          <p>Bật / Tắt mở bán và định giá niêm yết lên sàn</p>
                        </div>
                      </Link>

                      <Link to="/seller/orders" className="seller-shortcut-card">
                        <div className="sc-icon icon-order"><FiPackage /></div>
                        <div className="sc-info">
                          <strong>Đơn Hàng Cần Giao</strong>
                          <p>Tiếp nhận, đóng gói và điều phối bưu tá lấy hàng</p>
                        </div>
                      </Link>

                      <Link to="/seller/vouchers" className="seller-shortcut-card">
                        <div className="sc-icon icon-voucher"><FiTag /></div>
                        <div className="sc-info">
                          <strong>Voucher Khuyến Mãi</strong>
                          <p>Tạo mã giảm giá độc quyền cho gian hàng</p>
                        </div>
                      </Link>

                      <Link to="/seller/settings" className="seller-shortcut-card">
                        <div className="sc-icon icon-settings"><FiSettings /></div>
                        <div className="sc-info">
                          <strong>Hồ Sơ Gian Hàng</strong>
                          <p>Tùy chỉnh logo, mô tả và hotline hiển thị</p>
                        </div>
                      </Link>

                      <Link to={`/stores/${myStore.id}`} className="seller-shortcut-card">
                        <div className="sc-icon icon-viewshop"><FiShoppingBag /></div>
                        <div className="sc-info">
                          <strong>Xem Trang Shop Trên Sàn</strong>
                          <p>Xem giao diện gian hàng dưới góc nhìn người mua</p>
                        </div>
                      </Link>
                    </div>
                  </div>

                  <div className="dual-role-notice-card">
                    <span className="dual-icon">💡</span>
                    <div>
                      <strong>Cơ Chế Tài Khoản Kép (Single Account B2B2C):</strong>
                      <p>
                        Bạn không cần đăng xuất hay đổi tài khoản khác. Tài khoản <strong>@{customer?.taiKhoan}</strong>
                        của bạn có thể vừa thoải mái mua sắm các sản phẩm khác trên sàn, vừa quản lý kinh doanh gian hàng của chính mình!
                      </p>
                    </div>
                  </div>
                </div>
              ) : (
                /* GIAO DIỆN FORM ĐĂNG KÝ MỞ GIAN HÀNG KHI CHƯA CÓ */
                <div className="store-onboarding-wrapper">
                  <div className="pane-header">
                    <h3>Đăng Ký Mở Gian Hàng Bán Hàng</h3>
                    <p>Kích hoạt tính năng kinh doanh trên Sàn CTUT Gear từ chính tài khoản khách hàng của bạn</p>
                  </div>

                  {/* Giới thiệu quy trình 3 bước */}
                  <div className="onboarding-steps-row">
                    <div className="step-card">
                      <div className="step-num">1</div>
                      <div className="step-text">
                        <strong>Tạo Kho Riêng Của Shop</strong>
                        <p>Hệ thống tự động cấp phát một Kho Cửa Hàng riêng biệt trên hệ sinh thái WMS.</p>
                      </div>
                    </div>
                    <div className="step-card">
                      <div className="step-num">2</div>
                      <div className="step-text">
                        <strong>Ký Hợp Đồng Cung Ứng Số</strong>
                        <p>Ký hợp đồng B2B với Kho Tổng Trung Tâm để nhập hàng chính hãng về kho shop.</p>
                      </div>
                    </div>
                    <div className="step-card">
                      <div className="step-num">3</div>
                      <div className="step-text">
                        <strong>Đăng Bán & Nhận Doanh Thu</strong>
                        <p>Chủ động định giá, mở bán sản phẩm trên Marketplace và nhận đơn hàng tự động.</p>
                      </div>
                    </div>
                  </div>

                  {/* Form Đăng Ký Gian Hàng */}
                  <form onSubmit={handleRegisterStore} className="store-register-form">
                    <div className="form-grid-2">
                      <div className="form-group-field">
                        <label>Tên Gian Hàng / Cửa Hàng Hiển Thị *</label>
                        <input
                          type="text"
                          required
                          placeholder="ví dụ: CTUT Gaming Gear Cần Thơ / Apple Store CTUT"
                          value={storeForm.tenKho}
                          onChange={handleStoreNameChange}
                        />
                        <small className="field-hint">Tên này sẽ hiển thị cho mọi khách mua sắm trên sàn.</small>
                      </div>

                      <div className="form-group-field">
                        <label>Mã Kho Hàng Của Shop (Hệ thống gợi ý) *</label>
                        <input
                          type="text"
                          required
                          placeholder="ví dụ: STORE-GEARCANTHO"
                          value={storeForm.maKho}
                          onChange={(e) => setStoreForm({ ...storeForm, maKho: e.target.value.toUpperCase() })}
                        />
                        <small className="field-hint">Mã định danh kho độc lập để liên kết với Kho Tổng WMS.</small>
                      </div>
                    </div>

                    <div className="form-grid-2">
                      <div className="form-group-field">
                        <label>Địa Chỉ Kho Hàng / Cửa Hàng Của Bạn *</label>
                        <input
                          type="text"
                          required
                          placeholder="ví dụ: 256 Nguyễn Văn Cừ, P. An Hòa, TP. Cần Thơ"
                          value={storeForm.diaChi}
                          onChange={(e) => setStoreForm({ ...storeForm, diaChi: e.target.value })}
                        />
                      </div>

                      <div className="form-group-field">
                        <label>Số Điện Thoại Hotline / Zalo Tư Vấn *</label>
                        <input
                          type="tel"
                          required
                          placeholder="0901234567"
                          value={storeForm.soDienThoai}
                          onChange={(e) => setStoreForm({ ...storeForm, soDienThoai: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="form-grid-2">
                      <div className="form-group-field">
                        <label>Email Liên Hệ Kinh Doanh</label>
                        <input
                          type="email"
                          placeholder={`${customer?.taiKhoan || 'shop'}@seller.ctutgear.vn`}
                          value={storeForm.email}
                          onChange={(e) => setStoreForm({ ...storeForm, email: e.target.value })}
                        />
                      </div>

                      <div className="form-group-field">
                        <label>Sức Chứa Kho Hàng Tối Đa (Số lượng kiện hàng)</label>
                        <input
                          type="number"
                          min="100"
                          max="50000"
                          value={storeForm.sucChuaToiDa}
                          onChange={(e) => setStoreForm({ ...storeForm, sucChuaToiDa: e.target.value })}
                        />
                      </div>
                    </div>

                    <div className="form-group-field">
                      <label>Đường Dẫn Ảnh Đại Diện / Logo Shop (URL)</label>
                      <input
                        type="url"
                        placeholder="https://images.unsplash.com/... (Để trống để dùng logo mặc định)"
                        value={storeForm.anhDaiDienShop}
                        onChange={(e) => setStoreForm({ ...storeForm, anhDaiDienShop: e.target.value })}
                      />
                    </div>

                    <div className="form-group-field">
                      <label>Mô Tả & Giới Thiệu Gian Hàng</label>
                      <textarea
                        rows="3"
                        placeholder="Giới thiệu về thế mạnh, chính sách bảo hành 1 đổi 1, cam kết hàng chính hãng..."
                        value={storeForm.moTaGianHang}
                        onChange={(e) => setStoreForm({ ...storeForm, moTaGianHang: e.target.value })}
                      />
                    </div>

                    <div className="store-terms-agreement">
                      <label className="checkbox-wrap">
                        <input
                          type="checkbox"
                          checked={agreedStoreTerms}
                          onChange={(e) => setAgreedStoreTerms(e.target.checked)}
                          required
                        />
                        <span>
                          Tôi cam kết tuân thủ <strong>Quy chế hoạt động Sàn TMĐT CTUT Gear</strong>,
                          chỉ bán hàng chính hãng nhập từ hệ thống Chuỗi Cung Ứng Kho Vận và bảo vệ quyền lợi người tiêu dùng.
                        </span>
                      </label>
                    </div>

                    <button
                      type="submit"
                      className="btn-submit-register-store"
                      disabled={isRegisteringStore}
                    >
                      <FiShoppingBag /> {isRegisteringStore ? 'Đang Khởi Tạo Kho & Kích Hoạt...' : '🚀 KÍCH HOẠT MỞ GIAN HÀNG & BẮT ĐẦU BÁN HÀNG'}
                    </button>
                  </form>
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {/* Modal Nạp Tiền & Theo Dõi Giao Dịch Vietcombank / MoMo Trực Tiếp */}
      {showTopUpModal && (
        <div className="profile-modal-overlay" onClick={() => setShowTopUpModal(false)}>
          <div className="profile-modal-card wallet-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header-row">
              <h3><FiArrowDownLeft /> Nạp Tiền Vào Ví CTUT Pay</h3>
              <button type="button" className="btn-close-modal" onClick={() => setShowTopUpModal(false)}>
                <FiX size={18} />
              </button>
            </div>

            {!activeTopUpOrder ? (
              <form onSubmit={handleCreateTopUp} className="modal-form-body">
                <div className="modal-field">
                  <label>Chọn nhanh số tiền nạp (VNĐ)</label>
                  <div className="quick-amount-pills">
                    {[1000, 2000, 5000, 10000].map((amt) => (
                      <button
                        type="button"
                        key={amt}
                        className={`quick-amt-btn ${Number(topUpAmount) === amt ? 'selected' : ''}`}
                        onClick={() => setTopUpAmount(String(amt))}
                      >
                        +{Number(amt).toLocaleString('vi-VN')} đ
                      </button>
                    ))}
                  </div>
                </div>

                <div className="modal-field">
                  <label>Hoặc nhập số tiền muốn nạp (tối thiểu 1.000 đ)</label>
                  <input
                    type="number"
                    min="1000"
                    step="1000"
                    required
                    value={topUpAmount}
                    onChange={(e) => setTopUpAmount(e.target.value)}
                    placeholder="VD: 10000"
                  />
                </div>

                <div className="modal-field">
                  <label>Phương thức thanh toán</label>
                  <div className="topup-method-radios">
                    <label className={`method-pill ${topUpMethod === 'BANK_QR' ? 'active' : ''}`}>
                      <input
                        type="radio"
                        name="modalTopUpMethod"
                        value="BANK_QR"
                        checked={topUpMethod === 'BANK_QR'}
                        onChange={(e) => setTopUpMethod(e.target.value)}
                      />
                      VietQR Vietcombank ({walletData.receiverAccountNumber})
                    </label>
                    <label className={`method-pill ${topUpMethod === 'MOMO' ? 'active' : ''}`}>
                      <input
                        type="radio"
                        name="modalTopUpMethod"
                        value="MOMO"
                        checked={topUpMethod === 'MOMO'}
                        onChange={(e) => setTopUpMethod(e.target.value)}
                      />
                      Ví MoMo (IPN)
                    </label>
                  </div>
                </div>

                <div className="modal-field">
                  <label>Ghi chú (tuỳ chọn)</label>
                  <input
                    type="text"
                    value={topUpNote}
                    onChange={(e) => setTopUpNote(e.target.value)}
                    placeholder={`Nạp ví CTUT Pay @${customer?.taiKhoan || ''}`}
                  />
                </div>

                <div className="modal-actions-row">
                  <button type="button" className="btn-modal-cancel" onClick={() => setShowTopUpModal(false)}>
                    Hủy Bỏ
                  </button>
                  <button type="submit" className="btn-modal-save" disabled={isCreatingTopUp}>
                    {isCreatingTopUp ? 'Đang tạo mã QR...' : 'Hiện Mã QR Nạp Tiền'}
                  </button>
                </div>
              </form>
            ) : (
              <div className="modal-form-body">
                {activeTopUpOrder.trangThai === 'COMPLETED' ? (
                  <div className="topup-result-box success">
                    <FiCheckCircle size={44} color="#16a34a" />
                    <h4>Nạp Tiền Thành Công!</h4>
                    <p className="result-money">+{Number(activeTopUpOrder.soTien).toLocaleString('vi-VN')} đ</p>
                    <p>
                      Mã giao dịch <strong>{activeTopUpOrder.maGiaoDich}</strong> đã được xác nhận. Số dư hiện tại:{' '}
                      <strong>{Number(activeTopUpOrder.soDuSau ?? walletData.soDu).toLocaleString('vi-VN')} đ</strong>.
                    </p>
                    <div className="modal-actions-row" style={{ justifyContent: 'center' }}>
                      <button type="button" className="btn-modal-save" onClick={() => setShowTopUpModal(false)}>
                        Hoàn Tất &amp; Về Ví
                      </button>
                    </div>
                  </div>
                ) : activeTopUpOrder.trangThai === 'REJECTED' || activeTopUpOrder.trangThai === 'FAILED' ? (
                  <div className="topup-result-box error">
                    <FiAlertCircle size={44} color="#dc2626" />
                    <h4>Giao Dịch Không Thành Công</h4>
                    <p>
                      Lệnh <strong>{activeTopUpOrder.maGiaoDich}</strong> đang ở trạng thái{' '}
                      <strong>{activeTopUpOrder.trangThai}</strong>.
                    </p>
                    {activeTopUpOrder.ghiChuAdmin && (
                      <p className="reject-reason-text">Lý do: {activeTopUpOrder.ghiChuAdmin}</p>
                    )}
                    <div className="modal-actions-row" style={{ justifyContent: 'center' }}>
                      <button
                        type="button"
                        className="btn-modal-save"
                        onClick={() => {
                          setActiveTopUpOrder(null);
                          setTopUpCheckHint('');
                        }}
                      >
                        Tạo Lệnh Nạp Mới
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="qr-box-head">
                      <strong>Mã lệnh: {activeTopUpOrder.maGiaoDich}</strong>
                      {renderTxBadge(activeTopUpOrder.trangThai)}
                    </div>
                    <p className="qr-amount-text" style={{ margin: '2px 0 6px' }}>
                      Số tiền cần chuyển:{' '}
                      <strong style={{ color: '#dc2626', fontSize: 16 }}>
                        {Number(activeTopUpOrder.soTien).toLocaleString('vi-VN')} đ
                      </strong>
                    </p>
                    {activeTopUpOrder.qrCodeUrl && (
                      <div className="qr-img-wrap">
                        <img src={activeTopUpOrder.qrCodeUrl} alt="QR Nạp Ví Vietcombank" />
                      </div>
                    )}
                    <div className="bank-transfer-info">
                      {activeTopUpOrder.phuongThuc === 'MOMO' ? (
                        <>
                          <div><span>Ví MoMo nhận:</span> <strong>{walletData.momoAccountNumber}</strong></div>
                          <div><span>Chủ ví MoMo:</span> <strong>{walletData.momoAccountName}</strong></div>
                        </>
                      ) : (
                        <>
                          <div><span>Ngân hàng:</span> <strong>{walletData.receiverBankName}</strong></div>
                          <div>
                            <span>STK nhận:</span>{' '}
                            <strong>
                              {walletData.receiverAccountNumber}{' '}
                              <button
                                type="button"
                                className="btn-copy-inline"
                                onClick={() => {
                                  navigator.clipboard.writeText(walletData.receiverAccountNumber);
                                  showToast('📋 Đã sao chép STK VCB!');
                                }}
                              >
                                <FiCopy size={12} />
                              </button>
                            </strong>
                          </div>
                          <div><span>Chủ TK:</span> <strong>{walletData.receiverAccountName}</strong></div>
                        </>
                      )}
                      <div>
                        <span>Nội dung CK bắt buộc:</span>{' '}
                        <strong style={{ color: '#ee4d2d' }}>
                          {activeTopUpOrder.maGiaoDich?.startsWith('NAP-')
                            ? `NAPVI ${activeTopUpOrder.maGiaoDich}`
                            : `DOAN ${activeTopUpOrder.maGiaoDich}`}{' '}
                          <button
                            type="button"
                            className="btn-copy-inline"
                            onClick={() => {
                              const memo = activeTopUpOrder.maGiaoDich?.startsWith('NAP-')
                                ? `NAPVI ${activeTopUpOrder.maGiaoDich}`
                                : `DOAN ${activeTopUpOrder.maGiaoDich}`;
                              navigator.clipboard.writeText(memo);
                              showToast('📋 Đã sao chép nội dung chuyển khoản!');
                            }}
                          >
                            <FiCopy size={12} />
                          </button>
                        </strong>
                      </div>
                    </div>

                    {activeTopUpOrder.payUrl && (
                      <a
                        href={activeTopUpOrder.payUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="btn-open-momo-link"
                      >
                        <FiExternalLink /> Mở Cổng Thanh Toán MoMo
                      </a>
                    )}

                    <div className="live-polling-status">
                      <span className="tracker-pulse-dot" />
                      <span>Đang lắng nghe Webhook SePay/Casso mỗi 2 giây — tiền sẽ tự cộng sau 1–3s...</span>
                    </div>

                    {topUpCheckHint && <div className="topup-check-hint">{topUpCheckHint}</div>}

                    <div className="modal-actions-row">
                      <button
                        type="button"
                        className="btn-modal-cancel"
                        onClick={() => {
                          setActiveTopUpOrder(null);
                          setTopUpCheckHint('');
                        }}
                      >
                        Tạo Lệnh Khác
                      </button>
                      <button
                        type="button"
                        className="btn-modal-save"
                        disabled={isCheckingTopUp}
                        onClick={() => checkTopUpProgress(activeTopUpOrder.maGiaoDich, true)}
                      >
                        <FiRefreshCw /> {isCheckingTopUp ? 'Đang kiểm tra...' : 'Kiểm Tra Đã Nhận Tiền Chưa'}
                      </button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal Chuyển Tiền P2P Giữa Các Tài Khoản */}
      {showTransferModal && (
        <div className="profile-modal-overlay" onClick={() => setShowTransferModal(false)}>
          <div className="profile-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header-row">
              <h3><FiArrowUpRight /> Chuyển Tiền Trực Tiếp P2P</h3>
              <button type="button" className="btn-close-modal" onClick={() => setShowTransferModal(false)}>
                <FiX size={18} />
              </button>
            </div>
            <form onSubmit={handleTransferSubmit} className="modal-form-body">
              <div className="modal-balance-pill">
                Số dư khả dụng: <strong>{Number(walletData.soDu || 0).toLocaleString('vi-VN')} đ</strong>
              </div>
              <div className="modal-field">
                <label>Tên đăng nhập người nhận (username)</label>
                <input
                  type="text"
                  required
                  value={transferForm.taiKhoanNhan}
                  onChange={(e) => setTransferForm({ ...transferForm, taiKhoanNhan: e.target.value })}
                  placeholder="VD: hungbakkka"
                />
                {recipientPreview.status === 'loading' && (
                  <small style={{ color: '#64748b' }}>{recipientPreview.message}</small>
                )}
                {recipientPreview.status === 'ok' && recipientPreview.data && (
                  <small style={{ color: '#15803d', fontWeight: 700 }}>
                    ✓ Người nhận: {recipientPreview.data.hoTen || recipientPreview.data.taiKhoan} (@{recipientPreview.data.taiKhoan})
                  </small>
                )}
                {recipientPreview.status === 'error' && (
                  <small style={{ color: '#dc2626', fontWeight: 600 }}>⚠ {recipientPreview.message}</small>
                )}
              </div>
              <div className="modal-field">
                <label>Số tiền muốn chuyển (VNĐ, tối thiểu 1.000 đ)</label>
                <input
                  type="number"
                  min="1000"
                  step="1000"
                  required
                  value={transferForm.soTien}
                  onChange={(e) => setTransferForm({ ...transferForm, soTien: e.target.value })}
                  placeholder="VD: 5000"
                />
              </div>
              <div className="modal-field">
                <label>Lời nhắn chuyển tiền</label>
                <textarea
                  rows={2}
                  value={transferForm.noiDung}
                  onChange={(e) => setTransferForm({ ...transferForm, noiDung: e.target.value })}
                  placeholder="VD: Chuyển tiền mua hàng..."
                />
              </div>
              {Number(walletData.soDu || 0) <= 0 && (
                <small className="transfer-zero-hint">
                  Số dư ví đang là 0 đ. Hãy nạp tiền trước khi thực hiện chuyển khoản.
                </small>
              )}
              <div className="modal-actions-row">
                <button type="button" className="btn-modal-cancel" onClick={() => setShowTransferModal(false)}>
                  Hủy Bỏ
                </button>
                <button
                  type="submit"
                  className="btn-modal-save"
                  disabled={isTransferring || Number(walletData.soDu || 0) <= 0}
                >
                  <FiSend /> {isTransferring ? 'Đang chuyển...' : 'Xác Nhận Chuyển Tiền'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Thêm Địa Chỉ Giao Hàng Mới */}
      {showAddAddrModal && (
        <div className="profile-modal-overlay" onClick={() => setShowAddAddrModal(false)}>
          <div className="profile-modal-card" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header-row">
              <h3><FiMapPin /> Thêm Địa Chỉ Giao Hàng Mới</h3>
              <button type="button" className="btn-close-modal" onClick={() => setShowAddAddrModal(false)}>
                <FiX size={18} />
              </button>
            </div>
            <form onSubmit={handleAddNewAddressSubmit} className="modal-form-body">
              <div className="modal-field">
                <label>Họ và tên người nhận</label>
                <input
                  type="text"
                  required
                  placeholder="Ví dụ: Trương Hoàng Bảo"
                  value={newAddrForm.hoTen}
                  onChange={(e) => setNewAddrForm({ ...newAddrForm, hoTen: e.target.value })}
                />
              </div>
              <div className="modal-field">
                <label>Số điện thoại nhận hàng</label>
                <input
                  type="tel"
                  required
                  placeholder="Ví dụ: 0971694448"
                  value={newAddrForm.soDienThoai}
                  onChange={(e) => setNewAddrForm({ ...newAddrForm, soDienThoai: e.target.value })}
                />
              </div>
              <div className="modal-field">
                <label>Địa chỉ nhận hàng chi tiết</label>
                <textarea
                  rows={3}
                  required
                  placeholder="Ví dụ: Số 256 Nguyễn Văn Cừ, Phường An Hòa, Quận Ninh Kiều, TP. Cần Thơ"
                  value={newAddrForm.diaChi}
                  onChange={(e) => setNewAddrForm({ ...newAddrForm, diaChi: e.target.value })}
                />
              </div>
              <label className="modal-checkbox-label">
                <input
                  type="checkbox"
                  checked={newAddrForm.isDefault}
                  onChange={(e) => setNewAddrForm({ ...newAddrForm, isDefault: e.target.checked })}
                />
                <span>Đặt làm địa chỉ nhận hàng mặc định</span>
              </label>
              <div className="modal-actions-row">
                <button type="button" className="btn-modal-cancel" onClick={() => setShowAddAddrModal(false)}>
                  Hủy Bỏ
                </button>
                <button type="submit" className="btn-modal-save">
                  Lưu Địa Chỉ Mới
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default CustomerProfile;
