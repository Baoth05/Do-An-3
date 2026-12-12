import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
// Cố định cổng để 3 frontend chạy song song không đụng nhau: ecommerce 5173 | admin 5174 | wms 5175
export default defineConfig({
  plugins: [react()],
  server: {
    host: true, // Cho phép truy cập đồng thời qua localhost và IP mạng LAN
    port: 5173, // Cổng chuẩn cho Sàn TMĐT & Kênh Người Bán theo quy định của team
    strictPort: true,
    proxy: {
      // Bất kỳ API nào bắt đầu bằng '/api' sẽ được Vite chuyển tiếp sang Backend
      '/api': {
        target: process.env.VITE_API_GATEWAY_URL || 'http://10.10.6.40:8080', // Địa chỉ Backend API Gateway
        changeOrigin: true,
        // Dòng này sẽ xóa chữ '/api' trước khi gửi đến Backend
        rewrite: (path) => path.replace(/^\/api/, '')
      }
    }
  }
})