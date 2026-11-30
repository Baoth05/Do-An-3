/**
 * ==============================================================================
 * Cấu Hình (Configuration): MomoConfig
 * Phân hệ: Payment Service (Cổng thanh toán MoMo VietQR & Web3 Crypto - Port 8085)
 * Mô tả: Lớp cấu hình hệ thống, bảo mật hoặc thiết lập các Spring Bean cho Payment Service (Cổng thanh toán MoMo VietQR & Web3 Crypto - Port 8085).
 * ==============================================================================
 */
package com.ctut.wms.paymentservice.config;

import lombok.Data;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;

@Configuration
@Data
public class MomoConfig {

    @Value("${momo.partner-code:MOMOBKUN20180529}")
    private String partnerCode;

    @Value("${momo.access-key:klm05TvNBzhg7h7j}")
    private String accessKey;

    @Value("${momo.secret-key:at67qH6mk8w5Y1nAyMoYKMWACiEi2Aca}")
    private String secretKey;

    @Value("${momo.api-url:https://test-payment.momo.vn/v2/gateway/api/create}")
    private String apiUrl;

    @Value("${momo.redirect-url:http://localhost:3000/payment-result}")
    private String redirectUrl;

    @Value("${momo.ipn-url:http://localhost:8080/payments/momo-ipn}")
    private String ipnUrl;

    // Thông tin tài khoản MoMo thực tế để nhận tiền (Số điện thoại ví MoMo)
    @Value("${momo.account-number:0971694448}")
    private String accountNumber = "0971694448";

    // Tên chủ tài khoản MoMo nhận tiền
    @Value("${momo.account-name:Trương Hoàng Bảo}")
    private String accountName = "Trương Hoàng Bảo";

    // Thông tin tài khoản ngân hàng VietQR nhận tiền trực tiếp (Vietcombank BIN 970436)
    @Value("${bank.bin:970436}")
    private String bankBin = "970436";

    @Value("${bank.name:Vietcombank (VCB)}")
    private String bankName = "Vietcombank (VCB)";

    @Value("${bank.account-number:1040414143}")
    private String bankAccountNumber = "1040414143";

    @Value("${bank.account-name:TRUONG HOANG BAO}")
    private String bankAccountName = "TRUONG HOANG BAO";

    @Value("${bank.qr-template:compact2}")
    private String bankQrTemplate = "compact2";

    // Khóa bí mật xác thực Webhook ngân hàng (SePay / Casso) gọi về /payments/bank-webhook
    @Value("${bank.webhook-secret:ctut-bank-webhook-secret-change-me}")
    private String bankWebhookSecret = "ctut-bank-webhook-secret-change-me";
}
