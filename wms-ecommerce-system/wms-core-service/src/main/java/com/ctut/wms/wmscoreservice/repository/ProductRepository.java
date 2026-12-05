/**
 * ==============================================================================
 * Repository: ProductRepository
 * Phân hệ: WMS Core Service (Quản lý kho cốt lõi & Tồn kho 2 tầng - Port 8081)
 * Mô tả: Giao diện truy vấn dữ liệu Spring Data JPA thao tác với cơ sở dữ liệu cho ProductRepository.
 * ==============================================================================
 */
package com.ctut.wms.wmscoreservice.repository;

import com.ctut.wms.wmscoreservice.entity.Product;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import java.util.Optional;

@Repository
public interface ProductRepository extends JpaRepository<Product, Long> {
    Optional<Product> findBySku(String sku);

    @Query("SELECT CASE WHEN (" +
            "EXISTS (SELECT 1 FROM Inventory i WHERE i.sanPham.id = :productId) OR " +
            "EXISTS (SELECT 1 FROM SupplyContractItem sci WHERE sci.sanPham.id = :productId) OR " +
            "EXISTS (SELECT 1 FROM ImportNoteDetail ind WHERE ind.sanPham.id = :productId) OR " +
            "EXISTS (SELECT 1 FROM ExportNoteDetail ex WHERE ex.sanPham.id = :productId) OR " +
            "EXISTS (SELECT 1 FROM TheKho tk WHERE tk.hangHoa.id = :productId)" +
            ") THEN true ELSE false END")
    boolean isProductReferenced(@Param("productId") Long productId);
}
