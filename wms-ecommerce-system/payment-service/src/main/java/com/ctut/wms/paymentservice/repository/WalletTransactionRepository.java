package com.ctut.wms.paymentservice.repository;

import com.ctut.wms.paymentservice.entity.WalletTransaction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface WalletTransactionRepository extends JpaRepository<WalletTransaction, Long> {
    List<WalletTransaction> findByNguoiDungIdOrderByIdDesc(Long nguoiDungId);

    List<WalletTransaction> findByLoaiGiaoDichOrderByIdDesc(String loaiGiaoDich);

    Optional<WalletTransaction> findByMomoOrderId(String momoOrderId);

    Optional<WalletTransaction> findByMaGiaoDich(String maGiaoDich);
}
