/**
 * ==============================================================================
 * DTO (Data Transfer Object): UpdateUserRequest
 * Phân hệ: Identity Service (Quản lý định danh & Phân quyền RBAC - Port 8084)
 * Mô tả: Đối tượng truyền tải dữ liệu cập nhật thông tin cá nhân & phân quyền.
 * ==============================================================================
 */
package com.ctut.wms.identityservice.dto;

import lombok.Data;

import java.time.LocalDate;

@Data
public class UpdateUserRequest {
    private String hoTen;
    private String email;
    private String soDienThoai;
    private String diaChi;
    private String gioiTinh;
    private LocalDate ngaySinh;
    private String anhDaiDien;
    private String vaiTro;
}
