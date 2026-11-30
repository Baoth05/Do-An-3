package com.ctut.wms.paymentservice.entity;

import jakarta.persistence.*;
import lombok.*;

import java.math.BigDecimal;

@Entity
@Table(name = "vi_dien_tu")
@Getter
@Setter
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class Wallet extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "nguoi_dung_id", unique = true, nullable = false)
    private Long nguoiDungId;

    @Column(name = "tai_khoan", length = 50)
    private String taiKhoan;

    @Column(name = "so_du", nullable = false, precision = 19, scale = 2)
    @Builder.Default
    private BigDecimal soDu = BigDecimal.ZERO;

    @Column(name = "trang_thai", length = 30, nullable = false)
    @Builder.Default
    private String trangThai = "ACTIVE";

    @Version
    private Integer version;
}
