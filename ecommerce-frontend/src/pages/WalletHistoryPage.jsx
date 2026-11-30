// src/pages/WalletHistoryPage.jsx
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  FiArrowLeft,
  FiCreditCard,
  FiRefreshCw,
  FiSearch,
  FiArrowDownLeft,
  FiArrowUpRight,
} from 'react-icons/fi';
import { authService } from '../services/authService';
import { marketplaceService } from '../services/marketplaceService';
import {
  WALLET_TX_FILTERS,
  formatDateTimeVN,
  getWalletTxBadgeMeta,
  getWalletTxTitle,
  isCreditWalletTx,
} from '../utils/walletFormatters';
import './WalletHistoryPage.css';

const WalletHistoryPage = () => {
  const navigate = useNavigate();
  const [customer, setCustomer] = useState(() => authService.getCurrentCustomer());
  const [walletData, setWalletData] = useState({ soDu: 0, trangThai: 'ACTIVE', transactions: [] });
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState('ALL');
  const [searchTerm, setSearchTerm] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const loadWallet = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await marketplaceService.getMyWallet();
      setWalletData({
        soDu: Number(res?.soDu || 0),
        trangThai: res?.trangThai || 'ACTIVE',
        transactions: Array.isArray(res?.transactions) ? res.transactions : [],
      });
    } catch (err) {
      setErrorMsg(err.message || 'Không thể tải lịch sử giao dịch Ví CTUT Pay.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const cur = authService.getCurrentCustomer();
    if (!cur?.taiKhoan) {
      navigate('/login');
      return;
    }
    setCustomer(cur);
    loadWallet();
  }, [navigate]);

  const filteredTransactions = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return walletData.transactions.filter((tx) => {
      if (filterType !== 'ALL' && tx.loaiGiaoDich !== filterType) return false;
      if (!q) return true;
      const hay = [
        tx.maGiaoDich,
        tx.noiDung,
        tx.ghiChuAdmin,
        tx.doiTacTaiKhoan,
        tx.maGiaoDichGoc,
        tx.donHangId,
        getWalletTxTitle(tx),
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [walletData.transactions, filterType, searchTerm]);

  const summaryStats = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;
    walletData.transactions.forEach((tx) => {
      if (tx.trangThai !== 'COMPLETED') return;
      const amt = Number(tx.soTien || 0);
      if (isCreditWalletTx(tx)) totalIn += amt;
      else totalOut += amt;
    });
    return { totalIn, totalOut };
  }, [walletData.transactions]);

  return (
    <div className="wallet-history-page">
      <div className="container wallet-history-shell">
        <div className="wh-topbar">
          <Link to="/profile" state={{ activeTab: 'wallet' }} className="wh-back-btn">
            <FiArrowLeft /> Quay lại Ví CTUT Pay
          </Link>
          <button type="button" className="wh-refresh-btn" onClick={loadWallet} disabled={loading}>
            <FiRefreshCw /> {loading ? 'Đang tải...' : 'Đồng bộ từ CSDL'}
          </button>
        </div>

        <div className="wh-hero-banner">
          <div className="wh-hero-left">
            <span className="wh-hero-tag">CTUT GEAR PAY • SỔ CÁI BIẾN ĐỘNG SỐ DƯ</span>
            <h2>{Number(walletData.soDu || 0).toLocaleString('vi-VN')} đ</h2>
            <p>
              Chủ ví: <strong>{customer?.hoTen || customer?.taiKhoan}</strong> (@{customer?.taiKhoan}) • Trạng thái:{' '}
              <strong>{walletData.trangThai}</strong>
            </p>
          </div>
          <div className="wh-hero-metrics">
            <div className="wh-metric-box">
              <span><FiArrowDownLeft /> Tổng tiền vào</span>
              <strong>+{summaryStats.totalIn.toLocaleString('vi-VN')} đ</strong>
            </div>
            <div className="wh-metric-box">
              <span><FiArrowUpRight /> Tổng tiền ra</span>
              <strong>-{summaryStats.totalOut.toLocaleString('vi-VN')} đ</strong>
            </div>
            <Link to="/profile" state={{ activeTab: 'wallet' }} className="wh-action-cta">
              Nạp / Chuyển tiền →
            </Link>
          </div>
        </div>

        <div className="wh-card">
          <div className="wh-controls-row">
            <div className="wh-filter-chips">
              {WALLET_TX_FILTERS.map((f) => (
                <button
                  key={f.key}
                  type="button"
                  className={`wh-chip ${filterType === f.key ? 'active' : ''}`}
                  onClick={() => setFilterType(f.key)}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <div className="wh-search-box">
              <FiSearch />
              <input
                type="text"
                placeholder="Tìm mã giao dịch, @tài khoản, nội dung..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
              />
            </div>
          </div>

          {errorMsg && <div className="wh-error-banner">{errorMsg}</div>}

          {loading ? (
            <div className="wh-empty-box">Đang tải toàn bộ thông báo &amp; giao dịch từ PostgreSQL...</div>
          ) : filteredTransactions.length === 0 ? (
            <div className="wh-empty-box">
              <FiCreditCard size={42} color="#cbd5e1" />
              <p>Không tìm thấy biến động giao dịch phù hợp.</p>
            </div>
          ) : (
            <div className="wh-tx-list">
              {filteredTransactions.map((tx) => {
                const isCredit = isCreditWalletTx(tx);
                const badge = getWalletTxBadgeMeta(tx.trangThai);
                const txTime = formatDateTimeVN(tx.ngayTao || tx.createdAt);
                return (
                  <div key={tx.id || tx.maGiaoDich} className="wh-tx-row">
                    <div className="wh-tx-left">
                      <span className={`wh-tx-icon ${isCredit ? 'credit' : 'debit'}`}>
                        {isCredit ? '+' : '-'}
                      </span>
                      <div>
                        <strong>{getWalletTxTitle(tx)}</strong>
                        <div className="wh-tx-meta">
                          <span>Mã: {tx.maGiaoDich}</span>
                          {tx.noiDung && <span>• {tx.noiDung}</span>}
                          {txTime && <span>• {txTime}</span>}
                        </div>
                        {tx.soDuTruoc != null && tx.soDuSau != null && tx.trangThai === 'COMPLETED' && (
                          <small className="wh-balance-trail">
                            Số dư: {Number(tx.soDuTruoc).toLocaleString('vi-VN')} đ →{' '}
                            {Number(tx.soDuSau).toLocaleString('vi-VN')} đ
                          </small>
                        )}
                        {tx.ghiChuAdmin && <small className="wh-admin-note">Ghi chú hệ thống: {tx.ghiChuAdmin}</small>}
                      </div>
                    </div>
                    <div className="wh-tx-right">
                      <span className={`wh-tx-amount ${isCredit ? 'credit' : 'debit'}`}>
                        {isCredit ? '+' : '-'}{Number(tx.soTien || 0).toLocaleString('vi-VN')} đ
                      </span>
                      <span className={`wh-tx-badge ${badge.cls}`}>{badge.label}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default WalletHistoryPage;
