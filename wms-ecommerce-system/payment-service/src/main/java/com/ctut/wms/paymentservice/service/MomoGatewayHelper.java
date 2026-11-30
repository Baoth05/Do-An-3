package com.ctut.wms.paymentservice.service;

import com.ctut.wms.paymentservice.config.MomoConfig;
import com.ctut.wms.paymentservice.config.MomoSecurity;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestTemplate;

import java.math.BigDecimal;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Helper dùng chung để khởi tạo giao dịch MoMo V2 (ký HMAC-SHA256) và tạo VietQR dự phòng.
 */
@Component
@RequiredArgsConstructor
@Slf4j
public class MomoGatewayHelper {

    public record GatewayLinks(String payUrl, String qrCodeUrl, String deeplink) {}

    private final RestTemplate restTemplate;
    private final MomoConfig momoConfig;

    public GatewayLinks createLinks(String momoOrderId, String requestId, BigDecimal soTien, String orderInfo) {
        long amount = soTien.longValue();
        String redirectUrl = momoConfig.getRedirectUrl();
        String extraData = "";

        String rawSignature = "accessKey=" + momoConfig.getAccessKey()
                + "&amount=" + amount
                + "&extraData=" + extraData
                + "&ipnUrl=" + momoConfig.getIpnUrl()
                + "&orderId=" + momoOrderId
                + "&orderInfo=" + orderInfo
                + "&partnerCode=" + momoConfig.getPartnerCode()
                + "&redirectUrl=" + redirectUrl
                + "&requestId=" + requestId
                + "&requestType=captureWallet";

        String signature = MomoSecurity.signHmacSHA256(rawSignature, momoConfig.getSecretKey());

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("partnerCode", momoConfig.getPartnerCode());
        body.put("partnerName", momoConfig.getAccountName());
        body.put("storeId", momoConfig.getPartnerCode());
        body.put("requestId", requestId);
        body.put("amount", amount);
        body.put("orderId", momoOrderId);
        body.put("orderInfo", orderInfo);
        body.put("redirectUrl", redirectUrl);
        body.put("ipnUrl", momoConfig.getIpnUrl());
        body.put("lang", "vi");
        body.put("extraData", extraData);
        body.put("requestType", "captureWallet");
        body.put("signature", signature);

        String payUrl = null;
        String qrCodeUrl = null;
        String deeplink = null;

        try {
            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            HttpEntity<Map<String, Object>> entity = new HttpEntity<>(body, headers);

            log.info("Đang kết nối tới MoMo API Gateway: {}", momoConfig.getApiUrl());
            ResponseEntity<Map> response = restTemplate.postForEntity(momoConfig.getApiUrl(), entity, Map.class);
            if (response.getStatusCode().is2xxSuccessful() && response.getBody() != null) {
                Map respBody = response.getBody();
                Object resultCode = respBody.get("resultCode");
                if (resultCode != null && ("0".equals(resultCode.toString()) || "9000".equals(resultCode.toString()))) {
                    payUrl = (String) respBody.get("payUrl");
                    qrCodeUrl = (String) respBody.get("qrCodeUrl");
                    deeplink = (String) respBody.get("deeplink");
                }
            }
        } catch (Exception e) {
            log.warn("Cảnh báo: Không thể gọi trực tiếp MoMo Gateway: {}. Dùng chế độ VietQR trực tiếp.", e.getMessage());
        }

        if (payUrl == null || payUrl.isEmpty()) {
            payUrl = "https://me.momo.vn/" + momoConfig.getAccountNumber();
        }
        if (qrCodeUrl == null || qrCodeUrl.isEmpty()) {
            qrCodeUrl = buildVietQrUrl(soTien, orderInfo);
        }
        if (deeplink == null || deeplink.isEmpty()) {
            deeplink = "momo://?action=payWithApp&isScanQR=true";
        }
        return new GatewayLinks(payUrl, qrCodeUrl, deeplink);
    }

    public String buildVietQrUrl(BigDecimal soTien, String transferMemo) {
        long amount = soTien.longValue();
        String bankBin = (momoConfig.getBankBin() != null && !momoConfig.getBankBin().isBlank())
                ? momoConfig.getBankBin().trim()
                : "970436";
        String bankAcc = (momoConfig.getBankAccountNumber() != null && !momoConfig.getBankAccountNumber().isBlank())
                ? momoConfig.getBankAccountNumber().trim()
                : momoConfig.getAccountNumber();
        String bankOwner = (momoConfig.getBankAccountName() != null && !momoConfig.getBankAccountName().isBlank())
                ? momoConfig.getBankAccountName().trim()
                : momoConfig.getAccountName();
        String template = (momoConfig.getBankQrTemplate() != null && !momoConfig.getBankQrTemplate().isBlank())
                ? momoConfig.getBankQrTemplate().trim()
                : "compact2";
        try {
            String encodedInfo = URLEncoder.encode(transferMemo, StandardCharsets.UTF_8);
            String encodedName = URLEncoder.encode(bankOwner, StandardCharsets.UTF_8);
            return "https://img.vietqr.io/image/" + bankBin + "-" + bankAcc
                    + "-" + template + ".png?amount=" + amount + "&addInfo=" + encodedInfo + "&accountName=" + encodedName;
        } catch (Exception e) {
            return "https://img.vietqr.io/image/" + bankBin + "-" + bankAcc + "-" + template + ".png?amount=" + amount;
        }
    }
}
