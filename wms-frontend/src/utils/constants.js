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






export const API_BASE_URL = import.meta.env.VITE_API_GATEWAY_URL || 'http://10.10.5.237:8080';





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