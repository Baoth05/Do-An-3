import api from './api';

export const ALLOWED_CARRIER_ROLES = [
  'SHIPPER',
  'CARRIER',
  'VAN_CHUYEN',
  'DON_VI_VAN_CHUYEN',
  'ADMIN',
];

export const shippingService = {
  login: async ({ taiKhoan, matKhau }) => {
    const response = await api.post('/auth/login', {
      taiKhoan: (taiKhoan || '').trim(),
      matKhau: (matKhau || '').trim(),
      username: (taiKhoan || '').trim(),
      password: (matKhau || '').trim(),
    });
    const role = String(response?.vaiTro || response?.role || '')
      .toUpperCase()
      .replace('ROLE_', '');
    if (!ALLOWED_CARRIER_ROLES.includes(role)) {
      throw new Error(
        `Tài khoản có vai trò [${role || 'KHÔNG XÁC ĐỊNH'}] không thuộc Đơn vị vận chuyển hoặc Quản trị viên!`
      );
    }
    return response;
  },

  // Luồng 1 (WMS B2B): Kho Tổng -> Chủ Gian Hàng (SupplyContract)
  getB2BShipments: async () => {
    const res = await api.get('/supply-contracts/shipping');
    return Array.isArray(res) ? res : [];
  },

  updateB2BCarrierStatus: async (contractId, action, note = '') => {
    return api.put(`/supply-contracts/${contractId}/carrier-status`, { action, note });
  },

  // Luồng 2 (E-Commerce Bán lẻ): Chủ Gian Hàng -> Khách Hàng (Order)
  getEcommerceOrders: async () => {
    const res = await api.get('/orders/shipping');
    return Array.isArray(res) ? res : [];
  },

  updateOrderCarrierStatus: async (orderId, action, donViVanChuyen = '') => {
    const params = new URLSearchParams({ action });
    if (donViVanChuyen) params.append('donViVanChuyen', donViVanChuyen);
    return api.put(`/orders/${orderId}/carrier-status?${params.toString()}`);
  },

  // Thông tin tham chiếu Gian hàng & Đơn vị vận chuyển
  getStores: async () => {
    try {
      const res = await api.get('/stores');
      return Array.isArray(res) ? res : [];
    } catch {
      return [];
    }
  },

  getShippers: async () => {
    try {
      const res = await api.get('/shippers');
      return Array.isArray(res) ? res : [];
    } catch {
      return [];
    }
  },
};
