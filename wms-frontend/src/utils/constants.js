// src/utils/constants.js

const resolveGatewayUrl = () => {
  const envUrl = import.meta.env.VITE_API_GATEWAY_URL;
  const host = typeof window !== 'undefined' && window.location?.hostname ? window.location.hostname : 'localhost';
  if (!envUrl) return `http://${host}:8080`;
  if (host !== 'localhost' && host !== '127.0.0.1' && envUrl.includes('localhost')) {
    return `http://${host}:8080`;
  }
  return envUrl;
};

// URL của API Gateway (Chạy ở cổng 8080, tự động hỗ trợ cả localhost và IP mạng LAN)
export const API_BASE_URL = resolveGatewayUrl();


// Trạng thái phiếu nhập/xuất kho
export const NOTE_STATUS = {
  CHO_DUYET: 'CHO_DUYET',
  HOAN_THANH: 'HOAN_THANH',
  DA_HUY: 'DA_HUY',
};

// Loại giao dịch thẻ kho
export const TRANSACTION_TYPE = {
  IMPORT: 'NHAP_KHO',
  EXPORT: 'XUAT_KHO',
};