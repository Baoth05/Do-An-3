package com.ctut.wms.orderservice.service;

import com.ctut.wms.orderservice.entity.Voucher;
import com.ctut.wms.orderservice.repository.VoucherRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.atomic.AtomicLong;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class VoucherServiceTest {

    @Mock
    private VoucherRepository voucherRepository;

    @InjectMocks
    private VoucherService voucherService;

    private final Map<String, Voucher> store = new HashMap<>();

    @BeforeEach
    void setUp() {
        store.clear();
        AtomicLong ids = new AtomicLong(1);
        when(voucherRepository.findByMaVoucher(anyString())).thenAnswer(inv -> {
            String code = inv.getArgument(0);
            return Optional.ofNullable(store.get(code));
        });
        when(voucherRepository.save(any(Voucher.class))).thenAnswer(inv -> {
            Voucher v = inv.getArgument(0);
            if (v.getId() == null) v.setId(ids.getAndIncrement());
            store.put(v.getMaVoucher(), v);
            return v;
        });
    }

    @Test
    @DisplayName("Sinh đủ 5 voucher toàn sàn mỗi ngày, có hạn sử dụng trong ngày và không trùng lặp")
    void generatesFiveDailyGlobalVouchersIdempotently() {
        LocalDate saturday = LocalDate.of(2026, 12, 5); // Thứ 7 (T7)

        List<Voucher> firstRun = voucherService.ensureDailyVouchers(saturday);
        List<Voucher> secondRun = voucherService.ensureDailyVouchers(saturday);

        assertThat(firstRun).hasSize(5);
        assertThat(secondRun).hasSize(5);
        assertThat(store).hasSize(5);

        assertThat(firstRun).allSatisfy(v -> {
            assertThat(v.getCuaHangId()).isNull();
            assertThat(v.getMaVoucher()).startsWith("CTUT-T7-051226-");
            assertThat(v.getNgayBatDau()).isEqualTo(saturday.atStartOfDay());
            assertThat(v.getNgayHetHan()).isEqualTo(saturday.atTime(23, 59, 59));
            assertThat(v.getSoLuongConLai()).isPositive();
            assertThat(v.getGiamToiDa()).isBetween(
                    java.math.BigDecimal.valueOf(500),
                    java.math.BigDecimal.valueOf(20_000));
        });
    }

    @Test
    @DisplayName("Mức ưu đãi voucher biến động theo từng ngày từ Thứ 2 đến Chủ Nhật")
    void vouchersVaryAcrossDaysOfWeek() {
        LocalDate monday = LocalDate.of(2026, 12, 7);   // Thứ 2
        LocalDate sunday = LocalDate.of(2026, 12, 13);  // Chủ Nhật

        List<Voucher> monVouchers = voucherService.ensureDailyVouchers(monday);
        List<Voucher> sunVouchers = voucherService.ensureDailyVouchers(sunday);

        assertThat(monVouchers).hasSize(5);
        assertThat(sunVouchers).hasSize(5);
        assertThat(monVouchers.get(0).getMaVoucher()).startsWith("CTUT-T2-");
        assertThat(sunVouchers.get(0).getMaVoucher()).startsWith("CTUT-CN-");

        // Chủ Nhật ưu đãi cao hơn Thứ 2
        assertThat(sunVouchers.get(4).getPhanTramGiam())
                .isGreaterThan(monVouchers.get(4).getPhanTramGiam());
    }
}
