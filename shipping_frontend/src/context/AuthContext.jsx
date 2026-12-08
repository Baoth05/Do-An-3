import { createContext, useState } from 'react';
import { shippingService } from '../services/shippingService';

export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const raw = localStorage.getItem('shipping_user');
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  const [token, setToken] = useState(() => localStorage.getItem('shipping_token') || null);

  const login = async (taiKhoan, matKhau) => {
    const res = await shippingService.login({ taiKhoan, matKhau });
    if (!res?.token) {
      throw new Error('Máy chủ không trả về token xác thực!');
    }
    const role = String(res.vaiTro || res.role || 'SHIPPER')
      .toUpperCase()
      .replace('ROLE_', '');
    const userData = {
      id: res.id,
      taiKhoan: res.taiKhoan || taiKhoan,
      hoTen: res.hoTen || res.taiKhoan || taiKhoan,
      email: res.email || '',
      role,
    };
    localStorage.setItem('shipping_token', res.token);
    localStorage.setItem('shipping_user', JSON.stringify(userData));
    setToken(res.token);
    setUser(userData);
    return userData;
  };

  const logout = () => {
    localStorage.removeItem('shipping_token');
    localStorage.removeItem('shipping_user');
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, token, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
};
