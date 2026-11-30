package com.ctut.wms.paymentservice.dto;

import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import com.ctut.wms.paymentservice.entity.WalletTransaction;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.util.List;

public class WalletDtos {

    @Data
    public static class TopUpRequest {
        private BigDecimal soTien;
        private String phuongThuc; // MOMO | BANK_QR
        private String ghiChu;
    }

    @Data
    public static class TransferRequest {
        private String taiKhoanNhan;
        private BigDecimal soTien;
        private String noiDung;
    }

    @Data
    public static class WalletPayRequest {
        private String donHangId;
        private String maGiaoDichGoc;
    }

    @Data
    public static class AdminDecisionRequest {
        private String ghiChu;
    }

    /** Payload Webhook biến động số dư ngân hàng (tương thích SePay, Casso V2 và thông báo MacroDroid/SMS). */
    @Data
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class BankWebhookRequest {
        // Trường chuẩn SePay (object đơn)
        private Long id;
        private String content;
        private String description;
        private BigDecimal transferAmount;
        private BigDecimal amount;
        private String transferType; // SePay: "in" | "out"
        private String referenceCode;
        private String gateway;
        private String accountNumber;

        // Trường chuẩn Casso V2 ({ error: 0, data: [...] })
        private Integer error;
        private List<CassoItem> data;

        // Trường cho app chuyển tiếp thông báo điện thoại (MacroDroid / SMS / Notification Forwarder)
        private String title;
        private String notificationText;
        private String rawText;
        private String message;
        private String appPackage;
    }

    @Data
    @JsonIgnoreProperties(ignoreUnknown = true)
    public static class CassoItem {
        private Long id;
        private String tid;
        private String description;
        private BigDecimal amount;
        private String when;
        private String bankSubAccId;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class RecipientPreviewResponse {
        private Long id;
        private String taiKhoan;
        private String hoTen;
        private Boolean trangThai;
    }

    @Data
    @Builder
    @NoArgsConstructor
    @AllArgsConstructor
    public static class WalletSummaryResponse {
        private Long nguoiDungId;
        private String taiKhoan;
        private BigDecimal soDu;
        private String trangThai;
        private String receiverBankName;
        private String receiverBankBin;
        private String receiverAccountNumber;
        private String receiverAccountName;
        private String momoAccountNumber;
        private String momoAccountName;
        private List<WalletTransaction> transactions;
    }
}
