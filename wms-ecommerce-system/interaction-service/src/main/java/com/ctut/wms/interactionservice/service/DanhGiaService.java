/**
 * ==============================================================================
 * Service: DanhGiaService
 * Phân hệ: Interaction Service (Đánh giá, nhận xét & hỏi đáp - Port 8083)
 * Mô tả: Cung cấp logic nghiệp vụ, giao dịch cơ sở dữ liệu và xử lý dữ liệu cho DanhGiaService.
 * ==============================================================================
 */
package com.ctut.wms.interactionservice.service;

import com.ctut.wms.interactionservice.client.OrderClient;
import com.ctut.wms.interactionservice.client.WmsStoreClient;
import com.ctut.wms.interactionservice.dto.DanhGiaRequest;
import com.ctut.wms.interactionservice.entity.DanhGia;
import com.ctut.wms.interactionservice.entity.ShopReviewAutoReplyConfig;
import com.ctut.wms.interactionservice.repository.DanhGiaRepository;
import com.ctut.wms.interactionservice.repository.ShopReviewAutoReplyConfigRepository;
import com.ctut.wms.interactionservice.security.CurrentUser;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
public class DanhGiaService {

    public static final String DEFAULT_POSITIVE_TEMPLATE =
            "Cảm ơn bạn đã tin tưởng mua sắm và dành đánh giá {soSao} sao cho {tenShop}! "
                    + "Sự hài lòng của bạn là động lực để shop không ngừng nâng cao chất lượng sản phẩm và dịch vụ. "
                    + "Hẹn gặp lại bạn ở những đơn hàng tiếp theo nhé!";

    public static final String DEFAULT_FEEDBACK_TEMPLATE =
            "Cảm ơn bạn đã gửi đánh giá {soSao} sao và đóng góp ý kiến quý giá cho {tenShop}. "
                    + "Shop rất tiếc nếu trải nghiệm lần này chưa trọn vẹn — bạn hãy nhắn tin trực tiếp với shop "
                    + "để được hỗ trợ kiểm tra, đổi trả hoặc bảo hành nhanh nhất nhé!";

    private final DanhGiaRepository danhGiaRepository;
    private final ShopReviewAutoReplyConfigRepository autoReplyConfigRepository;
    private final OrderClient orderClient;
    private final WmsStoreClient wmsStoreClient;

    @Transactional
    public DanhGia themDanhGia(DanhGiaRequest request) {
        CurrentUser.requireAuthenticated();
        Long me = CurrentUser.id();
        DanhGia danhGia = new DanhGia();
        // Người đánh giá luôn là người đang đăng nhập (không tin nguoiDungId client gửi lên)
        danhGia.setNguoiDungId(me != null ? me : request.getNguoiDungId());
        danhGia.setCuaHangId(request.getCuaHangId());
        danhGia.setMaHangHoa(request.getMaHangHoa());
        danhGia.setDonHangId(request.getDonHangId());

        if (request.getSoSao() == null || request.getSoSao() < 1 || request.getSoSao() > 5) {
            throw new IllegalArgumentException("Số sao phải nằm trong khoảng từ 1 đến 5");
        }
        danhGia.setSoSao(request.getSoSao());
        danhGia.setNoiDung(request.getNoiDung());
        // Xác minh qua order-service: chỉ gắn nhãn "Đã mua hàng" khi người dùng thực sự đã nhận sản phẩm này
        danhGia.setDaMuaHang(orderClient.hasPurchased(danhGia.getNguoiDungId(), request.getMaHangHoa()));
        danhGia.setTrangThai("ĐÃ DUYỆT");

        // Tự động gửi lời cảm ơn của gian hàng nếu tính năng đang bật (mặc định BẬT)
        applyAutoThankIfEnabled(danhGia);

        return danhGiaRepository.save(danhGia);
    }

    public List<DanhGia> layDanhGiaTheoSanPham(String maHangHoa) {
        return danhGiaRepository.findByMaHangHoa(maHangHoa);
    }

    public List<DanhGia> layDanhGiaTheoShop(Long cuaHangId) {
        return danhGiaRepository.findByCuaHangId(cuaHangId);
    }

    @Transactional
    public DanhGia phanHoiDanhGia(Long reviewId, String noiDungPhanHoi) {
        CurrentUser.requireAuthenticated();
        DanhGia danhGia = danhGiaRepository.findById(reviewId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy đánh giá #" + reviewId));
        if (danhGia.getCuaHangId() != null) {
            wmsStoreClient.requireStoreOwner(danhGia.getCuaHangId());
        } else if (!CurrentUser.isAdmin()) {
            throw new com.ctut.wms.interactionservice.security.ForbiddenException(
                    "Từ chối truy cập: Bạn không có quyền phản hồi đánh giá này!");
        }
        String trimmed = noiDungPhanHoi == null ? "" : noiDungPhanHoi.trim();
        if (trimmed.isEmpty()) {
            throw new IllegalArgumentException("Nội dung phản hồi không được để trống!");
        }
        danhGia.setPhanHoiShop(trimmed);
        danhGia.setNgayPhanHoi(LocalDateTime.now());
        danhGia.setPhanHoiTuDong(false);
        return danhGiaRepository.save(danhGia);
    }

    public ShopReviewAutoReplyConfig layCauHinhCamOnTuDong(Long cuaHangId) {
        return autoReplyConfigRepository.findByCuaHangId(cuaHangId)
                .orElseGet(() -> buildDefaultConfig(cuaHangId));
    }

    @Transactional
    public ShopReviewAutoReplyConfig luuCauHinhCamOnTuDong(
            Long cuaHangId,
            Boolean kichHoat,
            String noiDungCamOnTichCuc,
            String noiDungCamOnGopY
    ) {
        CurrentUser.requireAuthenticated();
        wmsStoreClient.requireStoreOwner(cuaHangId);

        ShopReviewAutoReplyConfig config = autoReplyConfigRepository.findByCuaHangId(cuaHangId)
                .orElseGet(() -> buildDefaultConfig(cuaHangId));

        if (kichHoat != null) {
            config.setKichHoat(kichHoat);
        }
        if (noiDungCamOnTichCuc != null && !noiDungCamOnTichCuc.trim().isEmpty()) {
            config.setNoiDungCamOnTichCuc(noiDungCamOnTichCuc.trim());
        } else if (config.getNoiDungCamOnTichCuc() == null || config.getNoiDungCamOnTichCuc().isBlank()) {
            config.setNoiDungCamOnTichCuc(DEFAULT_POSITIVE_TEMPLATE);
        }
        if (noiDungCamOnGopY != null && !noiDungCamOnGopY.trim().isEmpty()) {
            config.setNoiDungCamOnGopY(noiDungCamOnGopY.trim());
        } else if (config.getNoiDungCamOnGopY() == null || config.getNoiDungCamOnGopY().isBlank()) {
            config.setNoiDungCamOnGopY(DEFAULT_FEEDBACK_TEMPLATE);
        }
        return autoReplyConfigRepository.save(config);
    }

    @Transactional
    public int guiCamOnTuDongChoDanhGiaChuaPhanHoi(Long cuaHangId) {
        CurrentUser.requireAuthenticated();
        wmsStoreClient.requireStoreOwner(cuaHangId);

        ShopReviewAutoReplyConfig config = layCauHinhCamOnTuDong(cuaHangId);
        String storeName = resolveStoreName(cuaHangId);
        List<DanhGia> list = danhGiaRepository.findByCuaHangId(cuaHangId);
        int updated = 0;
        LocalDateTime now = LocalDateTime.now();
        for (DanhGia dg : list) {
            if (dg.getPhanHoiShop() == null || dg.getPhanHoiShop().isBlank()) {
                dg.setPhanHoiShop(renderThankMessage(config, dg.getSoSao(), storeName));
                dg.setNgayPhanHoi(now);
                dg.setPhanHoiTuDong(true);
                danhGiaRepository.save(dg);
                updated++;
            }
        }
        return updated;
    }

    private void applyAutoThankIfEnabled(DanhGia danhGia) {
        Long storeId = danhGia.getCuaHangId();
        ShopReviewAutoReplyConfig config = storeId != null
                ? layCauHinhCamOnTuDong(storeId)
                : buildDefaultConfig(null);
        if (!Boolean.TRUE.equals(config.getKichHoat())) {
            return;
        }
        String storeName = resolveStoreName(storeId);
        danhGia.setPhanHoiShop(renderThankMessage(config, danhGia.getSoSao(), storeName));
        danhGia.setNgayPhanHoi(LocalDateTime.now());
        danhGia.setPhanHoiTuDong(true);
    }

    private ShopReviewAutoReplyConfig buildDefaultConfig(Long cuaHangId) {
        ShopReviewAutoReplyConfig cfg = new ShopReviewAutoReplyConfig();
        cfg.setCuaHangId(cuaHangId);
        cfg.setKichHoat(true);
        cfg.setNoiDungCamOnTichCuc(DEFAULT_POSITIVE_TEMPLATE);
        cfg.setNoiDungCamOnGopY(DEFAULT_FEEDBACK_TEMPLATE);
        return cfg;
    }

    private String resolveStoreName(Long cuaHangId) {
        if (cuaHangId == null) return "Gian hàng CTUT Gear";
        WmsStoreClient.StoreSummary store = wmsStoreClient.getStore(cuaHangId);
        if (store != null && store.getTenKho() != null && !store.getTenKho().isBlank()) {
            return store.getTenKho().trim();
        }
        return "Gian hàng #" + cuaHangId;
    }

    private String renderThankMessage(ShopReviewAutoReplyConfig config, Integer soSao, String storeName) {
        int stars = soSao != null ? soSao : 5;
        String template = stars >= 4
                ? (config.getNoiDungCamOnTichCuc() != null && !config.getNoiDungCamOnTichCuc().isBlank()
                    ? config.getNoiDungCamOnTichCuc()
                    : DEFAULT_POSITIVE_TEMPLATE)
                : (config.getNoiDungCamOnGopY() != null && !config.getNoiDungCamOnGopY().isBlank()
                    ? config.getNoiDungCamOnGopY()
                    : DEFAULT_FEEDBACK_TEMPLATE);

        return template
                .replace("{soSao}", String.valueOf(stars))
                .replace("{tenShop}", storeName);
    }
}
