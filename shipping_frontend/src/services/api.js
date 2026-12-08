import axios from 'axios';

const resolveGatewayUrl = () => {
  const envUrl = import.meta.env.VITE_API_GATEWAY_URL;
  const host =
    typeof window !== 'undefined' && window.location?.hostname
      ? window.location.hostname
      : 'localhost';
  if (!envUrl) return `http://${host}:8080`;
  if (host !== 'localhost' && host !== '127.0.0.1' && envUrl.includes('localhost')) {
    return `http://${host}:8080`;
  }
  return envUrl;
};

const api = axios.create({
  baseURL: resolveGatewayUrl(),
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('shipping_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

api.interceptors.response.use(
  (response) => response.data,
  (error) => {
    if (error.response && error.response.status === 401) {
      localStorage.removeItem('shipping_token');
      localStorage.removeItem('shipping_user');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

export default api;
