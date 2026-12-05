/**
 * ==============================================================================
 * Service: SupplierService
 * Phân hệ: WMS Core Service (Quản lý kho cốt lõi & Tồn kho 2 tầng - Port 8081)
 * Mô tả: Cung cấp logic nghiệp vụ, giao dịch cơ sở dữ liệu và xử lý dữ liệu cho SupplierService.
 * ==============================================================================
 */
package com.ctut.wms.wmscoreservice.service;

import com.ctut.wms.wmscoreservice.dto.SupplierRequest;
import com.ctut.wms.wmscoreservice.dto.product.ProductRequest;

import com.ctut.wms.wmscoreservice.entity.Product;
import com.ctut.wms.wmscoreservice.entity.Supplier;
import com.ctut.wms.wmscoreservice.repository.ProductRepository; // Thêm thư viện này
import com.ctut.wms.wmscoreservice.repository.SupplierRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Optional;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class SupplierService {

    private final SupplierRepository supplierRepository;

    // 🌟 BỔ SUNG: Gọi Repository của sản phẩm để tra cứu SKU
    private final ProductRepository productRepository;

    @Transactional // Đảm bảo nếu lỗi thì hoàn tác toàn bộ (cả Nhà cung cấp lẫn Sản phẩm)
    public Supplier createSupplier(SupplierRequest request) {
        Supplier supplier = new Supplier();
        supplier.setMaNhaCungCap(request.getMaNhaCungCap());
        supplier.setTenNhaCungCap(request.getTenNhaCungCap());
        supplier.setNguoiLienHe(request.getNguoiLienHe());
        supplier.setSoDienThoai(request.getSoDienThoai());
        supplier.setEmail(request.getEmail());
        supplier.setDiaChi(request.getDiaChi());
        supplier.setMaSoThue(request.getMaSoThue());
        supplier.setGhiChu(request.getGhiChu());
        supplier.setTrangThai(request.getTrangThai() != null ? request.getTrangThai() : "HOAT_DONG");

        // Gắn danh sách sản phẩm hợp đồng vào Nhà cung cấp này
        if (request.getDanhSachSanPham() != null) {
            for (ProductRequest prodReq : request.getDanhSachSanPham()) {

                // 🌟 BẢO VỆ DỮ LIỆU: Kiểm tra SKU đã tồn tại chưa trước khi tạo
                if (productRepository.findBySku(prodReq.getSku()).isPresent()) {
                    throw new RuntimeException("Lỗi: Mã SKU '" + prodReq.getSku() + "' đã tồn tại trong hệ thống!");
                }

                Product product = new Product();
                // Giữ lại logic gán đơn vị tính tuyệt vời của cậu
                product.setDonViTinh(prodReq.getDonViTinh() != null ? prodReq.getDonViTinh() : "CAI");
                product.setSku(prodReq.getSku());
                product.setTenSanPham(prodReq.getTenSanPham());
                product.setGiaBan(prodReq.getGiaBan());
                product.setGiaNhap(prodReq.getGiaNhap());

                // Gắn "chủ nhân" cho sản phẩm là Nhà cung cấp này
                product.setNhaCungCap(supplier);

                supplier.getDanhSachSanPham().add(product);
            }
        }

        // Nhờ cơ chế Cascade, khi lưu Supplier nó sẽ tự động lưu luôn các Product bên trong
        return supplierRepository.save(supplier);
    }

    public List<Supplier> getAllSuppliers() {
        return supplierRepository.findAll();
    }

    public Supplier getSupplierById(Long id) {
        return supplierRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Lỗi: Không tìm thấy Nhà cung cấp!"));
    }

    @Transactional
    public void deleteSupplier(Long id) {
        Supplier supplier = supplierRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Không tìm thấy Nhà cung cấp!"));

        List<Product> existingProducts = new ArrayList<>(supplier.getDanhSachSanPham());
        supplier.getDanhSachSanPham().clear();
        for (Product p : existingProducts) {
            if (p.getId() != null && productRepository.isProductReferenced(p.getId())) {
                p.setNhaCungCap(null);
            } else {
                productRepository.delete(p);
            }
        }
        supplierRepository.delete(supplier);
    }

    @Transactional
    public Supplier updateSupplier(Long id, SupplierRequest request) {
        // 1. Tìm nhà cung cấp cũ trong CSDL
        Supplier supplier = supplierRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Lỗi: Không tìm thấy Nhà cung cấp!"));

        // 2. Cập nhật thông tin cơ bản
        supplier.setChucVuNguoiLienHe(request.getChucVuNguoiLienHe());
        supplier.setMaNhaCungCap(request.getMaNhaCungCap());
        supplier.setTenNhaCungCap(request.getTenNhaCungCap());
        supplier.setNguoiLienHe(request.getNguoiLienHe());
        supplier.setSoDienThoai(request.getSoDienThoai());
        supplier.setEmail(request.getEmail());
        supplier.setDiaChi(request.getDiaChi());
        supplier.setMaSoThue(request.getMaSoThue());
        supplier.setGhiChu(request.getGhiChu());
        if (request.getTrangThai() != null && !request.getTrangThai().isBlank()) {
            supplier.setTrangThai(request.getTrangThai());
        }

        // 3. Xử lý danh sách sản phẩm hợp đồng
        if (request.getDanhSachSanPham() != null) {
            Set<Long> keptProductIds = new HashSet<>();

            for (ProductRequest prodReq : request.getDanhSachSanPham()) {
                String normalizedSku = prodReq.getSku() != null ? prodReq.getSku().trim() : null;

                // Khớp theo ID trước; nếu client không gửi ID thì fallback khớp theo SKU thuộc cùng NCC
                Product existingProd = null;
                if (prodReq.getId() != null) {
                    existingProd = supplier.getDanhSachSanPham().stream()
                            .filter(p -> p.getId() != null && p.getId().equals(prodReq.getId()))
                            .findFirst()
                            .orElse(null);
                }
                if (existingProd == null && normalizedSku != null && !normalizedSku.isEmpty()) {
                    existingProd = supplier.getDanhSachSanPham().stream()
                            .filter(p -> p.getSku() != null && p.getSku().trim().equalsIgnoreCase(normalizedSku))
                            .findFirst()
                            .orElse(null);
                }

                if (existingProd != null) {
                    if (normalizedSku != null) {
                        Optional<Product> existBySku = productRepository.findBySku(normalizedSku);
                        if (existBySku.isPresent() && !existBySku.get().getId().equals(existingProd.getId())) {
                            throw new RuntimeException("Lỗi: Mã SKU '" + normalizedSku + "' đã bị trùng với một sản phẩm khác!");
                        }
                        existingProd.setSku(normalizedSku);
                    }
                    existingProd.setTenSanPham(prodReq.getTenSanPham());
                    if (prodReq.getDonViTinh() != null && !prodReq.getDonViTinh().isBlank()) {
                        existingProd.setDonViTinh(prodReq.getDonViTinh().trim());
                    }
                    existingProd.setGiaBan(prodReq.getGiaBan());
                    existingProd.setGiaNhap(prodReq.getGiaNhap());
                    if (existingProd.getId() != null) {
                        keptProductIds.add(existingProd.getId());
                    }
                } else {
                    if (normalizedSku != null && productRepository.findBySku(normalizedSku).isPresent()) {
                        throw new RuntimeException("Lỗi: Mã SKU '" + normalizedSku + "' đã tồn tại trong hệ thống!");
                    }

                    Product newProduct = new Product();
                    newProduct.setDonViTinh(prodReq.getDonViTinh() != null && !prodReq.getDonViTinh().isBlank() ? prodReq.getDonViTinh().trim() : "CAI");
                    newProduct.setSku(normalizedSku);
                    newProduct.setTenSanPham(prodReq.getTenSanPham());
                    newProduct.setGiaBan(prodReq.getGiaBan());
                    newProduct.setGiaNhap(prodReq.getGiaNhap());
                    newProduct.setNhaCungCap(supplier);

                    supplier.getDanhSachSanPham().add(newProduct);
                }
            }

            // Gỡ các sản phẩm không còn nằm trong danh sách hợp đồng:
            // Nếu sản phẩm đã phát sinh hợp đồng/tồn kho/phiếu nhập-xuất thì chỉ ngắt liên kết NCC để bảo toàn khóa ngoại.
            List<Product> removedProducts = new ArrayList<>();
            for (Product p : supplier.getDanhSachSanPham()) {
                if (p.getId() != null && !keptProductIds.contains(p.getId())) {
                    removedProducts.add(p);
                }
            }
            for (Product removed : removedProducts) {
                supplier.getDanhSachSanPham().remove(removed);
                if (productRepository.isProductReferenced(removed.getId())) {
                    removed.setNhaCungCap(null);
                    productRepository.save(removed);
                } else {
                    productRepository.delete(removed);
                }
            }
        }

        // Lưu toàn bộ thay đổi xuống CSDL
        return supplierRepository.save(supplier);
    }
}