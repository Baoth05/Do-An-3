package com.ctut.wms.orderservice.controller;

import com.ctut.wms.orderservice.dto.MultiShopCheckoutRequest;
import com.ctut.wms.orderservice.dto.OrderRequest;
import com.ctut.wms.orderservice.entity.Voucher;
import com.ctut.wms.orderservice.service.OrderService;
import com.ctut.wms.orderservice.service.VoucherService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/orders")
@RequiredArgsConstructor
public class OrderController {

    private final OrderService orderService; // Dùng Service thay vì Repository
    private  final VoucherService voucherService;
    // API đặt đơn hàng đơn lẻ (Dành cho mua trực tiếp 1 shop)
    @PostMapping
    public ResponseEntity<?> placeOrder(@RequestBody OrderRequest request) {
        try {
            return ResponseEntity.ok(orderService.placeOrder(request));
        } catch (org.springframework.dao.OptimisticLockingFailureException e) {
            // Khóa lạc quan (@Version): voucher / tồn kho vừa bị giao dịch khác cập nhật trước
            return ResponseEntity.status(409).body("Voucher hoặc sản phẩm vừa được người khác sử dụng hết lượt. Vui lòng kiểm tra lại giỏ hàng và thử lại!");
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    // API thanh toán giỏ hàng đa shop (Tự động tách đơn hàng Order Splitting theo từng Cửa Hàng)
    @PostMapping("/checkout-multishop")
    public ResponseEntity<?> checkoutMultiShop(@RequestBody MultiShopCheckoutRequest request) {
        try {
            return ResponseEntity.ok(orderService.checkoutMultiShop(request));
        } catch (org.springframework.dao.OptimisticLockingFailureException e) {
            // Khóa lạc quan (@Version): voucher / tồn kho vừa bị giao dịch khác cập nhật trước
            return ResponseEntity.status(409).body("Voucher hoặc sản phẩm vừa được người khác sử dụng hết lượt. Vui lòng kiểm tra lại giỏ hàng và thử lại!");
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    // API lấy lịch sử đơn hàng của một người dùng / khách hàng
    @GetMapping("/user/{nguoiDungId}")
    public ResponseEntity<?> getOrdersByUser(@PathVariable Long nguoiDungId) {
        return ResponseEntity.ok(orderService.getOrdersByUser(nguoiDungId));
    }

    // API lấy danh sách đơn hàng thuộc quyền quản lý của một Gian hàng (Kênh Người Bán)
    @GetMapping("/store/{cuaHangId}")
    public ResponseEntity<?> getOrdersByStore(@PathVariable Long cuaHangId) {
        return ResponseEntity.ok(orderService.getOrdersByStore(cuaHangId));
    }

    // API tra cứu toàn bộ đơn hàng con thuộc một phiên checkout gộp (Theo maGiaoDichGoc)
    @GetMapping("/checkout-session/{maGiaoDichGoc}")
    public ResponseEntity<?> getOrdersByCheckoutSession(@PathVariable String maGiaoDichGoc) {
        return ResponseEntity.ok(orderService.getOrdersByCheckoutSession(maGiaoDichGoc));
    }

    // API tra cứu thông tin chi tiết một đơn hàng theo Mã Đơn Hàng (DH-XXXX)
    @GetMapping("/{maDonHang}")
    public ResponseEntity<?> getOrderByMaDonHang(@PathVariable String maDonHang) {
        try {
            return ResponseEntity.ok(orderService.getOrderByMaDonHang(maDonHang));
        } catch (RuntimeException e) {
            return ResponseEntity.notFound().build();
        }
    }

    // API nội bộ: người dùng đã mua & nhận sản phẩm chưa (interaction-service dùng để xác thực đánh giá)
    @GetMapping("/purchased")
    public ResponseEntity<Boolean> hasPurchased(@RequestParam Long nguoiDungId, @RequestParam String maHangHoa) {
        return ResponseEntity.ok(orderService.hasPurchased(nguoiDungId, maHangHoa));
    }

    // API lấy danh sách toàn bộ đơn hàng trong hệ thống (Dành cho Quản trị viên)
    @GetMapping
    public ResponseEntity<?> getAllOrders() {
        return ResponseEntity.ok(orderService.getAllOrders());
    }

    // API dành cho Đơn vị vận chuyển (shipping_frontend): xem đơn đã xác nhận / đã giao
    @GetMapping("/shipping")
    public ResponseEntity<?> getOrdersForCarrier() {
        try {
            return ResponseEntity.ok(orderService.getOrdersForCarrier());
        } catch (com.ctut.wms.orderservice.security.ForbiddenException e) {
            return ResponseEntity.status(403).body(e.getMessage());
        }
    }

    // API Đơn vị vận chuyển cập nhật 3 bước: CONFIRM_PICKUP -> START_DELIVERY -> CONFIRM_DELIVERED
    @PutMapping("/{id}/carrier-status")
    public ResponseEntity<?> carrierUpdateStatus(
            @PathVariable Long id,
            @RequestParam String action,
            @RequestParam(required = false) String donViVanChuyen
    ) {
        try {
            return ResponseEntity.ok(orderService.carrierUpdateStatus(id, action, donViVanChuyen));
        } catch (com.ctut.wms.orderservice.security.ForbiddenException e) {
            return ResponseEntity.status(403).body(e.getMessage());
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    // API cập nhật trạng thái đơn hàng (CONFIRMED, CANCELLED, COMPLETED)
    @PutMapping("/{id}/status")
    public ResponseEntity<?> updateOrderStatus(@PathVariable Long id, @RequestParam String status) {
        try {
            return ResponseEntity.ok(orderService.updateOrderStatus(id, status));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    // API cập nhật trạng thái giao hàng và đơn vị vận chuyển (GHTK, GHN, ViettelPost)
    @PutMapping("/{id}/shipping-status")
    public ResponseEntity<?> updateShippingStatus(
            @PathVariable Long id,
            @RequestParam String shippingStatus,
            @RequestParam(required = false) String donViVanChuyen
    ) {
        try {
            return ResponseEntity.ok(orderService.updateShippingStatus(id, shippingStatus, donViVanChuyen));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    // API cập nhật trạng thái thanh toán đơn lẻ (PAID, UNPAID, REFUNDED)
    @PutMapping("/{maDonHang}/payment-status")
    public ResponseEntity<?> updatePaymentStatus(@PathVariable String maDonHang, @RequestParam String paymentStatus) {
        try {
            return ResponseEntity.ok(orderService.updatePaymentStatus(maDonHang, paymentStatus));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    // API cập nhật trạng thái thanh toán đồng loạt cho cả phiên gộp đa shop khi MoMo/Crypto báo thành công
    @PutMapping("/checkout-session/{maGiaoDichGoc}/payment-status")
    public ResponseEntity<?> updatePaymentStatusForSession(
            @PathVariable String maGiaoDichGoc,
            @RequestParam String paymentStatus
    ) {
        try {
            orderService.updatePaymentStatusForCheckoutSession(maGiaoDichGoc, paymentStatus);
            return ResponseEntity.ok("Cập nhật trạng thái thanh toán thành công cho phiên " + maGiaoDichGoc);
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    // API hủy đơn hàng theo ID
    @PutMapping("/{id}/cancel")
    public ResponseEntity<?> cancelOrder(@PathVariable Long id) {
        try {
            return ResponseEntity.ok(orderService.cancelOrder(id));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }
    @GetMapping("/stores")
    public ResponseEntity<List<Voucher>> getAllStoreVouchers() {
        // Cậu cần gọi Service để truy vấn Database lấy các voucher có cuaHangId khác null
        List<Voucher> storeVouchers = voucherService.findAllStoreVouchers();

        return ResponseEntity.ok(storeVouchers);
    }
}
