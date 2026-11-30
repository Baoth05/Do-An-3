// src/utils/walletFormatters.js

export const WALLET_TX_FILTERS = [
  { key: 'ALL', label: 'Tất cả' },
  { key: 'NAP_TIEN', label: 'Nạp tiền' },
  { key: 'CHUYEN_DI', label: 'Chuyển đi' },
  { key: 'NHAN_TIEN', label: 'Nhận tiền' },
  { key: 'THANH_TOAN_DON', label: 'Thanh toán đơn' },
];

export const formatDateInput = (val) => {
  if (!val) return '';
  if (typeof val === 'string') return val.slice(0, 10);
  if (Array.isArray(val) && val.length >= 3) {
    const [y, m, d] = val;
    return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  }
  return '';
};

export const formatDateTimeVN = (val) => {
  if (!val) return '';
  if (Array.isArray(val) && val.length >= 3) {
    const [y, mo, d, h = 0, mi = 0, s = 0] = val;
    return new Date(y, mo - 1, d, h, mi, s).toLocaleString('vi-VN');
  }
  const dt = new Date(val);
  return Number.isNaN(dt.getTime()) ? String(val) : dt.toLocaleString('vi-VN');
};

export const isCreditWalletTx = (tx) =>
  tx?.loaiGiaoDich === 'NAP_TIEN' ||
  tx?.loaiGiaoDich === 'NHAN_TIEN' ||
  tx?.loaiGiaoDich === 'HOAN_TIEN';

export const getWalletTxTitle = (tx) => {
  if (!tx) return 'Giao dịch ví';
  switch (tx.loaiGiaoDich) {
    case 'NAP_TIEN':
      return `Nạp tiền qua ${tx.phuongThuc === 'BANK_QR' ? 'VietQR VCB' : tx.phuongThuc || 'Chuyển khoản'}`;
    case 'CHUYEN_DI':
      return `Chuyển tiền tới @${tx.doiTacTaiKhoan || 'người dùng'}`;
    case 'NHAN_TIEN':
      return `Nhận tiền từ @${tx.doiTacTaiKhoan || 'người dùng'}`;
    case 'THANH_TOAN_DON':
      return `Thanh toán đơn hàng ${tx.maGiaoDichGoc || tx.donHangId || ''}`.trim();
    case 'HOAN_TIEN':
      return `Hoàn tiền đơn hàng ${tx.maGiaoDichGoc || tx.donHangId || ''}`.trim();
    default:
      return tx.noiDung || tx.maGiaoDich || 'Biến động ví CTUT Pay';
  }
};

export const getWalletTxBadgeMeta = (status) => {
  if (status === 'COMPLETED') return { cls: 'completed', label: 'Thành công' };
  if (status === 'PENDING') return { cls: 'pending', label: 'Chờ xác nhận' };
  return { cls: 'rejected', label: 'Từ chối / Lỗi' };
};
