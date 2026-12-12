package com.ctut.wms.interactionservice.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "cau_hinh_cam_on_danh_gia")
@Data
@EqualsAndHashCode(callSuper = false)
@NoArgsConstructor
@AllArgsConstructor
public class ShopReviewAutoReplyConfig extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "cua_hang_id", nullable = false, unique = true)
    private Long cuaHangId;

    @Column(name = "kich_hoat", nullable = false)
    private Boolean kichHoat = true;

    @Column(name = "noi_dung_cam_on_tich_cuc", columnDefinition = "TEXT")
    private String noiDungCamOnTichCuc;

    @Column(name = "noi_dung_cam_on_gop_y", columnDefinition = "TEXT")
    private String noiDungCamOnGopY;
}
