// src/components/LiveChatWidget.jsx
import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  FiMessageSquare, FiX, FiSend, FiAlertTriangle,
  FiCheckCircle, FiClock, FiShoppingBag, FiPhoneCall, FiRefreshCw, FiLogIn
} from 'react-icons/fi';
import { authService } from '../services/authService';
import { marketplaceService } from '../services/marketplaceService';
import './LiveChatWidget.css';

const DEFAULT_STORE_AVATAR = 'https://images.unsplash.com/photo-1542751371-adc38448a05e?w=120';

const QUICK_CUSTOMER_PROMPTS = [
  'Shop ơi sản phẩm này còn hàng sẵn trong kho không?',
  'Bao lâu shop soạn hàng và bàn giao cho bưu tá ạ?',
  'Sản phẩm này có được bảo hành 1 đổi 1 chính hãng không?',
  'Shop có mã giảm giá riêng nào cho mình xin với!',
];

const QUICK_SELLER_PROMPTS = [
  'Dạ chào bạn! Sản phẩm bên shop hiện vẫn còn hàng sẵn ạ.',
  'Shop đã tiếp nhận đơn và đang chuẩn bị xuất kho giao bạn nhé!',
  'Sản phẩm được bảo hành chính hãng và hỗ trợ 1 đổi 1 trong 30 ngày ạ.',
];

const readActiveSession = (pathname) => {
  const isSellerRoute = pathname.startsWith('/seller');
  const customer = authService.getCurrentCustomer();
  const seller = authService.getCurrentSeller();
  const isSellerMode = Boolean(isSellerRoute && seller && authService.isSellerAuthenticated());
  const user = isSellerMode ? seller : (customer || seller || null);
  const accountKey = isSellerMode
    ? `seller_${seller.taiKhoan || seller.id}`
    : (customer ? `customer_${customer.taiKhoan || customer.id}` : (seller ? `seller_${seller.taiKhoan || seller.id}` : 'guest'));
  return { customer, seller, user, isSellerMode, accountKey };
};

const loadJson = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

const saveJson = (key, val) => {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {
    // ignore storage quota errors
  }
};

export const LiveChatWidget = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState('chat'); // 'chat' | 'complaint'
  const [session, setSession] = useState(() => readActiveSession(location.pathname));

  const [stores, setStores] = useState([]);
  const [selectedStoreId, setSelectedStoreId] = useState(null);

  const [sellerStore, setSellerStore] = useState(null);
  const [selectedCustomerAccount, setSelectedCustomerAccount] = useState('');

  const [messages, setMessages] = useState([]);
  const [loadingChat, setLoadingChat] = useState(false);
  const [sending, setSending] = useState(false);
  const [chatError, setChatError] = useState('');
  const [inputValue, setInputValue] = useState('');

  // Form khiếu nại / báo lỗi (lưu riêng theo từng tài khoản)
  const [complaintForm, setComplaintForm] = useState({
    orderId: '',
    category: 'Giao hàng trễ / Sai địa chỉ',
    urgency: 'Bình thường',
    description: '',
    contactPhone: '',
  });
  const [submittedTickets, setSubmittedTickets] = useState(() =>
    loadJson(`support_tickets_${session.accountKey}`, [])
  );
  const [ticketNotice, setTicketNotice] = useState(null);

  const messagesEndRef = useRef(null);

  // Đồng bộ phiên đăng nhập & đổi tài khoản
  useEffect(() => {
    const syncSession = () => {
      const next = readActiveSession(location.pathname);
      setSession((prev) => {
        if (prev.accountKey === next.accountKey && prev.isSellerMode === next.isSellerMode) {
          return prev;
        }
        setMessages([]);
        setSelectedCustomerAccount('');
        setChatError('');
        setSubmittedTickets(loadJson(`support_tickets_${next.accountKey}`, []));
        return next;
      });
    };

    syncSession();
    const events = [
      'customer-user-updated',
      'seller-user-updated',
      'customer-auth-changed',
      'seller-auth-changed',
      'storage',
    ];
    events.forEach((ev) => window.addEventListener(ev, syncSession));
    return () => events.forEach((ev) => window.removeEventListener(ev, syncSession));
  }, [location.pathname]);

  useEffect(() => {
    saveJson(`support_tickets_${session.accountKey}`, submittedTickets);
  }, [submittedTickets, session.accountKey]);

  // Nạp danh sách gian hàng (Customer) hoặc gian hàng của mình (Seller)
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;

    const loadContextTargets = async () => {
      if (session.isSellerMode && session.seller?.id) {
        const myStore = await marketplaceService.getStoreByManager(session.seller.id);
        if (!cancelled) setSellerStore(myStore || null);
      } else {
        const list = await marketplaceService.getStores();
        if (!cancelled && Array.isArray(list)) {
          setStores(list);
          setSelectedStoreId((prev) =>
            prev && list.some((s) => Number(s.id) === Number(prev))
              ? prev
              : (list[0]?.id ?? null)
          );
        }
      }
    };

    loadContextTargets();
    return () => {
      cancelled = true;
    };
  }, [isOpen, session.isSellerMode, session.seller?.id]);

  // Tải lịch sử tin nhắn thật từ CSDL theo đúng tài khoản
  const fetchMessages = useCallback(async (silent = false) => {
    if (!session.user) {
      setMessages([]);
      return;
    }
    if (!silent) setLoadingChat(true);
    setChatError('');

    try {
      if (session.isSellerMode) {
        if (!sellerStore?.id) {
          setMessages([]);
          return;
        }
        const list = await marketplaceService.getStoreChatMessages(sellerStore.id);
        setMessages(list);
        saveJson(`chat_cache_${session.accountKey}_${sellerStore.id}`, list);
      } else {
        const list = await marketplaceService.getMyChatMessages();
        setMessages(list);
        saveJson(`chat_cache_${session.accountKey}_all`, list);
      }
    } catch (err) {
      setChatError(err?.message || 'Không tải được lịch sử trò chuyện.');
    } finally {
      if (!silent) setLoadingChat(false);
    }
  }, [session.user, session.isSellerMode, session.accountKey, sellerStore?.id]);

  useEffect(() => {
    if (!isOpen || activeTab !== 'chat') return;
    fetchMessages(false);
    const timer = setInterval(() => fetchMessages(true), 4000);
    return () => clearInterval(timer);
  }, [isOpen, activeTab, fetchMessages]);

  // Danh sách khách hàng đã nhắn (Seller mode)
  const customerThreads = useMemo(() => {
    if (!session.isSellerMode) return [];
    const map = new Map();
    messages.forEach((m) => {
      if (!m.taiKhoanKhach) return;
      map.set(m.taiKhoanKhach, {
        id: m.taiKhoanKhach,
        name: m.tenKhachHang || m.taiKhoanKhach,
        sub: `@${m.taiKhoanKhach}`,
        avatar: DEFAULT_STORE_AVATAR,
      });
    });
    return Array.from(map.values());
  }, [messages, session.isSellerMode]);

  useEffect(() => {
    if (session.isSellerMode && customerThreads.length > 0) {
      setSelectedCustomerAccount((prev) =>
        prev && customerThreads.some((t) => t.id === prev) ? prev : customerThreads[0].id
      );
    }
  }, [session.isSellerMode, customerThreads]);

  const sidebarItems = useMemo(() => {
    if (session.isSellerMode) return customerThreads;
    return stores.map((s) => ({
      id: Number(s.id),
      name: s.tenKho || s.tenKhoCuaHang || s.tenCuaHang || `Gian hàng #${s.id}`,
      sub: 'Trực tuyến',
      avatar: s.anhDaiDienShop || DEFAULT_STORE_AVATAR,
    }));
  }, [session.isSellerMode, customerThreads, stores]);

  const activeThreadId = session.isSellerMode ? selectedCustomerAccount : Number(selectedStoreId);
  const activeThreadObj = useMemo(
    () => sidebarItems.find((item) => item.id === activeThreadId) || null,
    [sidebarItems, activeThreadId]
  );

  const visibleMessages = useMemo(() => {
    if (session.isSellerMode) {
      if (!selectedCustomerAccount) return [];
      return messages.filter((m) => m.taiKhoanKhach === selectedCustomerAccount);
    }
    if (!selectedStoreId) return [];
    return messages.filter((m) => Number(m.cuaHangId) === Number(selectedStoreId));
  }, [messages, session.isSellerMode, selectedCustomerAccount, selectedStoreId]);

  useEffect(() => {
    if (isOpen && activeTab === 'chat') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [visibleMessages.length, isOpen, activeTab]);

  const handleSendMessage = async (textToSend) => {
    const content = (textToSend || inputValue || '').trim();
    if (!content || sending || !session.user) return;

    setSending(true);
    setChatError('');
    try {
      if (session.isSellerMode) {
        if (!sellerStore?.id || !selectedCustomerAccount) {
          setChatError('Chưa chọn khách hàng để phản hồi.');
          return;
        }
        const saved = await marketplaceService.replyStoreChatMessage(sellerStore.id, {
          taiKhoanKhach: selectedCustomerAccount,
          tenKhachHang: activeThreadObj?.name || selectedCustomerAccount,
          tenCuaHang: sellerStore.tenKho,
          tenNguoiGui: session.seller?.hoTen || sellerStore.tenKho,
          noiDung: content,
        });
        setMessages((prev) => [...prev, saved]);
      } else {
        if (!selectedStoreId) {
          setChatError('Vui lòng chọn gian hàng muốn nhắn tin.');
          return;
        }
        const saved = await marketplaceService.sendCustomerChatMessage({
          cuaHangId: Number(selectedStoreId),
          tenCuaHang: activeThreadObj?.name || `Gian hàng #${selectedStoreId}`,
          tenNguoiGui: session.user?.hoTen || session.user?.taiKhoan,
          noiDung: content,
        });
        setMessages((prev) => [...prev, saved]);
      }
      if (!textToSend) setInputValue('');
    } catch (err) {
      setChatError(err?.message || 'Gửi tin nhắn thất bại!');
    } finally {
      setSending(false);
    }
  };

  const handleTicketSubmit = (e) => {
    e.preventDefault();
    if (!complaintForm.description.trim()) {
      alert('Vui lòng nhập mô tả chi tiết vấn đề bạn đang gặp phải!');
      return;
    }

    const newTicket = {
      ticketId: 'TK-' + Math.floor(100000 + Math.random() * 900000),
      orderId: complaintForm.orderId.trim() || 'N/A',
      category: complaintForm.category,
      urgency: complaintForm.urgency,
      description: complaintForm.description.trim(),
      phone: complaintForm.contactPhone.trim() || session.user?.soDienThoai || 'Chưa cung cấp',
      createdAt: new Date().toLocaleString('vi-VN'),
      status: 'Đã Tiếp Nhận (Đang xử lý)',
      customerName: session.user?.hoTen || 'Khách hàng',
    };

    setSubmittedTickets((prev) => [newTicket, ...prev]);
    setTicketNotice(newTicket);
    setComplaintForm({
      orderId: '',
      category: 'Giao hàng trễ / Sai địa chỉ',
      urgency: 'Bình thường',
      description: '',
      contactPhone: '',
    });
  };

  const formatMsgTime = (iso) => {
    if (!iso) return 'Vừa xong';
    try {
      return new Date(iso).toLocaleString('vi-VN', {
        hour: '2-digit',
        minute: '2-digit',
        day: '2-digit',
        month: '2-digit',
      });
    } catch {
      return 'Vừa xong';
    }
  };

  return (
    <div className="live-chat-floating-wrapper">
      <button
        className={`chat-launcher-btn ${isOpen ? 'active' : ''}`}
        onClick={() => setIsOpen(!isOpen)}
        aria-label="Trò chuyện với chủ cửa hàng"
      >
        {isOpen ? (
          <FiX size={24} />
        ) : (
          <>
            <FiMessageSquare size={24} />
            <span className="online-indicator"></span>
            <span className="tooltip-hint">Trò chuyện với Cửa hàng</span>
          </>
        )}
      </button>

      {isOpen && (
        <div className="chat-window-card">
          {/* Header phong cách Shopee */}
          <div className="chat-header">
            <div className="chat-header-info">
              <div className="chat-avatar-ring">
                <span className="avatar-icon">🏪</span>
                <span className="status-dot"></span>
              </div>
              <div>
                <h4>{session.isSellerMode ? 'Tin Nhắn Từ Khách Hàng' : 'Trò Chuyện Trực Tuyến Với Cửa Hàng'}</h4>
                <p>
                  {session.user
                    ? `Tài khoản: ${session.user.hoTen || session.user.taiKhoan} (@${session.user.taiKhoan})`
                    : 'Đăng nhập để nhắn tin và lưu lịch sử riêng'}
                </p>
              </div>
            </div>
            <div className="chat-header-actions">
              {session.user && activeTab === 'chat' && (
                <button
                  type="button"
                  className="chat-reset-btn"
                  onClick={() => fetchMessages(false)}
                  title="Làm mới tin nhắn"
                >
                  <FiRefreshCw size={14} className={loadingChat ? 'spin-icon' : ''} />
                </button>
              )}
              <button type="button" className="chat-close-btn" onClick={() => setIsOpen(false)} title="Đóng">
                <FiX size={18} />
              </button>
            </div>
          </div>

          {/* Tabs */}
          <div className="chat-mode-tabs">
            <button
              className={`mode-tab ${activeTab === 'chat' ? 'active' : ''}`}
              onClick={() => setActiveTab('chat')}
            >
              <FiShoppingBag size={15} /> {session.isSellerMode ? 'Khách Hàng Nhắn' : 'Chat Với Cửa Hàng'}
            </button>
            <button
              className={`mode-tab ${activeTab === 'complaint' ? 'active' : ''}`}
              onClick={() => setActiveTab('complaint')}
            >
              <FiAlertTriangle size={15} /> Khiếu Nại &amp; Báo Lỗi
              {submittedTickets.length > 0 && (
                <span className="ticket-count-badge">{submittedTickets.length}</span>
              )}
            </button>
          </div>

          {/* TAB 1: CỬA SỔ CHAT 2 CỘT GIỐNG TRANG PROFILE */}
          {activeTab === 'chat' && (
            <div className="chat-consult-pane">
              {!session.user ? (
                <div className="chat-login-required">
                  <FiMessageSquare size={36} color="#ee4d2d" />
                  <h5>Đăng nhập để trò chuyện với Chủ cửa hàng</h5>
                  <p>Mỗi tài khoản sẽ lưu riêng toàn bộ cuộc trò chuyện với từng gian hàng.</p>
                  <button
                    type="button"
                    className="btn-chat-login"
                    onClick={() => {
                      setIsOpen(false);
                      navigate('/login');
                    }}
                  >
                    <FiLogIn size={15} /> Đăng Nhập Ngay
                  </button>
                </div>
              ) : (
                <div className="widget-shopee-chat">
                  {/* Cột trái: Danh sách hội thoại */}
                  <div className="widget-store-list">
                    <div className="widget-store-list-header">
                      Đoạn Hội Thoại ({sidebarItems.length})
                    </div>
                    <div className="widget-store-items">
                      {sidebarItems.length === 0 ? (
                        <div className="widget-store-empty">
                          {session.isSellerMode ? 'Chưa có khách nhắn' : 'Chưa có gian hàng'}
                        </div>
                      ) : (
                        sidebarItems.map((item) => (
                          <div
                            key={item.id}
                            className={`widget-store-item ${activeThreadId === item.id ? 'active' : ''}`}
                            onClick={() =>
                              session.isSellerMode
                                ? setSelectedCustomerAccount(item.id)
                                : setSelectedStoreId(item.id)
                            }
                          >
                            <div className="widget-store-avatar">
                              <img
                                src={item.avatar || DEFAULT_STORE_AVATAR}
                                alt={item.name}
                                onError={(e) => {
                                  e.currentTarget.src = DEFAULT_STORE_AVATAR;
                                }}
                              />
                              <span className="widget-active-dot"></span>
                            </div>
                            <div className="widget-store-meta">
                              <strong>{item.name}</strong>
                              <small>{item.sub}</small>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  {/* Cột phải: Hội thoại đang chọn */}
                  <div className="widget-convo-pane">
                    {activeThreadObj ? (
                      <>
                        <div className="widget-convo-header">
                          <div className="widget-convo-store">
                            <img
                              src={activeThreadObj.avatar || DEFAULT_STORE_AVATAR}
                              alt={activeThreadObj.name}
                              onError={(e) => {
                                e.currentTarget.src = DEFAULT_STORE_AVATAR;
                              }}
                            />
                            <div>
                              <strong>{activeThreadObj.name}</strong>
                              <span>{activeThreadObj.sub}</span>
                            </div>
                          </div>
                          {!session.isSellerMode && (
                            <Link
                              to={`/stores/${activeThreadObj.id}`}
                              className="widget-view-shop-link"
                              onClick={() => setIsOpen(false)}
                            >
                              Xem Shop →
                            </Link>
                          )}
                        </div>

                        {chatError && <div className="chat-error-strip">{chatError}</div>}

                        <div className="chat-messages-container">
                          {loadingChat && visibleMessages.length === 0 ? (
                            <div className="chat-empty-state">Đang tải lịch sử trò chuyện...</div>
                          ) : visibleMessages.length === 0 ? (
                            <div className="chat-empty-state">
                              👋 Bắt đầu trò chuyện với <strong>{activeThreadObj.name}</strong>. Tin nhắn được lưu riêng cho tài khoản <strong>@{session.user.taiKhoan}</strong>.
                            </div>
                          ) : (
                            visibleMessages.map((msg) => {
                              const isMine = session.isSellerMode
                                ? msg.vaiTroNguoiGui === 'SELLER'
                                : msg.vaiTroNguoiGui === 'CUSTOMER';
                              return (
                                <div
                                  key={msg.id}
                                  className={`chat-message-row ${isMine ? 'outgoing' : 'incoming'}`}
                                >
                                  <div className="message-bubble">
                                    <span className="message-sender-name">
                                      {msg.tenNguoiGui || (msg.vaiTroNguoiGui === 'SELLER' ? msg.tenCuaHang : msg.tenKhachHang)}
                                    </span>
                                    <p style={{ whiteSpace: 'pre-line' }}>{msg.noiDung}</p>
                                    <span className="message-time">{formatMsgTime(msg.ngayGui)}</span>
                                  </div>
                                </div>
                              );
                            })
                          )}
                          <div ref={messagesEndRef} />
                        </div>

                        <div className="quick-prompts-bar">
                          <div className="quick-prompts-scroll">
                            {(session.isSellerMode ? QUICK_SELLER_PROMPTS : QUICK_CUSTOMER_PROMPTS).map((prompt, idx) => (
                              <button
                                key={idx}
                                type="button"
                                className="prompt-chip"
                                onClick={() => handleSendMessage(prompt)}
                                disabled={sending}
                              >
                                {prompt}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="chat-input-row">
                          <input
                            type="text"
                            placeholder={`Nhập tin nhắn gửi tới ${activeThreadObj.name}...`}
                            value={inputValue}
                            onChange={(e) => setInputValue(e.target.value)}
                            onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()}
                          />
                          <button
                            type="button"
                            className="chat-send-btn"
                            onClick={() => handleSendMessage()}
                            disabled={!inputValue.trim() || sending}
                          >
                            <FiSend size={15} /> Gửi
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="chat-empty-state" style={{ margin: 'auto' }}>
                        {session.isSellerMode
                          ? 'Chưa có khách hàng nào nhắn tin cho gian hàng của bạn.'
                          : 'Chọn một gian hàng bên trái để bắt đầu trò chuyện.'}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: KHIẾU NẠI & BÁO LỖI */}
          {activeTab === 'complaint' && (
            <div className="chat-complaint-pane">
              {ticketNotice && (
                <div className="ticket-success-alert">
                  <div className="ticket-success-header">
                    <FiCheckCircle size={18} color="#10b981" />
                    <strong>Đã Tạo Phiếu Tiếp Nhận #{ticketNotice.ticketId}</strong>
                  </div>
                  <p>Bộ phận Chăm Sóc Khách Hàng CTUT Gear đã tiếp nhận yêu cầu và sẽ liên hệ giải quyết trong thời gian sớm nhất.</p>
                  <button className="btn-dismiss-ticket" onClick={() => setTicketNotice(null)}>Đóng</button>
                </div>
              )}

              <form onSubmit={handleTicketSubmit} className="complaint-form">
                <div className="complaint-title-group">
                  <h5>Gửi Yêu Cầu Hỗ Trợ Kỹ Thuật &amp; Khiếu Nại</h5>
                  <p>Cam kết giải quyết trong 24h từ Bộ phận Vận hành</p>
                </div>

                <div className="complaint-field">
                  <label>Mã Đơn Hàng (nếu khiếu nại về đơn mua)</label>
                  <input
                    type="text"
                    placeholder="ví dụ: DH-..."
                    value={complaintForm.orderId}
                    onChange={(e) => setComplaintForm({ ...complaintForm, orderId: e.target.value })}
                  />
                </div>

                <div className="complaint-row-2">
                  <div className="complaint-field">
                    <label>Loại vấn đề *</label>
                    <select
                      value={complaintForm.category}
                      onChange={(e) => setComplaintForm({ ...complaintForm, category: e.target.value })}
                    >
                      <option value="Giao hàng trễ / Sai địa chỉ">🚚 Giao hàng trễ / Sai địa chỉ</option>
                      <option value="Sản phẩm lỗi phần cứng / Hỏng hóc">🛡️ Sản phẩm lỗi / Cần bảo hành</option>
                      <option value="Giao sai hoặc thiếu linh kiện">📦 Giao sai / Thiếu kiện hàng</option>
                      <option value="Lỗi thanh toán / Trừ tiền trùng">💳 Lỗi thanh toán / Tiền cọc</option>
                      <option value="Khiếu nại thái độ Người bán / Shop">🏪 Phản ánh gian hàng đối tác</option>
                      <option value="Vấn đề kỹ thuật khác">⚙️ Sự cố kỹ thuật khác</option>
                    </select>
                  </div>

                  <div className="complaint-field">
                    <label>Mức độ khẩn cấp</label>
                    <select
                      value={complaintForm.urgency}
                      onChange={(e) => setComplaintForm({ ...complaintForm, urgency: e.target.value })}
                    >
                      <option value="Bình thường">🟢 Bình thường</option>
                      <option value="Ưu tiên">🟡 Cần hỗ trợ trong ngày</option>
                      <option value="Khẩn cấp">🔴 Rất khẩn cấp (Hỏa tốc)</option>
                    </select>
                  </div>
                </div>

                <div className="complaint-field">
                  <label>Số điện thoại liên hệ xác minh</label>
                  <input
                    type="tel"
                    placeholder="ví dụ: 0908 123 456"
                    value={complaintForm.contactPhone}
                    onChange={(e) => setComplaintForm({ ...complaintForm, contactPhone: e.target.value })}
                  />
                </div>

                <div className="complaint-field">
                  <label>Mô tả chi tiết sự cố hoặc nội dung khiếu nại *</label>
                  <textarea
                    rows={3}
                    required
                    placeholder="Vui lòng mô tả chi tiết lỗi phát sinh..."
                    value={complaintForm.description}
                    onChange={(e) => setComplaintForm({ ...complaintForm, description: e.target.value })}
                  ></textarea>
                </div>

                <button type="submit" className="btn-submit-complaint">
                  GỬI PHIẾU KHIẾU NẠI &amp; NHẬN MÃ TICKET →
                </button>
              </form>

              {submittedTickets.length > 0 && (
                <div className="ticket-history-section">
                  <h6>Phiếu hỗ trợ gần đây ({submittedTickets.length}):</h6>
                  <div className="ticket-list-cards">
                    {submittedTickets.slice(0, 3).map((tk) => (
                      <div key={tk.ticketId} className="ticket-summary-card">
                        <div className="ticket-card-header">
                          <span className="ticket-id-tag">#{tk.ticketId}</span>
                          <span className="ticket-status-pill">{tk.status}</span>
                        </div>
                        <p className="ticket-cat">{tk.category}</p>
                        <span className="ticket-date"><FiClock size={11} /> {tk.createdAt}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Footer hotline */}
          <div className="chat-footer-bar">
            <span><FiPhoneCall size={12} /> Hotline hỗ trợ khẩn cấp: <strong>1900-888-CTUT</strong> (8h - 22h)</span>
          </div>
        </div>
      )}
    </div>
  );
};

export default LiveChatWidget;
