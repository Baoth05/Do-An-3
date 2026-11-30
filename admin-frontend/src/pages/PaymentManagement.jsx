// src/pages/PaymentManagement.jsx
import React, { useState, useEffect, useCallback } from 'react';
import {
  FiCheckCircle,
  FiXCircle,
  FiRefreshCw,
  FiCreditCard,
  FiCpu,
  FiClock,
  FiExternalLink,
} from 'react-icons/fi';
import api from '../services/api';
import './PaymentManagement.css';

const TOPUP_STATUS_META = {
  PENDING: { label: 'Chờ duyệt nạp tiền', cls: 'pending' },
  COMPLETED: { label: 'Đã cộng ví', cls: 'completed' },
  REJECTED: { label: 'Đã từ chối', cls: 'rejected' },
  FAILED: { label: 'Thất bại', cls: 'rejected' },
};

const CRYPTO_STATUS_META = {
  PENDING: { label: 'Chờ đối soát TxHash', cls: 'pending' },
  SUCCESS: { label: 'Đã xác nhận', cls: 'completed' },
  REVERTED: { label: 'Đã từ chối / Hủy', cls: 'rejected' },
  INVALID: { label: 'Không hợp lệ', cls: 'rejected' },
};

const PaymentManagement = () => {
  const [activeTab, setActiveTab] = useState('wallet');
  const [topUps, setTopUps] = useState([]);
  const [cryptos, setCryptos] = useState([]);
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [processingId, setProcessingId] = useState(null);
  const [banner, setBanner] = useState({ type: '', text: '' });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [topUpRes, cryptoRes] = await Promise.all([
        api.get('/payments/wallet/topups'),
        api.get('/payments/crypto'),
      ]);
      setTopUps(Array.isArray(topUpRes.data) ? topUpRes.data : []);
      setCryptos(Array.isArray(cryptoRes.data) ? cryptoRes.data : []);
    } catch (err) {
      setBanner({
        type: 'error',
        text: err.response?.data?.message || err.response?.data || err.message || 'Không thể tải danh sách giao dịch.',
      });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleConfirmTopUp = async (tx) => {
    const ghiChu = window.prompt(
      `Xác nhận đã nhận ${Number(tx.soTien).toLocaleString('vi-VN')} đ cho lệnh ${tx.maGiaoDich} (@${tx.taiKhoan})?`,
      'Admin đã đối soát chuyển khoản'
    );
    if (ghiChu === null) return;
    setProcessingId(`topup-${tx.id}`);
    setBanner({ type: '', text: '' });
    try {
      await api.post(`/payments/wallet/topup/${tx.id}/confirm`, { ghiChu });
      setBanner({
        type: 'success',
        text: `Đã duyệt nạp +${Number(tx.soTien).toLocaleString('vi-VN')} đ vào ví @${tx.taiKhoan}!`,
      });
      await loadData();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err.response?.data || err.message || 'Duyệt lệnh nạp thất bại!',
      });
    } finally {
      setProcessingId(null);
    }
  };

  const handleRejectTopUp = async (tx) => {
    const ghiChu = window.prompt(`Nhập lý do từ chối lệnh nạp ${tx.maGiaoDich}:`, 'Chưa nhận được tiền chuyển khoản');
    if (ghiChu === null) return;
    setProcessingId(`topup-${tx.id}`);
    setBanner({ type: '', text: '' });
    try {
      await api.post(`/payments/wallet/topup/${tx.id}/reject`, { ghiChu });
      setBanner({
        type: 'success',
        text: `Đã từ chối lệnh nạp ${tx.maGiaoDich}.`,
      });
      await loadData();
    } catch (err) {
      setBanner({
        type: 'error',
        text: err.response?.data || err.message || 'Từ chối lệnh nạp thất bại!',
      });
    } finally {
      setProcessingId(null);
    }
  };

  const handleConfirmCrypto = async (tx) => {
    if (!window.confirm(`Xác nhận giao dịch Crypto ${tx.txHash} cho phiên ${tx.maGiaoDichGoc}?`)) return;
    setProcessingId(`crypto-${tx.id}`);
    setBanner({ type: '', text: '' });
    try {
      await api.post(`/payments/crypto/${tx.id}/confirm`);
      setBanner({ type: 'success', text: `Đã xác nhận thanh toán Crypto cho phiên ${tx.maGiaoDichGoc}!` });
      await loadData();
    } catch (err) {
      setBanner({ type: 'error', text: err.response?.data || err.message || 'Xác nhận Crypto thất bại!' });
    } finally {
      setProcessingId(null);
    }
  };

  const handleRejectCrypto = async (tx) => {
    if (!window.confirm(`Từ chối giao dịch Crypto ${tx.txHash}? Đơn hàng liên quan sẽ bị hủy.`)) return;
    setProcessingId(`crypto-${tx.id}`);
    setBanner({ type: '', text: '' });
    try {
      await api.post(`/payments/crypto/${tx.id}/reject`);
      setBanner({ type: 'success', text: `Đã từ chối giao dịch Crypto ${tx.maGiaoDichGoc}.` });
      await loadData();
    } catch (err) {
      setBanner({ type: 'error', text: err.response?.data || err.message || 'Từ chối Crypto thất bại!' });
    } finally {
      setProcessingId(null);
    }
  };

  const pendingTopUpsCount = topUps.filter((t) => t.trangThai === 'PENDING').length;
  const pendingCryptosCount = cryptos.filter((c) => c.trangThaiGiaoDich === 'PENDING').length;

  const filteredTopUps = topUps.filter((t) => statusFilter === 'ALL' || t.trangThai === statusFilter);
  const filteredCryptos = cryptos.filter(
    (c) =>
      statusFilter === 'ALL' ||
      (statusFilter === 'COMPLETED' ? c.trangThaiGiaoDich === 'SUCCESS' : c.trangThaiGiaoDich === statusFilter)
  );

  return (
    <div className="payment-mgmt-page">
      <div className="pm-header-row">
        <div>
          <h2>Đối Soát Nạp Ví CTUT Pay &amp; Thanh Toán Crypto</h2>
          <p>
            Xác minh chuyển khoản ngân hàng (VietQR) để cộng tiền thật vào ví khách hàng và đối soát giao dịch Web3.
          </p>
        </div>
        <button className="pm-refresh-btn" onClick={loadData} disabled={loading}>
          <FiRefreshCw /> {loading ? 'Đang tải...' : 'Làm mới dữ liệu'}
        </button>
      </div>

      {banner.text && <div className={`pm-banner ${banner.type}`}>{banner.text}</div>}

      <div className="pm-webhook-guide">
        <strong>⚡ Tự động đối soát 1–3 giây qua SePay / Casso + Ngrok:</strong>
        <span>
          Chạy <code>ngrok http 8080</code> rồi cấu hình Webhook URL trên SePay/Casso về{' '}
          <code>https://&lt;domain-ngrok&gt;/payments/bank-webhook</code> (Header SePay:{' '}
          <code>Authorization: Apikey &lt;BANK_WEBHOOK_SECRET&gt;</code> hoặc Casso:{' '}
          <code>secure-token: &lt;BANK_WEBHOOK_SECRET&gt;</code>). Khi chưa nối Webhook, Admin vẫn có thể bấm duyệt thủ công bên dưới.
        </span>
      </div>

      <div className="pm-summary-cards">
        <div className="pm-stat-card">
          <div className="pm-stat-icon wallet"><FiCreditCard /></div>
          <div>
            <span>Lệnh nạp ví chờ duyệt</span>
            <strong>{pendingTopUpsCount} lệnh</strong>
          </div>
        </div>
        <div className="pm-stat-card">
          <div className="pm-stat-icon crypto"><FiCpu /></div>
          <div>
            <span>Giao dịch Crypto chờ duyệt</span>
            <strong>{pendingCryptosCount} giao dịch</strong>
          </div>
        </div>
        <div className="pm-stat-card">
          <div className="pm-stat-icon total"><FiCheckCircle /></div>
          <div>
            <span>Tổng tiền nạp đã duyệt</span>
            <strong>
              {topUps
                .filter((t) => t.trangThai === 'COMPLETED')
                .reduce((sum, t) => sum + Number(t.soTien || 0), 0)
                .toLocaleString('vi-VN')}{' '}
              đ
            </strong>
          </div>
        </div>
      </div>

      <div className="pm-controls-bar">
        <div className="pm-tabs">
          <button
            className={`pm-tab-btn ${activeTab === 'wallet' ? 'active' : ''}`}
            onClick={() => setActiveTab('wallet')}
          >
            <FiCreditCard /> Lệnh Nạp Ví CTUT Pay ({topUps.length})
          </button>
          <button
            className={`pm-tab-btn ${activeTab === 'crypto' ? 'active' : ''}`}
            onClick={() => setActiveTab('crypto')}
          >
            <FiCpu /> Giao Dịch Web3 Crypto ({cryptos.length})
          </button>
        </div>

        <div className="pm-filters">
          {[
            { key: 'ALL', label: 'Tất cả' },
            { key: 'PENDING', label: 'Chờ duyệt' },
            { key: 'COMPLETED', label: 'Đã duyệt' },
            { key: 'REJECTED', label: 'Từ chối' },
          ].map((f) => (
            <button
              key={f.key}
              className={`pm-filter-pill ${statusFilter === f.key ? 'active' : ''}`}
              onClick={() => setStatusFilter(f.key)}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {activeTab === 'wallet' && (
        <div className="pm-table-card">
          {filteredTopUps.length === 0 ? (
            <div className="pm-empty">Không có yêu cầu nạp ví nào phù hợp bộ lọc.</div>
          ) : (
            <table className="pm-table">
              <thead>
                <tr>
                  <th>Mã Lệnh</th>
                  <th>Tài Khoản Khách</th>
                  <th>Phương Thức</th>
                  <th>Số Tiền Nạp</th>
                  <th>Nội Dung / Ghi Chú</th>
                  <th>Trạng Thái</th>
                  <th>Thao Tác</th>
                </tr>
              </thead>
              <tbody>
                {filteredTopUps.map((tx) => {
                  const meta = TOPUP_STATUS_META[tx.trangThai] || { label: tx.trangThai, cls: 'pending' };
                  const isBusy = processingId === `topup-${tx.id}`;
                  return (
                    <tr key={tx.id}>
                      <td>
                        <strong>{tx.maGiaoDich}</strong>
                        <div className="pm-subtime">
                          <FiClock size={11} />{' '}
                          {tx.createdAt ? new Date(tx.createdAt).toLocaleString('vi-VN') : '—'}
                        </div>
                      </td>
                      <td>
                        <span className="pm-user-tag">@{tx.taiKhoan || `ID#${tx.nguoiDungId}`}</span>
                      </td>
                      <td>
                        <span className="pm-method-badge">{tx.phuongThuc}</span>
                      </td>
                      <td className="pm-amount">+{Number(tx.soTien || 0).toLocaleString('vi-VN')} đ</td>
                      <td>
                        <div>{tx.noiDung || 'Nạp tiền vào ví'}</div>
                        {tx.ghiChuAdmin && <small className="pm-admin-note">Admin: {tx.ghiChuAdmin}</small>}
                      </td>
                      <td>
                        <span className={`pm-status-badge ${meta.cls}`}>{meta.label}</span>
                      </td>
                      <td>
                        {tx.trangThai === 'PENDING' ? (
                          <div className="pm-action-btns">
                            <button
                              className="pm-btn-approve"
                              disabled={isBusy}
                              onClick={() => handleConfirmTopUp(tx)}
                            >
                              <FiCheckCircle /> Duyệt &amp; Cộng Tiền
                            </button>
                            <button
                              className="pm-btn-reject"
                              disabled={isBusy}
                              onClick={() => handleRejectTopUp(tx)}
                            >
                              <FiXCircle /> Từ Chối
                            </button>
                          </div>
                        ) : (
                          <span className="pm-done-text">Đã xử lý</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {activeTab === 'crypto' && (
        <div className="pm-table-card">
          {filteredCryptos.length === 0 ? (
            <div className="pm-empty">Không có giao dịch Crypto nào phù hợp bộ lọc.</div>
          ) : (
            <table className="pm-table">
              <thead>
                <tr>
                  <th>Phiên Checkout</th>
                  <th>TxHash</th>
                  <th>Số Tiền Token</th>
                  <th>Ví Gửi / Chain</th>
                  <th>Trạng Thái</th>
                  <th>Thao Tác</th>
                </tr>
              </thead>
              <tbody>
                {filteredCryptos.map((tx) => {
                  const meta = CRYPTO_STATUS_META[tx.trangThaiGiaoDich] || {
                    label: tx.trangThaiGiaoDich,
                    cls: 'pending',
                  };
                  const isBusy = processingId === `crypto-${tx.id}`;
                  return (
                    <tr key={tx.id}>
                      <td>
                        <strong>{tx.maGiaoDichGoc || `Đơn #${tx.donHangId}`}</strong>
                        <div className="pm-subtime">
                          {tx.ngayTao ? new Date(tx.ngayTao).toLocaleString('vi-VN') : '—'}
                        </div>
                      </td>
                      <td>
                        <code className="pm-txhash">{tx.txHash?.slice(0, 18)}...</code>
                        {tx.txHash && (
                          <a
                            href={`https://bscscan.com/tx/${tx.txHash}`}
                            target="_blank"
                            rel="noreferrer"
                            className="pm-explorer-link"
                          >
                            <FiExternalLink size={12} /> BscScan
                          </a>
                        )}
                      </td>
                      <td className="pm-amount">
                        {tx.soTien} {tx.tokenSymbol}
                      </td>
                      <td>
                        <div>{tx.walletAddress}</div>
                        <small className="pm-admin-note">Chain ID: {tx.chainId}</small>
                      </td>
                      <td>
                        <span className={`pm-status-badge ${meta.cls}`}>{meta.label}</span>
                      </td>
                      <td>
                        {tx.trangThaiGiaoDich === 'PENDING' ? (
                          <div className="pm-action-btns">
                            <button
                              className="pm-btn-approve"
                              disabled={isBusy}
                              onClick={() => handleConfirmCrypto(tx)}
                            >
                              <FiCheckCircle /> Xác Nhận
                            </button>
                            <button
                              className="pm-btn-reject"
                              disabled={isBusy}
                              onClick={() => handleRejectCrypto(tx)}
                            >
                              <FiXCircle /> Từ Chối
                            </button>
                          </div>
                        ) : (
                          <span className="pm-done-text">Đã xử lý</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}
    </div>
  );
};

export default PaymentManagement;
