package com.ctut.wms.paymentservice.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;

@Entity
@Table(name = "giao_dich_vi")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class WalletTransaction extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "ma_giao_dich", unique = true, nullable = false, length = 60)
    private String maGiaoDich;

    @Column(name = "nguoi_dung_id", nullable = false)
    private Long nguoiDungId;

    @Column(name = "tai_khoan", length = 50)
    private String taiKhoan;

    /** NAP_TIEN | CHUYEN_DI | NHAN_TIEN | THANH_TOAN_DON | HOAN_TIEN */
    @Column(name = "loai_giao_dich", nullable = false, length = 30)
    private String loaiGiaoDich;

    /** MOMO | BANK_QR | WALLET_TRANSFER | WALLET_ORDER */
    @Column(name = "phuong_thuc", nullable = false, length = 30)
    private String phuongThuc;

    @Column(name = "so_tien", nullable = false, precision = 19, scale = 2)
    private BigDecimal soTien;

    @Column(name = "so_du_truoc", precision = 19, scale = 2)
    private BigDecimal soDuTruoc;

    @Column(name = "so_du_sau", precision = 19, scale = 2)
    private BigDecimal soDuSau;

    @Column(name = "doi_tac_id")
    private Long doiTacId;

    @Column(name = "doi_tac_tai_khoan", length = 50)
    private String doiTacTaiKhoan;

    @Column(name = "don_hang_id", length = 60)
    private String donHangId;

    @Column(name = "ma_giao_dich_goc", length = 60)
    private String maGiaoDichGoc;

    @Column(name = "noi_dung", columnDefinition = "TEXT")
    private String noiDung;

    /** PENDING | COMPLETED | REJECTED | FAILED */
    @Column(name = "trang_thai", nullable = false, length = 30)
    private String trangThai;

    @Column(name = "momo_order_id", length = 80)
    private String momoOrderId;

    @Column(name = "qr_code_url", columnDefinition = "TEXT")
    private String qrCodeUrl;

    @Column(name = "pay_url", columnDefinition = "TEXT")
    private String payUrl;

    @Column(name = "ghi_chu_admin", columnDefinition = "TEXT")
    private String ghiChuAdmin;
}
