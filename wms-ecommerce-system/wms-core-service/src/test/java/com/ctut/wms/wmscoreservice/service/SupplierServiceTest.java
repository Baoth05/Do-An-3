package com.ctut.wms.wmscoreservice.service;

import com.ctut.wms.wmscoreservice.dto.SupplierRequest;
import com.ctut.wms.wmscoreservice.dto.product.ProductRequest;
import com.ctut.wms.wmscoreservice.entity.Product;
import com.ctut.wms.wmscoreservice.entity.Supplier;
import com.ctut.wms.wmscoreservice.repository.ProductRepository;
import com.ctut.wms.wmscoreservice.repository.SupplierRepository;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class SupplierServiceTest {

    @Mock
    private SupplierRepository supplierRepository;

    @Mock
    private ProductRepository productRepository;

    @InjectMocks
    private SupplierService supplierService;

    @Test
    void updateSupplier_matchesBySkuWhenIdIsMissing_withoutDeletingReferencedProduct() {
        Supplier supplier = new Supplier();
        supplier.setId(1L);
        supplier.setMaNhaCungCap("NCC-01");
        supplier.setTenNhaCungCap("ASUS");

        Product existingProduct = Product.builder()
                .id(22L)
                .sku("ASUS-A16")
                .tenSanPham("Laptop Asus TUF A16")
                .donViTinh("CAI")
                .giaNhap(1500.0)
                .giaBan(2000.0)
                .nhaCungCap(supplier)
                .build();
        supplier.getDanhSachSanPham().add(existingProduct);

        when(supplierRepository.findById(1L)).thenReturn(Optional.of(supplier));
        when(productRepository.findBySku("ASUS-A16")).thenReturn(Optional.of(existingProduct));
        when(supplierRepository.save(any(Supplier.class))).thenAnswer(inv -> inv.getArgument(0));

        ProductRequest reqProd = new ProductRequest();
        reqProd.setId(null); // Giả lập payload cũ thiếu id
        reqProd.setSku("ASUS-A16");
        reqProd.setTenSanPham("Laptop Asus TUF A16 Pro");
        reqProd.setDonViTinh("CAI");
        reqProd.setGiaNhap(1600.0);
        reqProd.setGiaBan(2200.0);

        SupplierRequest request = new SupplierRequest();
        request.setMaNhaCungCap("NCC-01");
        request.setTenNhaCungCap("ASUS Vietnam");
        request.setDanhSachSanPham(List.of(reqProd));

        Supplier updated = supplierService.updateSupplier(1L, request);

        assertThat(updated.getDanhSachSanPham()).hasSize(1);
        assertThat(updated.getDanhSachSanPham().get(0).getId()).isEqualTo(22L);
        assertThat(updated.getDanhSachSanPham().get(0).getTenSanPham()).isEqualTo("Laptop Asus TUF A16 Pro");
        verify(productRepository, never()).delete(any());
    }

    @Test
    void updateSupplier_detachesReferencedProductAndDeletesUnreferencedProductOnRemoval() {
        Supplier supplier = new Supplier();
        supplier.setId(1L);

        Product referencedProd = Product.builder()
                .id(22L)
                .sku("SKU-22")
                .tenSanPham("SP 22")
                .nhaCungCap(supplier)
                .build();
        Product unreferencedProd = Product.builder()
                .id(23L)
                .sku("SKU-23")
                .tenSanPham("SP 23")
                .nhaCungCap(supplier)
                .build();
        supplier.getDanhSachSanPham().add(referencedProd);
        supplier.getDanhSachSanPham().add(unreferencedProd);

        when(supplierRepository.findById(1L)).thenReturn(Optional.of(supplier));
        when(productRepository.isProductReferenced(22L)).thenReturn(true);
        when(productRepository.isProductReferenced(23L)).thenReturn(false);
        when(supplierRepository.save(any(Supplier.class))).thenAnswer(inv -> inv.getArgument(0));

        SupplierRequest request = new SupplierRequest();
        request.setMaNhaCungCap("NCC-01");
        request.setTenNhaCungCap("ASUS");
        request.setDanhSachSanPham(List.of());

        Supplier updated = supplierService.updateSupplier(1L, request);

        assertThat(updated.getDanhSachSanPham()).isEmpty();
        assertThat(referencedProd.getNhaCungCap()).isNull();
        verify(productRepository).save(referencedProd);
        verify(productRepository, never()).delete(referencedProd);
        verify(productRepository).delete(unreferencedProd);
    }
}
