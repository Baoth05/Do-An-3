package com.ctut.wms.interactionservice.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.EqualsAndHashCode;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "tin_nhan_chat", indexes = {
        @Index(name = "idx_chat_customer_store", columnList = "tai_khoan_khach,cua_hang_id"),
        @Index(name = "idx_chat_store", columnList = "cua_hang_id")
})
@Data
@EqualsAndHashCode(callSuper = true)
@NoArgsConstructor
@AllArgsConstructor
public class ChatMessage extends BaseEntity {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "cua_hang_id", nullable = false)
    private Long cuaHangId;

    @Column(name = "ten_cua_hang")
    private String tenCuaHang;

    @Column(name = "tai_khoan_khach", nullable = false, length = 120)
    private String taiKhoanKhach;

    @Column(name = "ten_khach_hang")
    private String tenKhachHang;

    @Column(name = "nguoi_gui_tai_khoan", nullable = false, length = 120)
    private String nguoiGuiTaiKhoan;

    @Column(name = "ten_nguoi_gui")
    private String tenNguoiGui;

    @Column(name = "vai_tro_nguoi_gui", nullable = false, length = 20)
    private String vaiTroNguoiGui; // CUSTOMER | SELLER

    @Column(name = "noi_dung", columnDefinition = "TEXT", nullable = false)
    private String noiDung;

    @Column(name = "ngay_gui", nullable = false)
    private LocalDateTime ngayGui = LocalDateTime.now();
}
