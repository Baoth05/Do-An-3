/**
 * ==============================================================================
 * Controller: DanhGiaController
 * Phân hệ: Interaction Service (Tương tác khách hàng - Port 8083)
 * Mô tả: Xử lý đánh giá sản phẩm và xếp hạng sao (1 - 5 sao) từ khách hàng đã mua đơn hàng.
 * Chức năng: Tạo đánh giá mới, xem đánh giá theo mã sản phẩm hoặc theo gian hàng.
 * ==============================================================================
 */
package com.ctut.wms.interactionservice.controller;

import com.ctut.wms.interactionservice.dto.DanhGiaRequest;
import com.ctut.wms.interactionservice.security.ForbiddenException;
import com.ctut.wms.interactionservice.service.DanhGiaService;
import lombok.Data;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping({"/interactions/danh-gia", "/danh-gia"})
@RequiredArgsConstructor
public class DanhGiaController {

    private final DanhGiaService danhGiaService;

    @Data
    public static class ReplyRequest {
        private String phanHoiShop;
    }

    @Data
    public static class AutoReplyConfigRequest {
        private Boolean kichHoat;
        private String noiDungCamOnTichCuc;
        private String noiDungCamOnGopY;
    }

    // API gửi đánh giá mới (tự động đính kèm lời cảm ơn của shop nếu tính năng đang bật)
    @PostMapping
    public ResponseEntity<?> themDanhGia(@RequestBody DanhGiaRequest request) {
        try {
            return ResponseEntity.ok(danhGiaService.themDanhGia(request));
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    // API lấy toàn bộ đánh giá của 1 sản phẩm cụ thể
    @GetMapping("/{maHangHoa}")
    public ResponseEntity<?> layDanhGia(@PathVariable String maHangHoa) {
        return ResponseEntity.ok(danhGiaService.layDanhGiaTheoSanPham(maHangHoa));
    }

    // API lấy đánh giá của 1 Gian hàng cụ thể (tính uy tín shop & trang Đánh giá của Seller)
    @GetMapping("/shop/{cuaHangId}")
    public ResponseEntity<?> layDanhGiaTheoShop(@PathVariable Long cuaHangId) {
        return ResponseEntity.ok(danhGiaService.layDanhGiaTheoShop(cuaHangId));
    }

    // API Chủ shop phản hồi / chỉnh sửa lời cảm ơn cho 1 đánh giá
    @PutMapping("/{id}/reply")
    public ResponseEntity<?> phanHoiDanhGia(@PathVariable Long id, @RequestBody ReplyRequest request) {
        try {
            return ResponseEntity.ok(danhGiaService.phanHoiDanhGia(id, request != null ? request.getPhanHoiShop() : null));
        } catch (ForbiddenException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(e.getMessage());
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    // API lấy cấu hình tự động cảm ơn khi khách đánh giá của 1 Gian hàng
    @GetMapping("/shop/{cuaHangId}/auto-reply")
    public ResponseEntity<?> layCauHinhCamOnTuDong(@PathVariable Long cuaHangId) {
        return ResponseEntity.ok(danhGiaService.layCauHinhCamOnTuDong(cuaHangId));
    }

    // API Chủ shop cập nhật cấu hình tự động cảm ơn khi khách đánh giá
    @PutMapping("/shop/{cuaHangId}/auto-reply")
    public ResponseEntity<?> luuCauHinhCamOnTuDong(
            @PathVariable Long cuaHangId,
            @RequestBody AutoReplyConfigRequest request
    ) {
        try {
            return ResponseEntity.ok(danhGiaService.luuCauHinhCamOnTuDong(
                    cuaHangId,
                    request != null ? request.getKichHoat() : null,
                    request != null ? request.getNoiDungCamOnTichCuc() : null,
                    request != null ? request.getNoiDungCamOnGopY() : null
            ));
        } catch (ForbiddenException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(e.getMessage());
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }

    // API Chủ shop gửi lời cảm ơn tự động cho tất cả đánh giá cũ chưa có phản hồi
    @PostMapping("/shop/{cuaHangId}/auto-thank-pending")
    public ResponseEntity<?> guiCamOnTuDongHangLoat(@PathVariable Long cuaHangId) {
        try {
            int count = danhGiaService.guiCamOnTuDongChoDanhGiaChuaPhanHoi(cuaHangId);
            return ResponseEntity.ok(Map.of("updatedCount", count));
        } catch (ForbiddenException e) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(e.getMessage());
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(e.getMessage());
        }
    }
}
