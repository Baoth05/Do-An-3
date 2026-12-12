/**
 * ==============================================================================
 * Repository: OrderRepository
 * Phân hệ: Order Service (Quản lý đơn hàng & Tách đơn đa shop - Port 8082)
 * Mô tả: Giao diện truy vấn dữ liệu Spring Data JPA thao tác với cơ sở dữ liệu cho OrderRepository.
 * ==============================================================================
 */
package com.ctut.wms.orderservice.repository;

import com.ctut.wms.orderservice.entity.Order;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Repository
public interface OrderRepository extends JpaRepository<Order, Long> {
    List<Order> findByNguoiDungIdOrderByCreatedAtDesc(Long nguoiDungId);
    Optional<Order> findByMaDonHang(String maDonHang);
    List<Order> findByCuaHangIdOrderByCreatedAtDesc(Long cuaHangId);
    List<Order> findByMaGiaoDichGoc(String maGiaoDichGoc);
    List<Order> findByTrangThaiDonHangAndCreatedAtBefore(String trangThaiDonHang, LocalDateTime createdBefore);
    boolean existsByVoucherId(Long voucherId);
}
