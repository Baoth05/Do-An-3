/**
 * ==============================================================================
 * Service: PaymentService
 * Phân hệ: Payment Service (Cổng thanh toán MoMo VietQR & Web3 Crypto - Port 8085)
 * Mô tả: Cung cấp logic nghiệp vụ, giao dịch cơ sở dữ liệu và xử lý dữ liệu cho PaymentService.
 * ==============================================================================
 */
package com.ctut.wms.paymentservice.service;

import com.ctut.wms.paymentservice.client.OrderClient;
import com.ctut.wms.paymentservice.config.MomoConfig;
import com.ctut.wms.paymentservice.config.MomoSecurity;
import com.ctut.wms.paymentservice.dto.MomoIpnRequest;
import com.ctut.wms.paymentservice.dto.PaymentRequest;
import com.ctut.wms.paymentservice.dto.PaymentResponse;
import com.ctut.wms.paymentservice.entity.GiaoDichMoMo;
import com.ctut.wms.paymentservice.repository.GiaoDichMoMoRepository;
import com.ctut.wms.paymentservice.security.CurrentUser;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
@Slf4j
public class PaymentService {

    private final GiaoDichMoMoRepository repository;
    private final MomoGatewayHelper momoGatewayHelper;
    private final MomoConfig momoConfig;
    private final OrderClient orderClient;
    private final WalletService walletService;

    private static final Set<String> PAID_STATUSES = Set.of("ĐÃ THANH TOÁN", "PAID", "SUCCESS");

    /**
     * Khởi tạo giao dịch thanh toán MoMo (Tự động kết nối Cổng MoMo V2 và tạo mã QR nhận tiền)
     */
    @Transactional
    public PaymentResponse createPayment(PaymentRequest request) {
        String targetIdentifier = (request.getMaGiaoDichGoc() != null && !request.getMaGiaoDichGoc().isBlank())
                ? request.getMaGiaoDichGoc()
                : request.getDonHangId();
        if (targetIdentifier == null || targetIdentifier.isBlank()) {
            throw new IllegalArgumentException("Thiếu mã đơn hàng hoặc mã phiên thanh toán!");
        }

        // Số tiền LUÔN lấy từ order-service (không tin số tiền client gửi lên)
        BigDecimal soTien = calculateAmountDue(request.getDonHangId(), request.getMaGiaoDichGoc());

        String method = (request.getPhuongThuc() != null && !request.getPhuongThuc().isBlank())
                ? request.getPhuongThuc().trim().toUpperCase()
                : "MOMO";
        boolean isVietQrDirect = "VIETQR".equals(method) || "BANK_QR".equals(method);

        String momoOrderId = (isVietQrDirect ? "VQR" : "MOMO") + System.currentTimeMillis()
                + "_" + UUID.randomUUID().toString().substring(0, 4).toUpperCase();
        String requestId = String.valueOf(System.currentTimeMillis());
        String cleanCode = targetIdentifier.replace("-", "");
        String orderInfo = isVietQrDirect ? ("DOAN " + cleanCode) : ("Thanh toan don hang " + targetIdentifier);

        MomoGatewayHelper.GatewayLinks links = isVietQrDirect
                ? new MomoGatewayHelper.GatewayLinks(null, momoGatewayHelper.buildVietQrUrl(soTien, orderInfo), null)
                : momoGatewayHelper.createLinks(momoOrderId, requestId, soTien, orderInfo);
        String payUrl = links.payUrl();
        String qrCodeUrl = links.qrCodeUrl();
        String deeplink = links.deeplink();

        String receiverAcc = isVietQrDirect ? momoConfig.getBankAccountNumber() : momoConfig.getAccountNumber();
        String receiverName = isVietQrDirect ? momoConfig.getBankAccountName() : momoConfig.getAccountName();

        // 5. Lưu thông tin giao dịch vào Cơ Sở Dữ Liệu
        GiaoDichMoMo giaoDich = new GiaoDichMoMo();
        giaoDich.setDonHangId(targetIdentifier);
        giaoDich.setMaGiaoDichGoc(request.getMaGiaoDichGoc());
        giaoDich.setMomoOrderId(momoOrderId);
        giaoDich.setMomoRequestId(requestId);
        giaoDich.setSoTien(soTien);
        giaoDich.setPhuongThuc(isVietQrDirect ? "VIETQR" : "MOMO");
        giaoDich.setThongTinDonHang(orderInfo);
        giaoDich.setPayUrl(payUrl);
        giaoDich.setQrCodeUrl(qrCodeUrl);
        giaoDich.setDeeplink(deeplink);
        giaoDich.setSoDienThoaiNhanTien(receiverAcc);
        giaoDich.setTenNguoiNhan(receiverName);
        giaoDich.setTrangThai("PENDING");

        repository.save(giaoDich);

        return PaymentResponse.builder()
                .paymentUrl(payUrl)
                .qrCodeUrl(qrCodeUrl)
                .deeplink(deeplink)
                .momoOrderId(momoOrderId)
                .donHangId(giaoDich.getDonHangId())
                .maGiaoDichGoc(giaoDich.getMaGiaoDichGoc())
                .soTien(soTien)
                .trangThai("PENDING")
                .message(isVietQrDirect
                        ? "Đã tạo mã VietQR thanh toán đơn hàng!"
                        : "Khởi tạo liên kết và mã QR thanh toán MoMo thành công!")
                .accountNumber(receiverAcc)
                .accountName(receiverName)
                .transferContent(orderInfo)
                .build();
    }

    /**
     * Xử lý IPN từ MoMo Webhook (với kiểm tra chữ ký số HMAC, chống gian lận & Idempotency)
     */
    @Transactional
    public String processIpn(MomoIpnRequest ipnRequest) {
        log.info("Nhận IPN từ MoMo Webhook cho đơn hàng MoMo: {}", ipnRequest.getOrderId());

        GiaoDichMoMo giaoDich = repository.findByMomoOrderId(ipnRequest.getOrderId())
                .orElseThrow(() -> new RuntimeException("Lỗ hổng: Không tìm thấy giao dịch tương ứng với orderId: " + ipnRequest.getOrderId()));

        if ("SUCCESS".equalsIgnoreCase(giaoDich.getTrangThai())) {
            log.info("Giao dịch {} đã được ghi nhận thành công trước đó, bỏ qua lặp lại.", ipnRequest.getOrderId());
            return "SUCCESS_ALREADY_PROCESSED";
        }

        // Bắt buộc có chữ ký hợp lệ: IPN không có chữ ký bị coi là giả mạo
        if (ipnRequest.getSignature() == null || ipnRequest.getSignature().isBlank()
                || ipnRequest.getAmount() == null
                || !momoConfig.getPartnerCode().equals(ipnRequest.getPartnerCode())) {
            log.error("CẢNH BÁO BẢO MẬT: IPN thiếu chữ ký / sai partnerCode! OrderId: {}", ipnRequest.getOrderId());
            throw new RuntimeException("IPN không hợp lệ!");
        }
        {
            String rawSignature = "accessKey=" + momoConfig.getAccessKey()
                    + "&amount=" + ipnRequest.getAmount().longValue()
                    + "&extraData=" + (ipnRequest.getExtraData() != null ? ipnRequest.getExtraData() : "")
                    + "&message=" + ipnRequest.getMessage()
                    + "&orderId=" + ipnRequest.getOrderId()
                    + "&orderInfo=" + ipnRequest.getOrderInfo()
                    + "&orderType=" + ipnRequest.getOrderType()
                    + "&partnerCode=" + ipnRequest.getPartnerCode()
                    + "&payType=" + ipnRequest.getPayType()
                    + "&requestId=" + ipnRequest.getRequestId()
                    + "&responseTime=" + ipnRequest.getResponseTime()
                    + "&resultCode=" + ipnRequest.getResultCode()
                    + "&transId=" + ipnRequest.getTransId();

            boolean isValidSignature = MomoSecurity.verifySignature(rawSignature, momoConfig.getSecretKey(), ipnRequest.getSignature());
            if (!isValidSignature) {
                log.error("CẢNH BÁO BẢO MẬT: Chữ ký IPN không hợp lệ từ MoMo! OrderId: {}", ipnRequest.getOrderId());
                giaoDich.setTrangThai("INVALID_SIGNATURE");
                repository.save(giaoDich);
                throw new RuntimeException("Chữ ký IPN bảo mật không khớp!");
            }
        }

        if (ipnRequest.getAmount().compareTo(giaoDich.getSoTien()) != 0) {
            log.error("CẢNH BÁO BẢO MẬT: Gian lận số tiền! DB yêu cầu: {}, MoMo báo về: {}", giaoDich.getSoTien(), ipnRequest.getAmount());
            giaoDich.setTrangThai("AMOUNT_MISMATCH");
            repository.save(giaoDich);
            throw new RuntimeException("Lỗi bảo mật: Số tiền thanh toán không khớp với hóa đơn!");
        }

        giaoDich.setMomoTransId(ipnRequest.getTransId());

        boolean isWalletTopUp = "MOMO_WALLET_TOPUP".equalsIgnoreCase(giaoDich.getPhuongThuc())
                || (giaoDich.getMomoOrderId() != null && giaoDich.getMomoOrderId().startsWith("WALLET_"));

        if (ipnRequest.getResultCode() != null && ipnRequest.getResultCode() == 0) {
            giaoDich.setTrangThai("SUCCESS");
            repository.save(giaoDich);
            if (isWalletTopUp && walletService != null) {
                walletService.handleMomoTopUpIpn(giaoDich.getMomoOrderId(), true);
            } else {
                syncOrderStatus(giaoDich.getDonHangId(), "ĐÃ THANH TOÁN");
            }
            log.info("Tiền đã vào tài khoản MoMo! Đã đồng bộ giao dịch {}", giaoDich.getDonHangId());
        } else {
            giaoDich.setTrangThai("FAILED");
            repository.save(giaoDich);
            if (isWalletTopUp && walletService != null) {
                walletService.handleMomoTopUpIpn(giaoDich.getMomoOrderId(), false);
            } else {
                syncOrderStatus(giaoDich.getDonHangId(), "THANH TOÁN THẤT BẠI");
            }
        }

        return "Processed IPN";
    }

    @Transactional
    public PaymentResponse confirmManualPayment(String donHangId, Long transId, String ghiChu) {
        CurrentUser.requireAdmin();
        GiaoDichMoMo giaoDich = repository.findFirstByDonHangIdOrderByIdDesc(donHangId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy giao dịch cho mã đơn hàng: " + donHangId));

        giaoDich.setMomoTransId(transId != null ? transId : System.currentTimeMillis());
        giaoDich.setTrangThai("SUCCESS");
        if (ghiChu != null && !ghiChu.isBlank()) {
            giaoDich.setThongTinDonHang(giaoDich.getThongTinDonHang() + " [Ghi chú: " + ghiChu + "]");
        }
        repository.save(giaoDich);

        syncOrderStatus(giaoDich.getDonHangId(), "ĐÃ THANH TOÁN");
        log.info("Xác nhận đã nhận tiền MoMo cho đơn hàng {}. Đã chuyển đơn sang ĐÃ THANH TOÁN.", donHangId);

        return PaymentResponse.builder()
                .paymentUrl(giaoDich.getPayUrl())
                .qrCodeUrl(giaoDich.getQrCodeUrl())
                .momoOrderId(giaoDich.getMomoOrderId())
                .donHangId(giaoDich.getDonHangId())
                .maGiaoDichGoc(giaoDich.getMaGiaoDichGoc())
                .soTien(giaoDich.getSoTien())
                .trangThai("SUCCESS")
                .message("Đã xác nhận tiền vào tài khoản MoMo và hoàn tất đơn hàng!")
                .accountNumber(giaoDich.getSoDienThoaiNhanTien())
                .accountName(giaoDich.getTenNguoiNhan())
                .build();
    }


    public GiaoDichMoMo getPaymentStatus(String donHangId) {
        // Chỉ chủ đơn hàng (hoặc Admin) được xem trạng thái thanh toán
        if (!CurrentUser.isAdmin()) {
            boolean isSession = donHangId != null && donHangId.toUpperCase().startsWith("CHECKOUT-");
            List<OrderClient.OrderSummary> orders = isSession
                    ? orderClient.findOrders(null, donHangId)
                    : orderClient.findOrders(donHangId, null);
            if (orders.isEmpty()) {
                throw new RuntimeException("Không tìm thấy đơn hàng: " + donHangId);
            }
            orders.forEach(o -> CurrentUser.requireSelfOrAdmin(o.getNguoiDungId()));
        }
        return repository.findFirstByDonHangIdOrderByIdDesc(donHangId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy giao dịch cho đơn hàng: " + donHangId));
    }

    /**
     * Tính số tiền phải trả dựa trên dữ liệu đơn hàng thật ở order-service.
     * Đồng thời kiểm tra đơn thuộc về người đang thanh toán và chưa được thanh toán / chưa bị hủy.
     */
    private BigDecimal calculateAmountDue(String donHangId, String maGiaoDichGoc) {
        List<OrderClient.OrderSummary> orders = orderClient.findOrders(donHangId, maGiaoDichGoc);
        if (orders.isEmpty()) {
            throw new IllegalArgumentException("Không tìm thấy đơn hàng cần thanh toán!");
        }
        BigDecimal total = BigDecimal.ZERO;
        for (OrderClient.OrderSummary o : orders) {
            CurrentUser.requireSelfOrAdmin(o.getNguoiDungId());
            if (o.getTrangThaiThanhToan() != null && PAID_STATUSES.contains(o.getTrangThaiThanhToan().toUpperCase())) {
                throw new IllegalArgumentException("Đơn hàng " + o.getMaDonHang() + " đã được thanh toán!");
            }
            if (o.getTrangThaiDonHang() != null && o.getTrangThaiDonHang().toUpperCase().startsWith("CANCELLED")) {
                throw new IllegalArgumentException("Đơn hàng " + o.getMaDonHang() + " đã bị hủy (có thể do quá hạn thanh toán)!");
            }
            if (o.getTongThanhToan() != null) {
                total = total.add(o.getTongThanhToan());
            }
        }
        if (total.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("Số tiền thanh toán phải lớn hơn 0!");
        }
        return total;
    }

    private void syncOrderStatus(String maDonHang, String paymentStatus) {
        orderClient.syncPaymentStatus(maDonHang, paymentStatus);
    }
}
