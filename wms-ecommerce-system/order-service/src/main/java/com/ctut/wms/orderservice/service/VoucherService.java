package com.ctut.wms.orderservice.service;

import com.ctut.wms.orderservice.entity.Voucher;
import com.ctut.wms.orderservice.repository.VoucherRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Service
@RequiredArgsConstructor
@Slf4j
public class VoucherService {

    private record DailyTier(int percent, long maxDiscount, long minOrder, int quantity) {}

    private static final DateTimeFormatter CODE_DATE_FMT = DateTimeFormatter.ofPattern("ddMMyy");

    private static final Map<DayOfWeek, String> DAY_TAGS = Map.of(
            DayOfWeek.MONDAY, "T2",
            DayOfWeek.TUESDAY, "T3",
            DayOfWeek.WEDNESDAY, "T4",
            DayOfWeek.THURSDAY, "T5",
            DayOfWeek.FRIDAY, "T6",
            DayOfWeek.SATURDAY, "T7",
            DayOfWeek.SUNDAY, "CN"
    );

    // 5 mức voucher mỗi ngày, biến động theo Thứ 2 -> Chủ Nhật (giảm từ vài trăm đồng đến tối đa 20.000đ)
    private static final Map<DayOfWeek, List<DailyTier>> WEEKLY_SCHEDULE = Map.of(
            DayOfWeek.MONDAY, List.of(
                    new DailyTier(5, 500, 0, 200),
                    new DailyTier(8, 1_500, 1_000, 150),
                    new DailyTier(10, 3_000, 3_000, 100),
                    new DailyTier(12, 6_000, 10_000, 80),
                    new DailyTier(15, 10_000, 20_000, 50)
            ),
            DayOfWeek.TUESDAY, List.of(
                    new DailyTier(6, 600, 0, 200),
                    new DailyTier(9, 2_000, 1_000, 150),
                    new DailyTier(11, 4_000, 3_000, 100),
                    new DailyTier(14, 8_000, 10_000, 80),
                    new DailyTier(18, 12_000, 20_000, 50)
            ),
            DayOfWeek.WEDNESDAY, List.of(
                    new DailyTier(7, 700, 0, 200),
                    new DailyTier(10, 2_500, 1_000, 150),
                    new DailyTier(13, 5_000, 3_000, 100),
                    new DailyTier(16, 9_000, 10_000, 80),
                    new DailyTier(20, 14_000, 20_000, 50)
            ),
            DayOfWeek.THURSDAY, List.of(
                    new DailyTier(8, 800, 0, 200),
                    new DailyTier(11, 3_000, 1_000, 150),
                    new DailyTier(14, 6_000, 3_000, 100),
                    new DailyTier(17, 10_000, 10_000, 80),
                    new DailyTier(22, 15_000, 20_000, 50)
            ),
            DayOfWeek.FRIDAY, List.of(
                    new DailyTier(10, 900, 0, 200),
                    new DailyTier(12, 3_500, 1_000, 150),
                    new DailyTier(15, 7_000, 3_000, 100),
                    new DailyTier(20, 12_000, 10_000, 80),
                    new DailyTier(25, 17_000, 20_000, 50)
            ),
            DayOfWeek.SATURDAY, List.of(
                    new DailyTier(12, 1_000, 0, 200),
                    new DailyTier(15, 4_000, 1_000, 150),
                    new DailyTier(18, 8_000, 3_000, 100),
                    new DailyTier(22, 14_000, 10_000, 80),
                    new DailyTier(28, 18_000, 20_000, 50)
            ),
            DayOfWeek.SUNDAY, List.of(
                    new DailyTier(15, 1_500, 0, 200),
                    new DailyTier(18, 5_000, 1_000, 150),
                    new DailyTier(20, 10_000, 3_000, 100),
                    new DailyTier(25, 15_000, 10_000, 80),
                    new DailyTier(30, 20_000, 20_000, 50)
            )
    );

    private final VoucherRepository voucherRepository;

    /**
     * Lấy danh sách toàn bộ voucher đang còn hiệu lực của các cửa hàng.
     */
    public List<Voucher> findAllStoreVouchers() {
        LocalDateTime now = LocalDateTime.now();
        return voucherRepository.findByCuaHangIdIsNotNull().stream()
                .filter(v -> v.getSoLuongConLai() != null && v.getSoLuongConLai() > 0)
                .filter(v -> v.getNgayHetHan() == null || !v.getNgayHetHan().isBefore(now))
                .toList();
    }

    /**
     * Tự động chạy khi ứng dụng sẵn sàng và lúc 00:00:05 mỗi ngày để sinh 5 voucher toàn sàn.
     */
    @EventListener(ApplicationReadyEvent.class)
    @Scheduled(cron = "5 0 0 * * *")
    @Transactional
    public void generateDailyVouchersOnSchedule() {
        ensureDailyVouchers(LocalDate.now());
    }

    /**
     * Sinh đúng 5 mã giảm giá toàn sàn (cuaHangId = null) cho ngày chỉ định nếu chưa có.
     * Giá trị và hạn sử dụng biến động theo thứ 2 -> Chủ Nhật.
     */
    @Transactional
    public List<Voucher> ensureDailyVouchers(LocalDate date) {
        DayOfWeek dow = date.getDayOfWeek();
        String dayTag = DAY_TAGS.getOrDefault(dow, "T2");
        String datePart = date.format(CODE_DATE_FMT);
        List<DailyTier> tiers = WEEKLY_SCHEDULE.getOrDefault(dow, WEEKLY_SCHEDULE.get(DayOfWeek.MONDAY));

        LocalDateTime startOfDay = date.atStartOfDay();
        LocalDateTime endOfDay = date.atTime(23, 59, 59);

        List<Voucher> todayList = new ArrayList<>();
        for (int i = 0; i < tiers.size(); i++) {
            DailyTier tier = tiers.get(i);
            String code = String.format("CTUT-%s-%s-%02d", dayTag, datePart, i + 1);
            Voucher v = voucherRepository.findByMaVoucher(code).map(existing -> {
                BigDecimal targetMax = BigDecimal.valueOf(tier.maxDiscount());
                BigDecimal targetMin = BigDecimal.valueOf(tier.minOrder());
                if (existing.getGiamToiDa() == null
                        || existing.getGiamToiDa().compareTo(targetMax) != 0
                        || existing.getDonHangToiThieu() == null
                        || existing.getDonHangToiThieu().compareTo(targetMin) != 0
                        || !Integer.valueOf(tier.percent()).equals(existing.getPhanTramGiam())) {
                    existing.setPhanTramGiam(tier.percent());
                    existing.setGiamToiDa(targetMax);
                    existing.setDonHangToiThieu(targetMin);
                    return voucherRepository.save(existing);
                }
                return existing;
            }).orElseGet(() -> {
                Voucher created = new Voucher();
                created.setCuaHangId(null); // Áp dụng cho tất cả sản phẩm trên toàn sàn
                created.setMaVoucher(code);
                created.setPhanTramGiam(tier.percent());
                created.setGiamToiDa(BigDecimal.valueOf(tier.maxDiscount()));
                created.setDonHangToiThieu(BigDecimal.valueOf(tier.minOrder()));
                created.setSoLuongConLai(tier.quantity());
                created.setNgayBatDau(startOfDay);
                created.setNgayHetHan(endOfDay);
                Voucher saved = voucherRepository.save(created);
                log.info("Đã tự động phát hành voucher ngày {}: {} (-{}%, HSD {})",
                        dayTag, code, tier.percent(), endOfDay);
                return saved;
            });
            todayList.add(v);
        }
        return todayList;
    }

    /**
     * Trả về 5 voucher tự động của ngày hôm nay.
     */
    @Transactional
    public List<Voucher> getTodayDailyVouchers() {
        return ensureDailyVouchers(LocalDate.now());
    }

    /**
     * Trả về tất cả voucher toàn sàn còn hiệu lực (bao gồm 5 voucher tự động hôm nay).
     */
    @Transactional
    public List<Voucher> getActiveGlobalVouchers() {
        ensureDailyVouchers(LocalDate.now());
        LocalDateTime now = LocalDateTime.now();
        return voucherRepository.findByCuaHangIdIsNull().stream()
                .filter(v -> v.getSoLuongConLai() != null && v.getSoLuongConLai() > 0)
                .filter(v -> v.getNgayHetHan() == null || !v.getNgayHetHan().isBefore(now))
                .toList();
    }
}