package com.ctut.wms.paymentservice.service;

import com.ctut.wms.paymentservice.client.IdentityClient;
import com.ctut.wms.paymentservice.client.OrderClient;
import com.ctut.wms.paymentservice.config.MomoConfig;
import com.ctut.wms.paymentservice.dto.WalletDtos.*;
import com.ctut.wms.paymentservice.entity.Wallet;
import com.ctut.wms.paymentservice.entity.WalletTransaction;
import com.ctut.wms.paymentservice.repository.GiaoDichMoMoRepository;
import com.ctut.wms.paymentservice.repository.WalletRepository;
import com.ctut.wms.paymentservice.repository.WalletTransactionRepository;
import com.ctut.wms.paymentservice.security.ForbiddenException;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestTemplate;
import org.springframework.web.context.request.RequestContextHolder;
import org.springframework.web.context.request.ServletRequestAttributes;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicLong;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

/** Kiểm thử ví tiền thật CTUT Pay: khởi tạo số dư 0, nạp tiền qua Admin/IPN, chuyển tiền P2P và thanh toán đơn. */
@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class WalletServiceTest {

    @Mock WalletRepository walletRepository;
    @Mock WalletTransactionRepository txRepository;
    @Mock GiaoDichMoMoRepository momoRepository;
    @Mock RestTemplate restTemplate;
    @Mock OrderClient orderClient;
    @Mock IdentityClient identityClient;

    WalletService walletService;
    Wallet aliceWallet;
    Wallet bobWallet;

    @BeforeEach
    void setUp() {
        MomoConfig momoConfig = new MomoConfig();
        momoConfig.setPartnerCode("MOMOTEST");
        momoConfig.setAccessKey("access");
        momoConfig.setSecretKey("secret-key");
        momoConfig.setApiUrl("https://momo.invalid/create");
        momoConfig.setRedirectUrl("http://localhost:5173/payment-result");
        momoConfig.setIpnUrl("http://localhost:8080/payments/momo-ipn");
        momoConfig.setAccountNumber("0971694448");
        momoConfig.setAccountName("Trương Hoàng Bảo");
        momoConfig.setBankBin("970436");
        momoConfig.setBankName("Vietcombank (VCB)");
        momoConfig.setBankAccountNumber("1040414143");
        momoConfig.setBankAccountName("TRUONG HOANG BAO");

        MomoGatewayHelper helper = new MomoGatewayHelper(restTemplate, momoConfig);
        walletService = new WalletService(walletRepository, txRepository, momoRepository, helper, momoConfig, orderClient, identityClient);

        when(restTemplate.postForEntity(anyString(), any(), eq(java.util.Map.class)))
                .thenThrow(new RestClientException("offline"));

        aliceWallet = Wallet.builder().id(1L).nguoiDungId(5L).taiKhoan("alice").soDu(BigDecimal.ZERO).trangThai("ACTIVE").build();
        bobWallet = Wallet.builder().id(2L).nguoiDungId(6L).taiKhoan("bob").soDu(BigDecimal.valueOf(100_000)).trangThai("ACTIVE").build();

        when(walletRepository.findByNguoiDungId(5L)).thenReturn(Optional.of(aliceWallet));
        when(walletRepository.findByNguoiDungId(6L)).thenReturn(Optional.of(bobWallet));
        when(walletRepository.save(any(Wallet.class))).thenAnswer(i -> i.getArgument(0));
        AtomicLong txSeq = new AtomicLong(1);
        when(txRepository.save(any(WalletTransaction.class))).thenAnswer(i -> {
            WalletTransaction t = i.getArgument(0);
            if (t.getId() == null) t.setId(txSeq.getAndIncrement());
            return t;
        });
        as("CUSTOMER", 5L, "alice");
    }

    @AfterEach
    void tearDown() {
        RequestContextHolder.resetRequestAttributes();
    }

    private static void as(String role, Long id, String account) {
        MockHttpServletRequest req = new MockHttpServletRequest();
        req.addHeader("X-User-Role", role);
        req.addHeader("X-User-Id", String.valueOf(id));
        req.addHeader("X-User-Account", account);
        RequestContextHolder.setRequestAttributes(new ServletRequestAttributes(req));
    }

    @Test
    @DisplayName("Nạp tiền ví ở trạng thái PENDING cho tới khi Admin duyệt xác nhận mới cộng số dư thật")
    void topUpCreditsOnlyAfterAdminConfirm() {
        TopUpRequest req = new TopUpRequest();
        req.setSoTien(BigDecimal.valueOf(2_000));
        req.setPhuongThuc("BANK_QR");

        WalletTransaction pending = walletService.createTopUp(req);
        assertThat(pending.getTrangThai()).isEqualTo("PENDING");
        assertThat(pending.getQrCodeUrl()).contains("amount=2000");
        assertThat(aliceWallet.getSoDu()).isEqualByComparingTo("0");

        when(txRepository.findById(pending.getId())).thenReturn(Optional.of(pending));
        assertThatThrownBy(() -> walletService.confirmTopUp(pending.getId(), "hacker"))
                .isInstanceOf(ForbiddenException.class);

        as("ADMIN", 1L, "admin");
        WalletTransaction confirmed = walletService.confirmTopUp(pending.getId(), "Đã nhận VCB");
        assertThat(confirmed.getTrangThai()).isEqualTo("COMPLETED");
        assertThat(aliceWallet.getSoDu()).isEqualByComparingTo("2000");
    }

    @Test
    @DisplayName("Chuyển tiền trực tiếp sang tài khoản khác trừ người gửi & cộng người nhận đồng thời")
    void transferMovesBalanceAtomically() {
        aliceWallet.setSoDu(BigDecimal.valueOf(1_000_000));
        IdentityClient.UserSummary bob = new IdentityClient.UserSummary();
        bob.setId(6L);
        bob.setTaiKhoan("bob");
        bob.setTrangThai(true);
        when(identityClient.findByAccount("bob")).thenReturn(bob);

        TransferRequest req = new TransferRequest();
        req.setTaiKhoanNhan("bob");
        req.setSoTien(BigDecimal.valueOf(350_000));
        req.setNoiDung("Trả tiền mua phím");

        WalletTransaction outTx = walletService.transfer(req);
        assertThat(outTx.getLoaiGiaoDich()).isEqualTo("CHUYEN_DI");
        assertThat(aliceWallet.getSoDu()).isEqualByComparingTo("650000");
        assertThat(bobWallet.getSoDu()).isEqualByComparingTo("450000");

        TransferRequest tooMuch = new TransferRequest();
        tooMuch.setTaiKhoanNhan("bob");
        tooMuch.setSoTien(BigDecimal.valueOf(999_999));
        assertThatThrownBy(() -> walletService.transfer(tooMuch)).hasMessageContaining("không đủ");
    }

    @Test
    @DisplayName("Thanh toán đơn hàng bằng ví lấy đúng số tiền từ order-service và đồng bộ ĐÃ THANH TOÁN")
    void payOrderWithWalletDeductsRealBalanceAndSyncsOrder() {
        aliceWallet.setSoDu(BigDecimal.valueOf(2_000_000));
        OrderClient.OrderSummary ord = new OrderClient.OrderSummary();
        ord.setMaDonHang("DH-99");
        ord.setNguoiDungId(5L);
        ord.setTongThanhToan(BigDecimal.valueOf(750_000));
        ord.setTrangThaiDonHang("PENDING");
        ord.setTrangThaiThanhToan("UNPAID");
        when(orderClient.findOrders(null, "CHECKOUT-123")).thenReturn(List.of(ord));

        WalletPayRequest payReq = new WalletPayRequest();
        payReq.setMaGiaoDichGoc("CHECKOUT-123");
        WalletTransaction tx = walletService.payOrderWithWallet(payReq);

        assertThat(tx.getLoaiGiaoDich()).isEqualTo("THANH_TOAN_DON");
        assertThat(tx.getSoTien()).isEqualByComparingTo("750000");
        assertThat(aliceWallet.getSoDu()).isEqualByComparingTo("1250000");
        verify(orderClient).syncPaymentStatus("CHECKOUT-123", "ĐÃ THANH TOÁN");
    }

    @Test
    @DisplayName("Chủ lệnh nạp kiểm tra được trạng thái realtime & Webhook ngân hàng tự động cộng tiền đúng số tiền")
    void topUpStatusPollingAndBankWebhookCredit() {
        TopUpRequest req = new TopUpRequest();
        req.setSoTien(BigDecimal.valueOf(10_000));
        req.setPhuongThuc("BANK_QR");
        WalletTransaction pending = walletService.createTopUp(req);
        when(txRepository.findByMaGiaoDich(pending.getMaGiaoDich())).thenReturn(Optional.of(pending));

        WalletTransaction polled = walletService.getTopUpStatus(pending.getMaGiaoDich());
        assertThat(polled.getTrangThai()).isEqualTo("PENDING");

        // Người khác không thể xem trạng thái lệnh nạp của Alice
        as("CUSTOMER", 6L, "bob");
        assertThatThrownBy(() -> walletService.getTopUpStatus(pending.getMaGiaoDich()))
                .isInstanceOf(ForbiddenException.class);

        // Bank webhook sai secret -> bị chặn
        org.springframework.test.util.ReflectionTestUtils.setField(
                org.springframework.test.util.ReflectionTestUtils.getField(walletService, "momoConfig"),
                "bankWebhookSecret",
                "secret-bank-hook"
        );
        BankWebhookRequest hook = new BankWebhookRequest();
        hook.setContent("NAPVI " + pending.getMaGiaoDich());
        hook.setTransferAmount(BigDecimal.valueOf(10_000));
        hook.setTransferType("in");

        assertThatThrownBy(() -> walletService.handleBankWebhook(hook, "Apikey wrong", null))
                .isInstanceOf(ForbiddenException.class);

        // Bank webhook đúng secret -> tự động cộng ví 10.000 đ
        java.util.Map<String, Object> res = walletService.handleBankWebhook(hook, "Apikey secret-bank-hook", null);
        assertThat(res.get("trangThai")).isEqualTo("COMPLETED");
        assertThat(aliceWallet.getSoDu()).isEqualByComparingTo("10000");

        as("CUSTOMER", 5L, "alice");
        assertThat(walletService.getTopUpStatus(pending.getMaGiaoDich()).getTrangThai()).isEqualTo("COMPLETED");

        // Casso V2 payload ({ error: 0, data: [...] }) + thanh toán đơn hàng CHECKOUT qua VietQR không dấu gạch ngang
        TopUpRequest req2 = new TopUpRequest();
        req2.setSoTien(BigDecimal.valueOf(2_000));
        req2.setPhuongThuc("BANK_QR");
        WalletTransaction pending2 = walletService.createTopUp(req2);
        assertThat(pending2.getMaGiaoDich()).startsWith("NAP").doesNotContain("-");
        assertThat(pending2.getQrCodeUrl()).startsWith("https://img.vietqr.io/image/");
        when(txRepository.findByMaGiaoDich(pending2.getMaGiaoDich())).thenReturn(Optional.of(pending2));

        com.ctut.wms.paymentservice.entity.GiaoDichMoMo orderTx = new com.ctut.wms.paymentservice.entity.GiaoDichMoMo();
        orderTx.setDonHangId("CHECKOUT-AB12CD34");
        orderTx.setSoTien(BigDecimal.valueOf(25_000));
        orderTx.setTrangThai("PENDING");
        when(momoRepository.findFirstByDonHangIdOrderByIdDesc("CHECKOUT-AB12CD34")).thenReturn(Optional.of(orderTx));

        CassoItem cassoTopUp = new CassoItem();
        cassoTopUp.setId(901L);
        cassoTopUp.setDescription("DOAN " + pending2.getMaGiaoDich());
        cassoTopUp.setAmount(BigDecimal.valueOf(2_000));

        CassoItem cassoOrder = new CassoItem();
        cassoOrder.setId(902L);
        cassoOrder.setDescription("DOAN CHECKOUTAB12CD34");
        cassoOrder.setAmount(BigDecimal.valueOf(25_000));

        BankWebhookRequest cassoPayload = new BankWebhookRequest();
        cassoPayload.setError(0);
        cassoPayload.setData(List.of(cassoTopUp, cassoOrder));

        java.util.Map<String, Object> cassoRes = walletService.handleBankWebhook(cassoPayload, null, "secret-bank-hook");
        assertThat(cassoRes.get("provider")).isEqualTo("CASSO");
        assertThat(aliceWallet.getSoDu()).isEqualByComparingTo("12000");
        assertThat(orderTx.getTrangThai()).isEqualTo("SUCCESS");
        verify(orderClient).syncPaymentStatus("CHECKOUT-AB12CD34", "ĐÃ THANH TOÁN");

        // Tra cứu tên người nhận trước khi chuyển tiền P2P
        IdentityClient.UserSummary bob = new IdentityClient.UserSummary();
        bob.setId(6L);
        bob.setTaiKhoan("bob");
        bob.setHoTen("Nguyễn Văn Bob");
        bob.setTrangThai(true);
        when(identityClient.findByAccount("bob")).thenReturn(bob);
        RecipientPreviewResponse preview = walletService.previewRecipient("bob");
        assertThat(preview.getHoTen()).isEqualTo("Nguyễn Văn Bob");
    }

    @Test
    @DisplayName("Webhook thông báo điện thoại VCB/MoMo (MacroDroid) tự tách số tiền nhận & bỏ qua giao dịch tiền ra")
    void notificationForwarderWebhookParsesVcbAndMomoMessages() {
        org.springframework.test.util.ReflectionTestUtils.setField(
                org.springframework.test.util.ReflectionTestUtils.getField(walletService, "momoConfig"),
                "bankWebhookSecret",
                "secret-bank-hook"
        );

        // 1. Tạo lệnh nạp 2.000đ qua VCB
        TopUpRequest vcbReq = new TopUpRequest();
        vcbReq.setSoTien(BigDecimal.valueOf(2_000));
        vcbReq.setPhuongThuc("BANK_QR");
        WalletTransaction pendingVcb = walletService.createTopUp(vcbReq);
        when(txRepository.findByMaGiaoDich(pendingVcb.getMaGiaoDich())).thenReturn(Optional.of(pendingVcb));

        // Thông báo tiền RA (-) có chứa mã nạp -> phải bị bỏ qua, không cộng tiền
        BankWebhookRequest outgoingVcb = new BankWebhookRequest();
        outgoingVcb.setNotificationText("Biến động số dư TK VCB 1040414143 -2,000 VND lúc 30-11-2026. SD: 98,000 VND. ND: DOAN "
                + pendingVcb.getMaGiaoDich());
        java.util.Map<String, Object> outRes = walletService.handleBankWebhook(outgoingVcb, "Apikey secret-bank-hook", null);
        assertThat(outRes.get("ignored")).isEqualTo(true);
        assertThat(aliceWallet.getSoDu()).isEqualByComparingTo("0");

        // Thông báo tiền VÀO (+) từ VCB Digibank -> tự trích 2.000đ và cộng ví
        BankWebhookRequest incomingVcb = new BankWebhookRequest();
        incomingVcb.setTitle("Biến động số dư");
        incomingVcb.setNotificationText("TK VCB 1040414143 +2,000 VND lúc 30-11-2026 17:55:10. SD: 100,000 VND. ND: MBVCB.1234.DOAN "
                + pendingVcb.getMaGiaoDich());
        java.util.Map<String, Object> inRes = walletService.handleBankWebhook(incomingVcb, "Apikey secret-bank-hook", null);
        assertThat(inRes.get("trangThai")).isEqualTo("COMPLETED");
        assertThat(aliceWallet.getSoDu()).isEqualByComparingTo("2000");

        // 2. Tạo lệnh nạp 5.000đ -> nhận thông báo MoMo ("Bạn vừa nhận được 5.000đ...")
        TopUpRequest momoReq = new TopUpRequest();
        momoReq.setSoTien(BigDecimal.valueOf(5_000));
        momoReq.setPhuongThuc("MOMO");
        WalletTransaction pendingMomo = walletService.createTopUp(momoReq);
        when(txRepository.findByMaGiaoDich(pendingMomo.getMaGiaoDich())).thenReturn(Optional.of(pendingMomo));

        BankWebhookRequest incomingMomo = new BankWebhookRequest();
        incomingMomo.setNotificationText("Bạn vừa nhận được 5.000đ từ NGUYEN VAN B. Lời nhắn: DOAN "
                + pendingMomo.getMaGiaoDich());
        java.util.Map<String, Object> momoRes = walletService.handleBankWebhook(incomingMomo, "Apikey secret-bank-hook", null);
        assertThat(momoRes.get("trangThai")).isEqualTo("COMPLETED");
        assertThat(aliceWallet.getSoDu()).isEqualByComparingTo("7000");
    }
}
