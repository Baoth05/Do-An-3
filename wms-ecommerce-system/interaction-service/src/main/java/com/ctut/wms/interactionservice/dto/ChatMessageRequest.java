package com.ctut.wms.interactionservice.dto;

import lombok.Data;

@Data
public class ChatMessageRequest {
    private Long cuaHangId;
    private String tenCuaHang;
    private String taiKhoanKhach;
    private String tenKhachHang;
    private String tenNguoiGui;
    private String noiDung;
}
