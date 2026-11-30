package com.ctut.wms.paymentservice.repository;

import com.ctut.wms.paymentservice.entity.Wallet;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface WalletRepository extends JpaRepository<Wallet, Long> {
    Optional<Wallet> findByNguoiDungId(Long nguoiDungId);
}
