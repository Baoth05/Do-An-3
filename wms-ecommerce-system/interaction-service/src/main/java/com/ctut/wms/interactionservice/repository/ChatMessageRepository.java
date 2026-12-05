package com.ctut.wms.interactionservice.repository;

import com.ctut.wms.interactionservice.entity.ChatMessage;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ChatMessageRepository extends JpaRepository<ChatMessage, Long> {
    List<ChatMessage> findByTaiKhoanKhachAndCuaHangIdOrderByNgayGuiAsc(String taiKhoanKhach, Long cuaHangId);
    List<ChatMessage> findByTaiKhoanKhachOrderByNgayGuiAsc(String taiKhoanKhach);
    List<ChatMessage> findByCuaHangIdOrderByNgayGuiAsc(Long cuaHangId);
}
