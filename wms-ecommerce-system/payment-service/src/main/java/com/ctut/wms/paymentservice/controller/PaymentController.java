/**
 * ==============================================================================
 * Controller: PaymentController
 * Phân hệ: Payment Service (Cổng thanh toán đa kênh - Port 8085)
 * Mô tả: Xử lý giao dịch thanh toán MoMo VietQR và Web3 Crypto (USDT/ETH).
 * Chức năng chính:
 *   - POST /payments/momo/create: Khởi tạo giao dịch MoMo, sinh mã QR thanh toán.
 *   - POST /payments/momo/ipn: Nhận Webhook IPN từ MoMo để cập nhật trạng thái đơn hàng.
 *   - POST /payments/crypto/submit: Tiếp nhận và xác thực TxHash thanh toán On-chain Web3.
 * ==============================================================================
 */
package com.ctut.wms.paymentservice.controller;

import com.ctut.wms.paymentservice.dto.CryptoPaymentRequest;
import com.ctut.wms.paymentservice.dto.MomoIpnRequest;
import com.ctut.wms.paymentservice.dto.PaymentRequest;
import com.ctut.wms.paymentservice.dto.PaymentResponse;
import com.ctut.wms.paymentservice.dto.WalletDtos.BankWebhookRequest;
import com.ctut.wms.paymentservice.entity.GiaoDichCrypto;
import com.ctut.wms.paymentservice.service.CryptoPaymentService;
import com.ctut.wms.paymentservice.service.PaymentService;
import com.ctut.wms.paymentservice.service.WalletService;
import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/payments")
@RequiredArgsConstructor
public class PaymentController {

    private final PaymentService paymentService;
    private final CryptoPaymentService cryptoPaymentService;
    private final WalletService walletService;
    private final ObjectMapper objectMapper;

    // 1. Khởi tạo giao dịch & liên kết thanh toán MoMo (hỗ trợ cả Cổng MoMo và Quét mã QR nhận tiền)
    @PostMapping("/create")
    public ResponseEntity<?> createPayment(@RequestBody PaymentRequest request) {
        try {
            return ResponseEntity.ok(paymentService.createPayment(request));
        } catch (com.ctut.wms.paymentservice.security.ForbiddenException e) {
            return ResponseEntity.status(403).body(e.getMessage());
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    // 2. Webhook nhận kết quả từ MoMo IPN tự động
    @PostMapping("/momo-ipn")
    public ResponseEntity<String> handleMomoIpn(@RequestBody MomoIpnRequest ipnRequest) {
        try {
            return ResponseEntity.ok(paymentService.processIpn(ipnRequest));
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    // 2b. Webhook nhận biến động số dư ngân hàng tự động (tương thích SePay, Casso V2 và MacroDroid/SMS)
    @PostMapping("/bank-webhook")
    public ResponseEntity<?> handleBankWebhook(
            @RequestBody(required = false) String rawBody,
            @RequestParam Map<String, String> params,
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @RequestHeader(value = "X-Webhook-Secret", required = false) String secretHeader,
            @RequestHeader(value = "secure-token", required = false) String cassoToken) {
        try {
            BankWebhookRequest request = parseWebhookPayload(rawBody, params);
            String effectiveSecret = firstNonBlank(secretHeader, cassoToken, params.get("secret"));
            return ResponseEntity.ok(walletService.handleBankWebhook(request, authHeader, effectiveSecret));
        } catch (com.ctut.wms.paymentservice.security.ForbiddenException e) {
            return ResponseEntity.status(403).body(e.getMessage());
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    private BankWebhookRequest parseWebhookPayload(String rawBody, Map<String, String> params) {
        String trimmed = rawBody != null ? rawBody.trim() : "";
        if (trimmed.startsWith("{")) {
            try {
                return objectMapper.readValue(trimmed, BankWebhookRequest.class);
            } catch (Exception firstError) {
                // MacroDroid có thể chèn ký tự xuống dòng thô từ thông báo vào JSON
                String sanitized = trimmed.replace("\r", " ").replace("\n", " ");
                try {
                    return objectMapper.readValue(sanitized, BankWebhookRequest.class);
                } catch (Exception secondError) {
                    BankWebhookRequest fallback = new BankWebhookRequest();
                    fallback.setRawText(trimmed);
                    return fallback;
                }
            }
        }
        BankWebhookRequest request = new BankWebhookRequest();
        if (params != null && !params.isEmpty()) {
            request.setTitle(params.get("title"));
            request.setContent(params.get("content"));
            request.setDescription(params.get("description"));
            request.setNotificationText(firstNonBlank(params.get("notificationText"), params.get("text")));
            request.setMessage(params.get("message"));
            request.setRawText(params.get("rawText"));
            request.setAppPackage(params.get("appPackage"));
        }
        if (!trimmed.isBlank() && request.getNotificationText() == null && request.getContent() == null) {
            request.setNotificationText(trimmed);
        }
        return request;
    }

    private static String firstNonBlank(String... values) {
        for (String value : values) {
            if (value != null && !value.isBlank()) {
                return value;
            }
        }
        return null;
    }

    // 3. Kiểm tra trạng thái giao dịch theo mã đơn hàng
    @GetMapping("/status/{donHangId}")
    public ResponseEntity<?> getPaymentStatus(@PathVariable String donHangId) {
        try {
            return ResponseEntity.ok(paymentService.getPaymentStatus(donHangId));
        } catch (com.ctut.wms.paymentservice.security.ForbiddenException e) {
            return ResponseEntity.status(403).body(e.getMessage());
        } catch (RuntimeException e) {
            return ResponseEntity.notFound().build();
        }
    }

    // 4. Xác nhận tiền đã vào tài khoản MoMo (Dành cho Quản trị viên / Thủ kho đối soát giao dịch)
    @PostMapping("/confirm-manual/{donHangId}")
    public ResponseEntity<PaymentResponse> confirmManualPayment(
            @PathVariable String donHangId,
            @RequestParam(required = false) Long transId,
            @RequestParam(required = false) String ghiChu) {
        return ResponseEntity.ok(paymentService.confirmManualPayment(donHangId, transId, ghiChu));
    }

    // 7. Web3 / Crypto: Gửi xác nhận giao dịch thanh toán Crypto trên Blockchain
    @PostMapping("/crypto/submit")
    public ResponseEntity<?> submitCryptoPayment(@RequestBody CryptoPaymentRequest request) {
        try {
            return ResponseEntity.ok(cryptoPaymentService.submitCryptoPayment(request));
        } catch (com.ctut.wms.paymentservice.security.ForbiddenException e) {
            return ResponseEntity.status(403).body(e.getMessage());
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    // 7b. Web3 / Crypto: Admin xác nhận giao dịch sau khi đã đối soát trên Blockchain Explorer
    @PostMapping("/crypto/{id}/confirm")
    public ResponseEntity<?> confirmCryptoPayment(@PathVariable Long id) {
        try {
            return ResponseEntity.ok(cryptoPaymentService.confirmTransaction(id));
        } catch (com.ctut.wms.paymentservice.security.ForbiddenException e) {
            return ResponseEntity.status(403).body(e.getMessage());
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    // 7c. Web3 / Crypto: Admin từ chối giao dịch (đơn hàng tự động được hủy & nhả tồn kho)
    @PostMapping("/crypto/{id}/reject")
    public ResponseEntity<?> rejectCryptoPayment(@PathVariable Long id) {
        try {
            return ResponseEntity.ok(cryptoPaymentService.rejectTransaction(id));
        } catch (com.ctut.wms.paymentservice.security.ForbiddenException e) {
            return ResponseEntity.status(403).body(e.getMessage());
        } catch (RuntimeException e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    // 8. Web3 / Crypto: Tra cứu các giao dịch Crypto theo mã phiên Checkout gộp
    @GetMapping("/crypto/session/{maGiaoDichGoc}")
    public ResponseEntity<List<GiaoDichCrypto>> getCryptoTransactionsBySession(@PathVariable String maGiaoDichGoc) {
        return ResponseEntity.ok(cryptoPaymentService.getTransactionsBySession(maGiaoDichGoc));
    }

    // 9. Web3 / Crypto: Lấy tất cả giao dịch Crypto
    @GetMapping("/crypto")
    public ResponseEntity<List<GiaoDichCrypto>> getAllCryptoTransactions() {
        com.ctut.wms.paymentservice.security.CurrentUser.requireAdmin();
        return ResponseEntity.ok(cryptoPaymentService.getAllTransactions());
    }
}
