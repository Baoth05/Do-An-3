package com.ctut.wms.interactionservice.repository;

import com.ctut.wms.interactionservice.entity.ShopReviewAutoReplyConfig;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface ShopReviewAutoReplyConfigRepository extends JpaRepository<ShopReviewAutoReplyConfig, Long> {
    Optional<ShopReviewAutoReplyConfig> findByCuaHangId(Long cuaHangId);
}
