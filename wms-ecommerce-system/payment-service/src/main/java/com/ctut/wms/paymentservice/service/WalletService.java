package com.ctut.wms.paymentservice.service;

import com.ctut.wms.paymentservice.client.IdentityClient;
import com.ctut.wms.paymentservice.client.OrderClient;
import com.ctut.wms.paymentservice.config.MomoConfig;
import com.ctut.wms.paymentservice.dto.WalletDtos.*;
import com.ctut.wms.paymentservice.entity.GiaoDichMoMo;
import com.ctut.wms.paymentservice.entity.Wallet;
import com.ctut.wms.paymentservice.entity.WalletTransaction;
import com.ctut.wms.paymentservice.repository.GiaoDichMoMoRepository;
import com.ctut.wms.paymentservice.repository.WalletRepository;
import com.ctut.wms.paymentservice.repository.WalletTransactionRepository;
import com.ctut.wms.paymentservice.security.CurrentUser;
import com.ctut.wms.paymentservice.security.ForbiddenException;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Quản lý Ví Điện Tử CTUT Pay dùng tiền thật:
 *  - Số dư lưu tại payment_db (khởi tạo 0 đ, không tự cấp tiền ảo).
 *  - Nạp tiền qua MoMo IPN (tự động cộng khi có IPN hợp lệ) hoặc VietQR ngân hàng (Admin đối soát xác nhận).
 *  - Chuyển tiền trực tiếp giữa các tài khoản (P2P) và thanh toán đơn hàng (trừ ví thật + đồng bộ PAID).
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class WalletService {

    private static final BigDecimal MIN_TOPUP = BigDecimal.valueOf(1_000);
    private static final BigDecimal MAX_TOPUP = BigDecimal.valueOf(100_000_000);
    private static final BigDecimal MIN_TRANSFER = BigDecimal.valueOf(1_000);
    private static final Set<String> PAID_STATUSES = Set.of("ĐÃ THANH TOÁN", "PAID", "SUCCESS");
    private static final Pattern TOPUP_CODE_PATTERN = Pattern.compile("NAP-?[A-Z0-9]{8}", Pattern.CASE_INSENSITIVE);
    private static final Pattern ORDER_CODE_PATTERN = Pattern.compile("(CHECKOUT|DH)-?[A-Z0-9]{8}", Pattern.CASE_INSENSITIVE);
    private static final Pattern PLUS_AMOUNT_PATTERN = Pattern.compile(
            "\\+\\s*([0-9][0-9.,]*)\\s*(?:VND|VNĐ|Đ|D\\b)",
            Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);
    private static final Pattern VERB_AMOUNT_PATTERN = Pattern.compile(
            "(?:nhận(?:\\s+được)?|nhan(?:\\s+duoc)?|cộng|cong|tăng(?:\\s+thêm)?|tang(?:\\s+them)?|nạp(?:\\s+thành\\s+công)?|nap(?:\\s+thanh\\s+cong)?)\\s*:?\\s*\\+?\\s*([0-9][0-9.,]*)\\s*(?:VND|VNĐ|Đ|D\\b)",
            Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);
    private static final Pattern PLUS_NUMBER_PATTERN = Pattern.compile("\\+\\s*([0-9][0-9.,]{2,})");
    private static final Pattern OUTGOING_AMOUNT_PATTERN = Pattern.compile(
            "(?:^|\\s)-\\s*[0-9][0-9.,]*\\s*(?:VND|VNĐ|Đ|D\\b)",
            Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);
    private static final Pattern OUTGOING_VERB_PATTERN = Pattern.compile(
            "(?:đã\\s+chuyển|da\\s+chuyen|chuyển\\s+tiền\\s+thành\\s+công|chuyen\\s+tien\\s+thanh\\s+cong|thanh\\s+toán\\s+cho|thanh\\s+toan\\s+cho|bị\\s+trừ|bi\\s+tru|rút\\s+tiền|rut\\s+tien)",
            Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);
    private static final Pattern INCOMING_HINT_PATTERN = Pattern.compile(
            "\\+\\s*[0-9]|nhận(?:\\s+được)?|nhan(?:\\s+duoc)?|cộng|cong|tăng|tang",
            Pattern.CASE_INSENSITIVE | Pattern.UNICODE_CASE);

    private final WalletRepository walletRepository;
    private final WalletTransactionRepository transactionRepository;
    private final GiaoDichMoMoRepository momoRepository;
    private final MomoGatewayHelper momoGatewayHelper;
    private final MomoConfig momoConfig;
    private final OrderClient orderClient;
    private final IdentityClient identityClient;

    @Transactional
    public WalletSummaryResponse getMyWallet() {
        Long userId = requireUserId();
        Wallet wallet = getOrCreateWallet(userId, CurrentUser.account());
        List<WalletTransaction> txs = transactionRepository.findByNguoiDungIdOrderByIdDesc(userId);
        return WalletSummaryResponse.builder()
                .nguoiDungId(wallet.getNguoiDungId())
                .taiKhoan(wallet.getTaiKhoan())
                .soDu(wallet.getSoDu())
                .trangThai(wallet.getTrangThai())
                .receiverBankName(momoConfig.getBankName())
                .receiverBankBin(momoConfig.getBankBin())
                .receiverAccountNumber(momoConfig.getBankAccountNumber())
                .receiverAccountName(momoConfig.getBankAccountName())
                .momoAccountNumber(momoConfig.getAccountNumber())
                .momoAccountName(momoConfig.getAccountName())
                .transactions(txs)
                .build();
    }

    @Transactional
    public WalletTransaction createTopUp(TopUpRequest request) {
        Long userId = requireUserId();
        BigDecimal amount = request != null ? request.getSoTien() : null;
        if (amount == null || amount.compareTo(MIN_TOPUP) < 0) {
            throw new IllegalArgumentException("Số tiền nạp tối thiểu là 1.000 đ!");
        }
        if (amount.compareTo(MAX_TOPUP) > 0) {
            throw new IllegalArgumentException("Số tiền nạp mỗi lần tối đa 100.000.000 đ!");
        }

        Wallet wallet = getOrCreateWallet(userId, CurrentUser.account());
        String method = (request.getPhuongThuc() != null && !request.getPhuongThuc().isBlank())
                ? request.getPhuongThuc().trim().toUpperCase()
                : "BANK_QR";
        if (!"MOMO".equals(method) && !"BANK_QR".equals(method)) {
            throw new IllegalArgumentException("Phương thức nạp phải là MOMO hoặc BANK_QR!");
        }

        String maGiaoDich = "NAP" + UUID.randomUUID().toString().replace("-", "").substring(0, 8).toUpperCase();
        String transferMemo = "DOAN " + maGiaoDich;
        String momoOrderId = "WALLET_" + maGiaoDich + "_" + System.currentTimeMillis();
        String requestId = String.valueOf(System.currentTimeMillis());

        MomoGatewayHelper.GatewayLinks links = "MOMO".equals(method)
                ? momoGatewayHelper.createLinks(momoOrderId, requestId, amount, transferMemo)
                : new MomoGatewayHelper.GatewayLinks(null, momoGatewayHelper.buildVietQrUrl(amount, transferMemo), null);

        if ("MOMO".equals(method)) {
            GiaoDichMoMo gd = new GiaoDichMoMo();
            gd.setDonHangId(maGiaoDich);
            gd.setMomoOrderId(momoOrderId);
            gd.setMomoRequestId(requestId);
            gd.setSoTien(amount);
            gd.setPhuongThuc("MOMO_WALLET_TOPUP");
            gd.setThongTinDonHang(transferMemo);
            gd.setPayUrl(links.payUrl());
            gd.setQrCodeUrl(links.qrCodeUrl());
            gd.setDeeplink(links.deeplink());
            gd.setSoDienThoaiNhanTien(momoConfig.getAccountNumber());
            gd.setTenNguoiNhan(momoConfig.getAccountName());
            gd.setTrangThai("PENDING");
            momoRepository.save(gd);
        }

        String note = (request.getGhiChu() != null && !request.getGhiChu().isBlank())
                ? request.getGhiChu().trim()
                : ("MOMO".equals(method) ? "Nạp tiền ví qua MoMo" : "Nạp tiền ví qua chuyển khoản VietQR");

        WalletTransaction tx = WalletTransaction.builder()
                .maGiaoDich(maGiaoDich)
                .nguoiDungId(userId)
                .taiKhoan(wallet.getTaiKhoan())
                .loaiGiaoDich("NAP_TIEN")
                .phuongThuc(method)
                .soTien(amount)
                .soDuTruoc(wallet.getSoDu())
                .soDuSau(wallet.getSoDu())
                .noiDung(note)
                .trangThai("PENDING")
                .momoOrderId("MOMO".equals(method) ? momoOrderId : null)
                .qrCodeUrl(links.qrCodeUrl())
                .payUrl(links.payUrl())
                .build();
        return transactionRepository.save(tx);
    }

    @Transactional
    public void handleMomoTopUpIpn(String momoOrderId, boolean success) {
        WalletTransaction tx = transactionRepository.findByMomoOrderId(momoOrderId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy giao dịch nạp ví MoMo: " + momoOrderId));
        if (!"PENDING".equals(tx.getTrangThai())) {
            return;
        }
        if (success) {
            creditWalletForTopUp(tx, "Xác nhận tự động qua MoMo IPN");
        } else {
            tx.setTrangThai("FAILED");
            tx.setGhiChuAdmin("MoMo báo giao dịch không thành công");
            transactionRepository.save(tx);
        }
    }

    @Transactional
    public WalletTransaction confirmTopUp(Long txId, String ghiChu) {
        CurrentUser.requireAdmin();
        WalletTransaction tx = transactionRepository.findById(txId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy giao dịch nạp ví ID = " + txId));
        if (!"NAP_TIEN".equals(tx.getLoaiGiaoDich())) {
            throw new IllegalArgumentException("Chỉ có thể duyệt giao dịch nạp tiền!");
        }
        if (!"PENDING".equals(tx.getTrangThai())) {
            throw new IllegalArgumentException("Giao dịch này đã ở trạng thái [" + tx.getTrangThai() + "]!");
        }
        return creditWalletForTopUp(tx, (ghiChu != null && !ghiChu.isBlank()) ? ghiChu.trim() : "Admin đã đối soát nhận tiền thực tế");
    }

    @Transactional
    public WalletTransaction rejectTopUp(Long txId, String reason) {
        CurrentUser.requireAdmin();
        WalletTransaction tx = transactionRepository.findById(txId)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy giao dịch nạp ví ID = " + txId));
        if (!"NAP_TIEN".equals(tx.getLoaiGiaoDich()) || !"PENDING".equals(tx.getTrangThai())) {
            throw new IllegalArgumentException("Chỉ từ chối được yêu cầu nạp tiền đang chờ duyệt!");
        }
        tx.setTrangThai("REJECTED");
        tx.setGhiChuAdmin((reason != null && !reason.isBlank()) ? reason.trim() : "Chưa nhận được tiền chuyển khoản");
        return transactionRepository.save(tx);
    }

    public List<WalletTransaction> getTopUpsForAdmin() {
        CurrentUser.requireAdmin();
        return transactionRepository.findByLoaiGiaoDichOrderByIdDesc("NAP_TIEN");
    }

    /** Cho phép người gửi kiểm tra họ tên người nhận trước khi xác nhận chuyển tiền P2P. */
    public RecipientPreviewResponse previewRecipient(String taiKhoan) {
        requireUserId();
        IdentityClient.UserSummary user = identityClient.findByAccount(taiKhoan);
        return RecipientPreviewResponse.builder()
                .id(user.getId())
                .taiKhoan(user.getTaiKhoan())
                .hoTen(user.getHoTen())
                .trangThai(user.getTrangThai())
                .build();
    }

    /** Cho phép chủ giao dịch (hoặc Admin) kiểm tra trạng thái xử lý của lệnh nạp tiền theo thời gian thực. */
    public WalletTransaction getTopUpStatus(String maGiaoDich) {
        if (maGiaoDich == null || maGiaoDich.isBlank()) {
            throw new IllegalArgumentException("Thiếu mã giao dịch nạp tiền!");
        }
        WalletTransaction tx = findTopUpTransactionByToken(maGiaoDich.trim().toUpperCase())
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lệnh nạp [" + maGiaoDich + "]!"));
        CurrentUser.requireSelfOrAdmin(tx.getNguoiDungId());
        return tx;
    }

    /**
     * Webhook nhận biến động số dư ngân hàng tự động (tương thích cả SePay và Casso V2).
     * Xử lý cả nạp ví CTUT Pay (NAP...) và thanh toán đơn hàng VietQR (CHECKOUT... / DH...).
     */
    @Transactional
    public Map<String, Object> handleBankWebhook(BankWebhookRequest payload, String authHeader, String secretHeader) {
        String configuredSecret = momoConfig.getBankWebhookSecret();
        if (configuredSecret == null || configuredSecret.isBlank()) {
            throw new ForbiddenException("Webhook ngân hàng tự động chưa được cấu hình BANK_WEBHOOK_SECRET!");
        }
        String presented = extractWebhookToken(authHeader, secretHeader);
        if (presented == null || !MessageDigest.isEqual(
                configuredSecret.getBytes(StandardCharsets.UTF_8),
                presented.getBytes(StandardCharsets.UTF_8))) {
            throw new ForbiddenException("Khóa xác thực Webhook ngân hàng không hợp lệ!");
        }
        if (payload == null) {
            throw new IllegalArgumentException("Payload webhook trống!");
        }

        List<Map<String, Object>> results = new ArrayList<>();
        if (payload.getData() != null && !payload.getData().isEmpty()) {
            for (CassoItem item : payload.getData()) {
                results.add(processIncomingBankTransfer(item.getDescription(), item.getAmount(), null, item.getId()));
            }
            return Map.of("success", true, "provider", "CASSO", "processedCount", results.size(), "results", results);
        }

        String text = resolveWebhookText(payload);
        BigDecimal receivedAmount = payload.getTransferAmount() != null ? payload.getTransferAmount() : payload.getAmount();
        String transferType = payload.getTransferType();
        if (receivedAmount == null && !text.isBlank()) {
            if (isOutgoingNotification(text)) {
                transferType = "out";
            } else {
                receivedAmount = extractIncomingAmountFromText(text);
            }
        }
        return processIncomingBankTransfer(text, receivedAmount, transferType, payload.getId());
    }

    private Map<String, Object> processIncomingBankTransfer(String rawText, BigDecimal receivedAmount, String transferType, Long extId) {
        if (transferType != null && !"in".equalsIgnoreCase(transferType.trim())) {
            return Map.of("success", true, "ignored", true, "reason", "Chỉ xử lý giao dịch tiền vào");
        }
        if (receivedAmount == null || receivedAmount.compareTo(BigDecimal.ZERO) <= 0) {
            return Map.of("success", true, "ignored", true, "reason", "Số tiền không phải giao dịch tiền vào");
        }

        String text = (rawText != null ? rawText : "").toUpperCase();

        // 1. Khớp lệnh nạp ví CTUT Pay (NAPxxxxxxxx hoặc NAP-xxxxxxxx)
        Matcher topUpMatcher = TOPUP_CODE_PATTERN.matcher(text);
        if (topUpMatcher.find()) {
            String rawCode = topUpMatcher.group();
            WalletTransaction tx = findTopUpTransactionByToken(rawCode)
                    .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lệnh nạp [" + rawCode + "]!"));
            if (!"PENDING".equals(tx.getTrangThai())) {
                return Map.of("success", true, "alreadyProcessed", true, "maGiaoDich", tx.getMaGiaoDich(), "trangThai", tx.getTrangThai());
            }
            if (receivedAmount.compareTo(tx.getSoTien()) < 0) {
                throw new IllegalArgumentException("Số tiền chuyển khoản thực nhận (" + receivedAmount
                        + ") nhỏ hơn số tiền yêu cầu (" + tx.getSoTien() + ")!");
            }
            WalletTransaction updated = creditWalletForTopUp(tx, "Xác nhận tự động qua Webhook ngân hàng");
            return Map.of(
                    "success", true,
                    "type", "WALLET_TOPUP",
                    "maGiaoDich", updated.getMaGiaoDich(),
                    "trangThai", updated.getTrangThai(),
                    "soDuMoi", updated.getSoDuSau()
            );
        }

        // 2. Khớp thanh toán đơn hàng VietQR (CHECKOUT-xxxxxxxx / DH-xxxxxxxx hoặc dạng không gạch ngang)
        Matcher orderMatcher = ORDER_CODE_PATTERN.matcher(text);
        if (orderMatcher.find()) {
            String rawOrderToken = orderMatcher.group();
            GiaoDichMoMo gd = findOrderGatewayTransaction(rawOrderToken)
                    .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy giao dịch đơn hàng [" + rawOrderToken + "]!"));
            if ("SUCCESS".equalsIgnoreCase(gd.getTrangThai())) {
                return Map.of("success", true, "alreadyProcessed", true, "donHangId", gd.getDonHangId(), "trangThai", gd.getTrangThai());
            }
            if (receivedAmount.compareTo(gd.getSoTien()) < 0) {
                throw new IllegalArgumentException("Số tiền chuyển khoản thực nhận (" + receivedAmount
                        + ") nhỏ hơn tổng đơn hàng (" + gd.getSoTien() + ")!");
            }
            gd.setTrangThai("SUCCESS");
            if (extId != null) {
                gd.setMomoTransId(extId);
            }
            momoRepository.save(gd);
            orderClient.syncPaymentStatus(gd.getDonHangId(), "ĐÃ THANH TOÁN");
            log.info("Webhook ngân hàng đã xác nhận thanh toán đơn hàng {} ({} đ)", gd.getDonHangId(), receivedAmount);
            return Map.of(
                    "success", true,
                    "type", "ORDER_PAYMENT",
                    "donHangId", gd.getDonHangId(),
                    "trangThai", "SUCCESS"
            );
        }

        return Map.of("success", true, "ignored", true, "reason", "Không tìm thấy mã NAP/CHECKOUT/DH trong nội dung chuyển khoản");
    }

    private Optional<WalletTransaction> findTopUpTransactionByToken(String rawCode) {
        String upper = rawCode.toUpperCase();
        Optional<WalletTransaction> direct = transactionRepository.findByMaGiaoDich(upper);
        if (direct.isPresent()) return direct;
        if (upper.startsWith("NAP") && !upper.startsWith("NAP-")) {
            return transactionRepository.findByMaGiaoDich("NAP-" + upper.substring(3));
        }
        if (upper.startsWith("NAP-")) {
            return transactionRepository.findByMaGiaoDich("NAP" + upper.substring(4));
        }
        return Optional.empty();
    }

    private Optional<GiaoDichMoMo> findOrderGatewayTransaction(String rawToken) {
        String upper = rawToken.toUpperCase();
        String canonical = upper;
        if (upper.startsWith("CHECKOUT") && !upper.startsWith("CHECKOUT-")) {
            canonical = "CHECKOUT-" + upper.substring(8);
        } else if (upper.startsWith("DH") && !upper.startsWith("DH-")) {
            canonical = "DH-" + upper.substring(2);
        }
        Optional<GiaoDichMoMo> found = momoRepository.findFirstByDonHangIdOrderByIdDesc(canonical);
        return found.isPresent() ? found : momoRepository.findFirstByDonHangIdOrderByIdDesc(upper);
    }

    private static String resolveWebhookText(BankWebhookRequest payload) {
        List<String> parts = new ArrayList<>();
        for (String candidate : new String[] {
                payload.getTitle(),
                payload.getContent(),
                payload.getDescription(),
                payload.getNotificationText(),
                payload.getRawText(),
                payload.getMessage()
        }) {
            if (candidate != null && !candidate.isBlank()) {
                parts.add(candidate.trim());
            }
        }
        return String.join(" ", parts);
    }

    private static boolean isOutgoingNotification(String text) {
        if (OUTGOING_AMOUNT_PATTERN.matcher(text).find()) {
            return true;
        }
        return OUTGOING_VERB_PATTERN.matcher(text).find() && !INCOMING_HINT_PATTERN.matcher(text).find();
    }

    /** Trích xuất số tiền nhận vào (VND) từ chuỗi thông báo biến động số dư VCB / MoMo / SMS. */
    private static BigDecimal extractIncomingAmountFromText(String text) {
        for (Pattern pattern : new Pattern[] { PLUS_AMOUNT_PATTERN, VERB_AMOUNT_PATTERN, PLUS_NUMBER_PATTERN }) {
            Matcher matcher = pattern.matcher(text);
            if (matcher.find()) {
                BigDecimal parsed = parseVietnameseAmount(matcher.group(1));
                if (parsed != null && parsed.compareTo(BigDecimal.ZERO) > 0) {
                    return parsed;
                }
            }
        }
        return null;
    }

    private static BigDecimal parseVietnameseAmount(String rawNumber) {
        if (rawNumber == null || rawNumber.isBlank()) {
            return null;
        }
        String cleaned = rawNumber.trim().replaceFirst("[.,]00$", "");
        String digitsOnly = cleaned.replace(".", "").replace(",", "");
        if (digitsOnly.isBlank()) {
            return null;
        }
        try {
            return new BigDecimal(digitsOnly);
        } catch (NumberFormatException ex) {
            return null;
        }
    }

    private static String extractWebhookToken(String authHeader, String secretHeader) {
        if (secretHeader != null && !secretHeader.isBlank()) {
            return secretHeader.trim();
        }
        if (authHeader != null && !authHeader.isBlank()) {
            String trimmed = authHeader.trim();
            if (trimmed.regionMatches(true, 0, "Apikey ", 0, 7)) {
                return trimmed.substring(7).trim();
            }
            if (trimmed.regionMatches(true, 0, "Bearer ", 0, 7)) {
                return trimmed.substring(7).trim();
            }
            return trimmed;
        }
        return null;
    }

    @Transactional
    public WalletTransaction transfer(TransferRequest request) {
        Long senderId = requireUserId();
        if (request == null || request.getSoTien() == null || request.getSoTien().compareTo(MIN_TRANSFER) < 0) {
            throw new IllegalArgumentException("Số tiền chuyển tối thiểu là 1.000 đ!");
        }

        IdentityClient.UserSummary recipient = identityClient.findByAccount(request.getTaiKhoanNhan());
        if (Boolean.FALSE.equals(recipient.getTrangThai())) {
            throw new IllegalArgumentException("Tài khoản người nhận đang bị khóa!");
        }
        if (senderId.equals(recipient.getId())) {
            throw new IllegalArgumentException("Không thể tự chuyển tiền cho chính mình!");
        }

        BigDecimal amount = request.getSoTien();
        Wallet senderWallet = getOrCreateWallet(senderId, CurrentUser.account());
        if (senderWallet.getSoDu().compareTo(amount) < 0) {
            throw new IllegalArgumentException("Số dư ví không đủ để thực hiện giao dịch!");
        }

        Wallet recipientWallet = getOrCreateWallet(recipient.getId(), recipient.getTaiKhoan());

        BigDecimal senderBefore = senderWallet.getSoDu();
        BigDecimal senderAfter = senderBefore.subtract(amount);
        senderWallet.setSoDu(senderAfter);
        walletRepository.save(senderWallet);

        BigDecimal receiverBefore = recipientWallet.getSoDu();
        BigDecimal receiverAfter = receiverBefore.add(amount);
        recipientWallet.setSoDu(receiverAfter);
        walletRepository.save(recipientWallet);

        String refCode = "CK-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase();
        String message = (request.getNoiDung() != null && !request.getNoiDung().isBlank())
                ? request.getNoiDung().trim()
                : "Chuyển tiền nội bộ ví CTUT Pay";

        WalletTransaction outgoing = transactionRepository.save(WalletTransaction.builder()
                .maGiaoDich(refCode + "-OUT")
                .nguoiDungId(senderId)
                .taiKhoan(senderWallet.getTaiKhoan())
                .loaiGiaoDich("CHUYEN_DI")
                .phuongThuc("WALLET_TRANSFER")
                .soTien(amount)
                .soDuTruoc(senderBefore)
                .soDuSau(senderAfter)
                .doiTacId(recipient.getId())
                .doiTacTaiKhoan(recipient.getTaiKhoan())
                .noiDung("Chuyển tới @" + recipient.getTaiKhoan() + ": " + message)
                .trangThai("COMPLETED")
                .build());

        transactionRepository.save(WalletTransaction.builder()
                .maGiaoDich(refCode + "-IN")
                .nguoiDungId(recipient.getId())
                .taiKhoan(recipientWallet.getTaiKhoan())
                .loaiGiaoDich("NHAN_TIEN")
                .phuongThuc("WALLET_TRANSFER")
                .soTien(amount)
                .soDuTruoc(receiverBefore)
                .soDuSau(receiverAfter)
                .doiTacId(senderId)
                .doiTacTaiKhoan(senderWallet.getTaiKhoan())
                .noiDung("Nhận từ @" + senderWallet.getTaiKhoan() + ": " + message)
                .trangThai("COMPLETED")
                .build());

        return outgoing;
    }

    @Transactional
    public WalletTransaction payOrderWithWallet(WalletPayRequest request) {
        Long buyerId = requireUserId();
        String target = (request.getMaGiaoDichGoc() != null && !request.getMaGiaoDichGoc().isBlank())
                ? request.getMaGiaoDichGoc().trim()
                : (request.getDonHangId() != null ? request.getDonHangId().trim() : null);
        if (target == null || target.isBlank()) {
            throw new IllegalArgumentException("Thiếu mã đơn hàng hoặc mã phiên checkout!");
        }

        List<OrderClient.OrderSummary> orders = orderClient.findOrders(request.getDonHangId(), request.getMaGiaoDichGoc());
        if (orders.isEmpty()) {
            throw new IllegalArgumentException("Không tìm thấy đơn hàng cần thanh toán!");
        }
        BigDecimal totalDue = BigDecimal.ZERO;
        for (OrderClient.OrderSummary o : orders) {
            CurrentUser.requireSelfOrAdmin(o.getNguoiDungId());
            if (o.getTrangThaiThanhToan() != null && PAID_STATUSES.contains(o.getTrangThaiThanhToan().toUpperCase())) {
                throw new IllegalArgumentException("Đơn hàng " + o.getMaDonHang() + " đã được thanh toán!");
            }
            if (o.getTrangThaiDonHang() != null && o.getTrangThaiDonHang().toUpperCase().startsWith("CANCELLED")) {
                throw new IllegalArgumentException("Đơn hàng " + o.getMaDonHang() + " đã bị hủy!");
            }
            if (o.getTongThanhToan() != null) {
                totalDue = totalDue.add(o.getTongThanhToan());
            }
        }
        if (totalDue.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("Số tiền thanh toán phải lớn hơn 0!");
        }

        Wallet wallet = getOrCreateWallet(buyerId, CurrentUser.account());
        if (wallet.getSoDu().compareTo(totalDue) < 0) {
            throw new IllegalArgumentException("Số dư ví CTUT Pay không đủ ("
                    + wallet.getSoDu().toPlainString() + " đ), cần " + totalDue.toPlainString() + " đ!");
        }

        BigDecimal before = wallet.getSoDu();
        BigDecimal after = before.subtract(totalDue);
        wallet.setSoDu(after);
        walletRepository.save(wallet);

        WalletTransaction tx = transactionRepository.save(WalletTransaction.builder()
                .maGiaoDich("TT-" + UUID.randomUUID().toString().substring(0, 8).toUpperCase())
                .nguoiDungId(buyerId)
                .taiKhoan(wallet.getTaiKhoan())
                .loaiGiaoDich("THANH_TOAN_DON")
                .phuongThuc("WALLET_ORDER")
                .soTien(totalDue)
                .soDuTruoc(before)
                .soDuSau(after)
                .donHangId(request.getDonHangId() != null ? request.getDonHangId() : target)
                .maGiaoDichGoc(request.getMaGiaoDichGoc())
                .noiDung("Thanh toán đơn hàng " + target + " bằng Ví CTUT Pay")
                .trangThai("COMPLETED")
                .build());

        orderClient.syncPaymentStatus(target, "ĐÃ THANH TOÁN");
        log.info("Đã thanh toán {} qua Ví CTUT Pay cho user {} (số tiền {})", target, buyerId, totalDue);
        return tx;
    }

    private WalletTransaction creditWalletForTopUp(WalletTransaction tx, String adminNote) {
        Wallet wallet = getOrCreateWallet(tx.getNguoiDungId(), tx.getTaiKhoan());
        BigDecimal before = wallet.getSoDu();
        BigDecimal after = before.add(tx.getSoTien());
        wallet.setSoDu(after);
        walletRepository.save(wallet);

        tx.setSoDuTruoc(before);
        tx.setSoDuSau(after);
        tx.setTrangThai("COMPLETED");
        tx.setGhiChuAdmin(adminNote);
        return transactionRepository.save(tx);
    }

    private Wallet getOrCreateWallet(Long userId, String accountName) {
        return walletRepository.findByNguoiDungId(userId)
                .map(existing -> {
                    if ((existing.getTaiKhoan() == null || existing.getTaiKhoan().isBlank()) && accountName != null) {
                        existing.setTaiKhoan(accountName);
                        return walletRepository.save(existing);
                    }
                    return existing;
                })
                .orElseGet(() -> walletRepository.save(Wallet.builder()
                        .nguoiDungId(userId)
                        .taiKhoan(accountName != null ? accountName : ("user-" + userId))
                        .soDu(BigDecimal.ZERO)
                        .trangThai("ACTIVE")
                        .build()));
    }

    private Long requireUserId() {
        Long id = CurrentUser.id();
        if (id == null) {
            throw new IllegalArgumentException("Không xác định được tài khoản người dùng hiện tại!");
        }
        return id;
    }
}
