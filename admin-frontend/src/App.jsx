import React, { useContext } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, AuthContext } from './context/AuthContext';

import AdminLayout from './components/AdminLayout';
import Login from './pages/Login';

// Import các trang chính đã được gom nhóm và xây dựng
import UserManagementDashboard from './pages/UserManagementDashboard';
import StrategicReport from './pages/StrategicReport';
import FinancialManagement from './pages/FinancialManagement';
import SupplyContractManagement from './pages/SupplyContractManagement';
import PaymentManagement from './pages/PaymentManagement';

import './App.css';

// ===== CÁC BIẾN CẤU HÌNH CÓ THỂ TÙY CHỈNH =====
// Đổi tên khóa này nếu file Login.jsx của bạn lưu token dưới tên khác (vd: 'accessToken')
const TOKEN_STORAGE_KEY = 'token';

// Danh sách các giá trị vai trò hợp lệ cho Admin (đã viết hoa)
const ALLOWED_ADMIN_ROLES = ['ADMIN', 'ROLE_ADMIN'];

// Bật true để xem thông tin kiểm tra quyền trong Console (F12); đổi thành false khi hoàn thiện
const DEBUG_AUTH = true;

/**
 * Kiểm tra xem người dùng hiện tại có vai trò Admin hay không.
 * Hỗ trợ nhiều kiểu dữ liệu phổ biến từ Backend (role, vaiTro, mảng roles).
 */
const isAdminUser = (user) => {
  if (!user) return false;

  // Trường hợp Backend trả về 1 chuỗi vai trò (vd: 'ADMIN', 'admin', 'ROLE_ADMIN')
  const singleRole = user.role || user.vaiTro || user.roleName;
  if (typeof singleRole === 'string') {
    return ALLOWED_ADMIN_ROLES.includes(singleRole.trim().toUpperCase());
  }

  // Trường hợp Backend trả về một mảng vai trò (vd: ['ROLE_ADMIN'])
  if (Array.isArray(user.roles)) {
    return user.roles.some((r) =>
      ALLOWED_ADMIN_ROLES.includes(String(r).trim().toUpperCase())
    );
  }

  return false;
};

/**
 * Component bảo vệ tuyến đường (Chỉ ADMIN có token hợp lệ mới được truy cập)
 */
const ProtectedRoute = ({ children }) => {
  // Dùng '|| {}' để tránh sập trang nếu AuthContext chưa có giá trị
  const { isAuthenticated, user, loading } = useContext(AuthContext) || {};
  const token = localStorage.getItem(TOKEN_STORAGE_KEY);

  if (DEBUG_AUTH) {
    console.log('[ProtectedRoute Debug]', {
      loading,
      isAuthenticated,
      hasToken: Boolean(token),
      user,
    });
  }

  // 1. Nếu AuthContext đang kiểm tra lại đăng nhập khi F5, hiển thị màn hình chờ thay vì đá về /login
  if (loading) {
    return (
      <div style={{ padding: '40px', textAlign: 'center' }}>
        Đang kiểm tra phiên đăng nhập...
      </div>
    );
  }

  // 2. Chưa đăng nhập hoặc thiếu token -> chuyển về trang đăng nhập
  if (!isAuthenticated || !token) {
    return <Navigate to="/login" replace />;
  }

  // 3. Kiểm tra vai trò Admin linh hoạt hơn
  if (!isAdminUser(user)) {
    return <Navigate to="/login" replace />;
  }

  return children;
};

const AppRoutes = () => {
  return (
    <Routes>
      {/* 1. Khai báo Route cho Trang Đăng nhập */}
      <Route path="/login" element={<Login />} />

      {/* 2. Các tuyến đường Admin (Bắt buộc phải đăng nhập và có vai trò ADMIN) */}
      <Route
        path="/"
        element={
          <ProtectedRoute>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        {/* Mặc định khi vào "/" sẽ tự chuyển hướng vào trang Báo cáo chiến lược */}
        <Route index element={<Navigate to="/strategic-report" replace />} />

        {/* Các trang con hiển thị bên trong AdminLayout */}
        <Route path="strategic-report" element={<StrategicReport />} />
        <Route path="user-management" element={<UserManagementDashboard />} />
        <Route path="finance" element={<FinancialManagement />} />
        <Route path="payments" element={<PaymentManagement />} />
        <Route path="supply-contracts" element={<SupplyContractManagement />} />
      </Route>

      {/* 3. Tất cả các đường dẫn sai khác đều đẩy về /login */}
      <Route path="*" element={<Navigate to="/login" replace />} />
    </Routes>
  );
};

function App() {
  return (
    <AuthProvider>
      <Router>
        <AppRoutes />
      </Router>
    </AuthProvider>
  );
}

export default App;