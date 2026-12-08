import { useContext } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, AuthContext } from './context/AuthContext';
import { ALLOWED_CARRIER_ROLES } from './services/shippingService';
import ShippingLayout from './components/ShippingLayout';
import ShippingWorkspace from './pages/ShippingWorkspace';
import Login from './pages/Login';

const ProtectedRoute = ({ children }) => {
  const { token, user } = useContext(AuthContext);
  if (!token || !user) {
    return <Navigate to="/login" replace />;
  }
  const role = String(user.role || '').toUpperCase();
  if (!ALLOWED_CARRIER_ROLES.includes(role)) {
    return <Navigate to="/login" replace />;
  }
  return children;
};

function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route
            path="/"
            element={
              <ProtectedRoute>
                <ShippingLayout />
              </ProtectedRoute>
            }
          >
            <Route index element={<Navigate to="/pickup" replace />} />
            <Route path="dashboard" element={<ShippingWorkspace mode="dashboard" />} />
            <Route path="pickup" element={<ShippingWorkspace mode="pickup" />} />
            <Route path="delivering" element={<ShippingWorkspace mode="delivering" />} />
            <Route path="completed" element={<ShippingWorkspace mode="completed" />} />
          </Route>
          <Route path="*" element={<Navigate to="/pickup" replace />} />
        </Routes>
      </Router>
    </AuthProvider>
  );
}

export default App;
