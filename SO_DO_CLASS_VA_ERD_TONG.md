# SƠ ĐỒ CLASS DIAGRAM TỔNG & ERD TỔNG TOÀN HỆ THỐNG

> **Hệ thống:** CTUT Gear — Quản trị Kho vận 2 tầng kết hợp Sàn TMĐT đa gian hàng (`DA-TMDT-04`)  
> **Kiến trúc:** 5 Microservices + 5 Database PostgreSQL độc lập (26 Entity + 1 bảng trung gian = 27 bảng)  
> **Định dạng:** Mermaid Diagrams (render trực tiếp trên GitHub, VS Code, hoặc xuất ảnh PNG/SVG tại `https://mermaid.live`)  
> **Cập nhật theo mã nguồn:** 12/12/2026

---

## MỤC LỤC
1. [Class Diagram Tổng Thể — Tầng Thực Thể (26 Entity / 5 Microservices)](#1-class-diagram-tổng-thể--tầng-thực-thể-26-entity--5-microservices)
2. [Class Diagram Tổng Thể — Tầng Gateway, Controller, Service & Client](#2-class-diagram-tổng-thể--tầng-gateway-controller-service--client)
3. [ERD Tổng Thể Toàn Hệ Thống (5 PostgreSQL DB — 27 Bảng)](#3-erd-tổng-thể-toàn-hệ-thống-5-postgresql-db--27-bảng)
4. [Bảng Chú Giải Liên Kết Liên Dịch Vụ (Logical Foreign Keys)](#4-bảng-chú-giải-liên-kết-liên-dịch-vụ-logical-foreign-keys)

---

## 1. CLASS DIAGRAM TỔNG THỂ — TẦNG THỰC THỂ (26 ENTITY / 5 MICROSERVICES)

```mermaid
classDiagram
    %% ================= 1. IDENTITY SERVICE =================
    class User {
        -Long id
        -String taiKhoan
        -String matKhau
        -String email
        -Boolean trangThai
        -String vaiTro
        -Boolean isApproved
        -String refreshToken
        -LocalDateTime tokenExpiryDate
        -LocalDateTime ngayTao
        -LocalDateTime ngayCapNhat
        -Set~Role~ roles
        -UserInfo userInfo
    }
    class UserInfo {
        -Long userId
        -User user
        -String hoTen
        -String soDienThoai
        -String diaChi
        -LocalDate ngaySinh
        -String gioiTinh
        -String anhDaiDien
        -LocalDateTime ngayCapNhat
    }
    class Role {
        -Long id
        -String maVaiTro
        -String tenVaiTro
    }

    %% ================= 2. ORDER SERVICE =================
    class OrderBaseEntity {
        <<abstract>>
        -LocalDateTime createdAt
        -LocalDateTime updatedAt
    }
    class Voucher {
        -Long id
        -Long cuaHangId
        -String maVoucher
        -Integer phanTramGiam
        -BigDecimal giamToiDa
        -BigDecimal donHangToiThieu
        -Integer soLuongConLai
        -LocalDateTime ngayBatDau
        -LocalDateTime ngayHetHan
        -Integer version
    }
    class Order {
        -Long id
        -String maGiaoDichGoc
        -Long cuaHangId
        -String maDonHang
        -Long nguoiDungId
        -String maVoucherToanSan
        -Voucher voucher
        -String donViVanChuyen
        -String maVanDon
        -String diaChiGiaoHang
        -String soDienThoai
        -BigDecimal tongTienHang
        -BigDecimal tienGiamGia
        -BigDecimal tongThanhToan
        -String phuongThucThanhToan
        -String trangThaiDonHang
        -String trangThaiThanhToan
        -String trangThaiGiaoHang
        -String vanChuyenNguoiXacNhan
        -LocalDateTime vanChuyenNhanNgay
        -LocalDateTime vanChuyenGiaoNgay
        -LocalDateTime vanChuyenGiaoThanhCongNgay
        -List~OrderDetail~ chiTietDonHangs
    }
    class OrderDetail {
        -Long id
        -Order donHang
        -String maHangHoa
        -String tenHangHoaSnapshot
        -BigDecimal giaMuaSnapshot
        -Integer soLuong
    }

    %% ================= 3. WMS CORE SERVICE =================
    class WmsBaseEntity {
        <<abstract>>
        -LocalDateTime createdAt
        -LocalDateTime updatedAt
    }
    class Category {
        -Long id
        -String tenDanhMuc
        -String moTa
    }
    class Supplier {
        -Long id
        -String maNhaCungCap
        -String tenNhaCungCap
        -String soDienThoai
        -String email
        -String diaChi
        -String maSoThue
        -String trangThai
    }
    class ShippingProvider {
        -Long id
        -String maDonVi
        -String tenDonVi
        -String thongTinLienHe
        -String email
        -String website
        -String trangThai
    }
    class Product {
        -Long id
        -String sku
        -String tenSanPham
        -String donViTinh
        -Double giaBan
        -Double giaNhap
        -String moTa
        -String hinhAnh
        -Double khoiLuong
        -String trangThai
    }
    class Warehouse {
        -Long id
        -String maKho
        -String tenKho
        -String diaChi
        -String loaiHinh
        -Long quanLyId
        -String anhDaiDienShop
        -String anhBiaShop
        -String gioMoCua
        -String websiteHoacMangXaHoi
        -String chinhSachBaoHanh
        -String chinhSachGiaoHang
        -String hinhAnhCuaHang
        -String trangThai
        -Warehouse khoCha
    }
    class Inventory {
        -Long id
        -Integer soLuongThucTe
        -Integer soLuongKhaDung
        -Integer soLuongToiThieu
        -Integer soLuongToiDa
        -BigDecimal giaBanHienTai
        -Integer soLuongDaBan
        -Boolean dangBan
        -String hinhAnhRieng
        -String danhSachHinhAnh
        -String moTaSanPham
        -String thongSoKyThuat
        -Integer version
    }
    class ImportNote {
        -Long id
        -String maPhieuNhap
        -String loaiNhap
        -LocalDateTime ngayNhap
        -Long nhanVienId
        -String trangThai
        -BigDecimal tongTienNhap
    }
    class ImportNoteDetail {
        -Long id
        -Integer soLuong
        -BigDecimal giaNhap
    }
    class ExportNote {
        -Long id
        -String maPhieuXuat
        -String loaiXuat
        -String donHangId
        -Long nhanVienId
        -LocalDateTime ngayXuat
        -String trangThai
        -Boolean daGiuCho
    }
    class ExportNoteDetail {
        -Long id
        -Integer soLuong
        -Double donGia
    }
    class TheKho {
        -Long id
        -Long phieuNhapId
        -Long phieuXuatId
        -String maChungTu
        -String loaiGiaoDich
        -Integer soLuongTruocBienDong
        -Integer soLuongBienDong
        -Integer soLuongSauBienDong
        -LocalDateTime ngayTao
    }
    class SupplyContract {
        -Long id
        -String maHopDong
        -String trangThai
        -BigDecimal tongTien
        -Integer soLuongMatHang
        -Integer tongSoLuongHang
        -String kyMaChuKySo
        -Long xuatPhieuId
        -String vanChuyenTrangThai
        -String vanChuyenNguoiXacNhan
        -LocalDateTime vanChuyenNhanNgay
        -LocalDateTime vanChuyenGiaoNgay
        -LocalDateTime vanChuyenHoanThanhNgay
        -String vanChuyenGhiChu
        -LocalDateTime ngayTao
    }
    class SupplyContractItem {
        -Long id
        -Integer soLuong
        -BigDecimal donGiaSi
        -BigDecimal thanhTien
    }

    %% ================= 4. PAYMENT SERVICE =================
    class PaymentBaseEntity {
        <<abstract>>
        -LocalDateTime ngayTao
        -LocalDateTime ngayCapNhat
    }
    class Wallet {
        -Long id
        -Long nguoiDungId
        -String taiKhoan
        -BigDecimal soDu
        -String trangThai
        -Integer version
    }
    class WalletTransaction {
        -Long id
        -String maGiaoDich
        -Long nguoiDungId
        -String taiKhoan
        -String loaiGiaoDich
        -String phuongThuc
        -BigDecimal soTien
        -BigDecimal soDuTruoc
        -BigDecimal soDuSau
        -Long doiTacId
        -String doiTacTaiKhoan
        -String donHangId
        -String maGiaoDichGoc
        -String noiDung
        -String trangThai
        -String momoOrderId
        -String qrCodeUrl
        -String payUrl
        -String ghiChuAdmin
    }
    class GiaoDichMoMo {
        -Long id
        -String donHangId
        -String maGiaoDichGoc
        -String momoOrderId
        -String momoRequestId
        -Long momoTransId
        -BigDecimal soTien
        -String phuongThuc
        -String payUrl
        -String qrCodeUrl
        -String deeplink
        -String trangThai
    }
    class GiaoDichCrypto {
        -Long id
        -Long donHangId
        -String maGiaoDichGoc
        -String txHash
        -String walletAddress
        -BigDecimal soTien
        -String tokenSymbol
        -Integer chainId
        -String trangThaiGiaoDich
        -LocalDateTime ngayTao
        -LocalDateTime ngayCapNhat
    }

    %% ================= 5. INTERACTION SERVICE =================
    class InterBaseEntity {
        <<abstract>>
        -LocalDateTime ngayTao
        -LocalDateTime ngayCapNhat
    }
    class BinhLuan {
        -Long id
        -Long nguoiDungId
        -Long cuaHangId
        -String maHangHoa
        -String noiDung
        -String trangThai
        -BinhLuan parentComment
        -List~BinhLuan~ replies
    }
    class DanhGia {
        -Long id
        -Long nguoiDungId
        -Long cuaHangId
        -String maHangHoa
        -String donHangId
        -Integer soSao
        -String noiDung
        -Boolean daMuaHang
        -String trangThai
    }
    class ChatMessage {
        -Long id
        -Long cuaHangId
        -String tenCuaHang
        -String taiKhoanKhach
        -String tenKhachHang
        -String nguoiGuiTaiKhoan
        -String tenNguoiGui
        -String vaiTroNguoiGui
        -String noiDung
        -LocalDateTime ngayGui
    }

    %% ================= RELATIONSHIPS =================
    User "1" -- "1" UserInfo : has profile
    User "*" -- "*" Role : nguoi_dung_vai_tro

    OrderBaseEntity <|-- Voucher
    OrderBaseEntity <|-- Order
    OrderBaseEntity <|-- OrderDetail
    Voucher "0..1" <-- "*" Order : applies
    Order "1" *-- "1..*" OrderDetail : contains

    WmsBaseEntity <|-- ExportNote
    WmsBaseEntity <|-- ExportNoteDetail
    Category "0..1" <-- "*" Product : belongs to
    Supplier "0..1" <-- "*" Product : supplies
    Warehouse "0..1" <-- "*" Warehouse : khoCha
    Product "1" <-- "*" Inventory : tracked by
    Warehouse "1" <-- "*" Inventory : holds
    ImportNote "1" *-- "1..*" ImportNoteDetail : items
    Product "1" <-- "*" ImportNoteDetail
    ExportNote "1" *-- "1..*" ExportNoteDetail : items
    Product "1" <-- "*" ExportNoteDetail
    Warehouse "1" <-- "*" TheKho
    Product "1" <-- "*" TheKho
    SupplyContract "1" *-- "1..*" SupplyContractItem : danhSachHang
    Warehouse "1" <-- "*" SupplyContract : store / khoTong
    Product "1" <-- "*" SupplyContractItem

    PaymentBaseEntity <|-- Wallet
    PaymentBaseEntity <|-- WalletTransaction
    PaymentBaseEntity <|-- GiaoDichMoMo
    Wallet "1" ..> "*" WalletTransaction : ledger (nguoiDungId)

    InterBaseEntity <|-- BinhLuan
    InterBaseEntity <|-- DanhGia
    InterBaseEntity <|-- ChatMessage
    BinhLuan "0..1" o-- "*" BinhLuan : replies

    %% Cross-service Logical Links
    User "1" ..> "*" Warehouse : quanLyId (LFK)
    User "1" ..> "0..1" Wallet : nguoiDungId (LFK)
    User "1" ..> "*" Order : nguoiDungId (LFK)
    User "1" ..> "*" DanhGia : nguoiDungId (LFK)
    User "1" ..> "*" BinhLuan : nguoiDungId (LFK)
    Order "1" ..> "*" ExportNote : donHangId (LFK)
    Order "1" ..> "*" GiaoDichMoMo : donHangId (LFK)
    Order "1" ..> "*" GiaoDichCrypto : donHangId (LFK)
```

---

## 2. CLASS DIAGRAM TỔNG THỂ — TẦNG GATEWAY, CONTROLLER, SERVICE & CLIENT

```mermaid
classDiagram
    class AuthenticationFilter {
        +filter(ServerWebExchange, GatewayFilterChain) Mono~Void~
        -isPublicEndpoint(String, HttpMethod) boolean
        -isAuthorized(String, HttpMethod, String) boolean
        -forward(ServerWebExchange, String, String, String) ServerWebExchange
    }
    class AuthController {
        +register(RegisterRequest) ResponseEntity
        +login(LoginRequest) ResponseEntity
        +upgradeToSeller() ResponseEntity
        +getUserProfile(String) ResponseEntity
        +updateUser(Long, UpdateUserRequest) ResponseEntity
        +changePassword(String, ChangePasswordRequest) ResponseEntity
    }
    class AuthService {
        +registerUser(RegisterRequest) String
        +login(LoginRequest) AuthResponse
        +upgradeToSeller() AuthResponse
        +getUserProfile(String) UserProfileResponse
        +updateUser(Long, UpdateUserRequest) String
        +changePassword(String, ChangePasswordRequest) String
        +getAllUsers() List~UserProfileResponse~
        +toggleUserStatus(Long) String
        +approveUser(Long) String
    }
    class OrderController {
        +checkoutMultiShop(MultiShopCheckoutRequest) ResponseEntity
        +placeOrder(OrderRequest) ResponseEntity
        +getOrdersByUser(Long) ResponseEntity
        +updateOrderStatus(Long, String) ResponseEntity
        +updateShippingStatus(Long, String, String) ResponseEntity
        +getOrdersForCarrier() ResponseEntity
        +carrierUpdateStatus(Long, String, String) ResponseEntity
        +cancelOrder(Long) ResponseEntity
    }
    class OrderService {
        +checkoutMultiShop(MultiShopCheckoutRequest) MultiShopCheckoutResponse
        +placeOrder(OrderRequest) Order
        +updateOrderStatus(Long, String) Order
        +updateShippingStatus(Long, String, String) Order
        +getOrdersForCarrier() List~Order~
        +carrierUpdateStatus(Long, String, String) Order
        +updatePaymentStatusForCheckoutSession(String, String) void
        +cancelOrder(Long) Order
        +rollbackUnpaidOrder(Long, String) boolean
        +hasPurchased(Long, String) boolean
    }
    class PaymentTimeoutJob {
        +cancelExpiredOnlineOrders() void
    }
    class PaymentController {
        +createPayment(PaymentRequest) ResponseEntity
        +handleMomoIpn(MomoIpnRequest) ResponseEntity
        +handleBankWebhook(String, Map, String, String, String) ResponseEntity
        +getPaymentStatus(String) ResponseEntity
        +confirmManualPayment(String, Long, String) ResponseEntity
        +submitCryptoPayment(CryptoPaymentRequest) ResponseEntity
    }
    class WalletController {
        +getMyWallet() ResponseEntity
        +createTopUp(TopUpRequest) ResponseEntity
        +getTopUpStatus(String) ResponseEntity
        +previewRecipient(String) ResponseEntity
        +transfer(TransferRequest) ResponseEntity
        +payOrder(WalletPayRequest) ResponseEntity
        +getAllTopUpsForAdmin() ResponseEntity
        +confirmTopUp(Long, AdminDecisionRequest) ResponseEntity
        +rejectTopUp(Long, AdminDecisionRequest) ResponseEntity
    }
    class WalletService {
        +getMyWallet() WalletSummaryResponse
        +createTopUp(TopUpRequest) WalletTransaction
        +getTopUpStatus(String) WalletTransaction
        +previewRecipient(String) RecipientPreviewResponse
        +handleBankWebhook(BankWebhookRequest, String, String) Map
        +handleMomoTopUpIpn(String, boolean) void
        +confirmTopUp(Long, String) WalletTransaction
        +rejectTopUp(Long, String) WalletTransaction
        +transfer(TransferRequest) WalletTransaction
        +payOrderWithWallet(WalletPayRequest) WalletTransaction
    }
    class PaymentService {
        +createPayment(PaymentRequest) PaymentResponse
        +processIpn(MomoIpnRequest) String
        +confirmManualPayment(String, Long, String) PaymentResponse
        +getPaymentStatus(String) GiaoDichMoMo
    }
    class CryptoPaymentService {
        +submitCryptoPayment(CryptoPaymentRequest) GiaoDichCrypto
        +confirmTransaction(Long) GiaoDichCrypto
        +rejectTransaction(Long) GiaoDichCrypto
        +getAllTransactions() List~GiaoDichCrypto~
    }
    class MomoGatewayHelper {
        +createLinks(String, String, BigDecimal, String) GatewayLinks
        +buildVietQrUrl(BigDecimal, String) String
    }
    class SupplyContractService {
        +create(CreateRequest) ContractResponse
        +approveRequest(Long, String) ContractResponse
        +sign(Long, SignRequest) ContractResponse
        +approveTransfer(Long, String) ContractResponse
        +warehouseManagerApprove(Long, String) ContractResponse
        +dispatch(Long, String) ContractResponse
        +listForCarrier() List~ContractResponse~
        +updateCarrierStatus(Long, CarrierUpdateRequest) ContractResponse
        +complete(Long) ContractResponse
        +reject(Long, String) ContractResponse
    }
    class InventoryService {
        +addStock(InventoryRequest) InventoryResponse
        +getMarketplaceProducts() List~InventoryResponse~
        +getItem(Long, Long) InventoryResponse
        +publishToMarketplace(...) InventoryResponse
    }
    class ExportNoteService {
        +approveExportNote(Long) ExportNoteResponse
        +confirmActualExport(Long) ExportNoteResponse
        +cancelByOrder(String) int
        +getOrderExportSyncStatus(String) Map
    }
    class FinanceService {
        +getFinancialSummary(Integer, Integer) Map
        +getTransactions(int) List~Map~
        +getChartData() List~Map~
        +getStrategicReport() Map
    }
    class VoucherController {
        +getAllVouchers() ResponseEntity
        +getDailyVouchers() ResponseEntity
        +getGlobalVouchers() ResponseEntity
        +getStoreVouchers(Long) ResponseEntity
        +getAllStoreVouchers() ResponseEntity
        +checkVoucher(String) ResponseEntity
        +createVoucher(Voucher) ResponseEntity
        +deactivateVoucher(String) ResponseEntity
    }
    class VoucherService {
        +ensureDailyVouchers(LocalDate) List~Voucher~
        +getTodayDailyVouchers() List~Voucher~
        +getActiveGlobalVouchers() List~Voucher~
        +findAllStoreVouchers() List~Voucher~
    }
    class ChatMessageService {
        +getCustomerMessages(Long) List~ChatMessage~
        +sendCustomerMessage(ChatMessageRequest) ChatMessage
        +getStoreMessages(Long) List~ChatMessage~
        +replyStoreMessage(Long, ChatMessageRequest) ChatMessage
    }
    class DanhGiaService {
        +createReview(ReviewRequest) DanhGia
        +getByProduct(String) List~DanhGia~
        +getByStore(Long) List~DanhGia~
    }

    AuthenticationFilter ..> AuthController : routes /auth/**
    AuthenticationFilter ..> OrderController : routes /orders/**
    AuthenticationFilter ..> VoucherController : routes /vouchers/**
    AuthenticationFilter ..> PaymentController : routes /payments/**
    AuthenticationFilter ..> WalletController : routes /payments/wallet/**
    AuthController --> AuthService
    OrderController --> OrderService
    VoucherController --> VoucherService
    PaymentTimeoutJob --> OrderService : cancel expired orders
    PaymentController --> PaymentService
    PaymentController --> CryptoPaymentService
    PaymentController --> WalletService : routes bank-webhook
    WalletController --> WalletService
    PaymentService --> MomoGatewayHelper
    PaymentService --> WalletService : routes MOMO_WALLET_TOPUP
    WalletService --> MomoGatewayHelper : buildVietQrUrl
    WalletService --> AuthService : IdentityClient GET profile
    WalletService --> OrderService : OrderClient sync payment
    OrderService --> InventoryService : WmsClient check price & stock
    OrderService --> ExportNoteService : WmsClient reserve & cancel
    SupplyContractService --> ExportNoteService : step 6 dispatch
    SupplyContractService --> InventoryService : step 7 receive stock
    DanhGiaService --> OrderService : OrderClient hasPurchased
```

---

## 3. ERD TỔNG THỂ TOÀN HỆ THỐNG (5 POSTGRESQL DB — 27 BẢNG)

```mermaid
erDiagram
    %% ================= 1. identity_db =================
    nguoi_dung {
        bigint id PK
        varchar tai_khoan UK
        varchar mat_khau
        varchar email UK
        boolean trang_thai
        varchar vai_tro
        boolean is_approved
        varchar refresh_token
        timestamp token_expiry_date
        timestamp ngay_tao
        timestamp ngay_cap_nhat
    }
    thong_tin_nguoi_dung {
        bigint nguoi_dung_id PK
        varchar ho_ten
        varchar so_dien_thoai
        varchar dia_chi
        date ngay_sinh
        varchar gioi_tinh
        varchar anh_dai_dien
        timestamp ngay_cap_nhat
    }
    vai_tro {
        bigint id PK
        varchar ma_vai_tro UK
        varchar ten_vai_tro
    }
    nguoi_dung_vai_tro {
        bigint user_id PK
        bigint role_id PK
    }

    %% ================= 2. wms_core_db =================
    danh_muc {
        bigint id PK
        varchar ten_danh_muc UK
        text mo_ta
    }
    nha_cung_cap {
        bigint id PK
        varchar ma_nha_cung_cap UK
        varchar ten_nha_cung_cap
        varchar so_dien_thoai
        varchar email
        varchar dia_chi
        varchar ma_so_thue
        varchar trang_thai
    }
    don_vi_van_chuyen {
        bigint id PK
        varchar ma_don_vi UK
        varchar ten_don_vi
        varchar thong_tin_lien_he
        varchar email
        varchar website
        varchar trang_thai
    }
    san_pham {
        bigint id PK
        varchar sku UK
        varchar ten_san_pham
        varchar don_vi_tinh
        double gia_ban
        double gia_nhap
        text mo_ta
        text hinh_anh
        double khoi_luong
        varchar trang_thai
        bigint danh_muc_id FK
        bigint nha_cung_cap_id FK
    }
    kho_va_cua_hang {
        bigint id PK
        varchar ma_kho_cua_hang UK
        varchar ten_kho_cua_hang
        text dia_chi
        varchar so_dien_thoai
        varchar email
        int suc_chua_toi_da
        varchar loai_hinh
        text mo_ta_gian_hang
        bigint quan_ly_id "LFK -> nguoi_dung.id"
        bigint kho_cha_id FK
        text anh_dai_dien_shop
        text anh_bia_shop
        varchar gio_mo_cua
        text lien_ket_mang_xa_hoi
        text chinh_sach_bao_hanh
        text chinh_sach_giao_hang
        text hinh_anh_cua_hang
        varchar trang_thai
        timestamp ngay_tao
    }
    ton_kho {
        bigint id PK
        bigint san_pham_id FK
        bigint kho_cua_hang_id FK
        int so_luong_thuc_te
        int so_luong_kha_dung
        int so_luong_canh_bao
        int so_luong_toi_da
        decimal gia_ban_hien_tai
        int so_luong_da_ban
        boolean dang_ban
        text hinh_anh_rieng
        text danh_sach_hinh_anh
        text mo_ta_san_pham
        text thong_so_ky_thuat
        int version
    }
    phieu_nhap_kho {
        bigint id PK
        varchar ma_phieu_nhap UK
        varchar loai_nhap
        timestamp ngay_nhap
        bigint kho_hang_id FK
        bigint nha_cung_cap_id FK
        bigint nhan_vien_id "LFK -> nguoi_dung.id"
        varchar trang_thai
        decimal tong_tien_nhap
        text ghi_chu
    }
    chi_tiet_phieu_nhap {
        bigint id PK
        bigint phieu_nhap_id FK
        bigint san_pham_id FK
        int so_luong
        decimal gia_nhap
    }
    phieu_xuat_kho {
        bigint id PK
        varchar ma_phieu_xuat UK
        varchar loai_xuat
        varchar don_hang_id "LFK -> don_hang.ma_don_hang"
        bigint kho_hang_id FK
        bigint nhan_vien_id "LFK -> nguoi_dung.id"
        timestamp ngay_xuat
        varchar trang_thai
        boolean da_giu_cho
        text ghi_chu
        timestamp created_at
        timestamp updated_at
    }
    chi_tiet_phieu_xuat {
        bigint id PK
        bigint phieu_xuat_id FK
        bigint san_pham_id FK
        int so_luong
        double don_gia
        timestamp created_at
        timestamp updated_at
    }
    the_kho {
        bigint id PK
        bigint kho_hang_id FK
        bigint san_pham_id FK
        bigint phieu_nhap_id
        bigint phieu_xuat_id
        varchar ma_chung_tu
        varchar loai_giao_dich
        int so_luong_truoc_bien_dong
        int so_luong_bien_dong
        int so_luong_sau_bien_dong
        timestamp ngay_tao
    }
    hop_dong_cung_ung {
        bigint id PK
        varchar ma_hop_dong UK
        bigint cua_hang_id FK
        bigint kho_tong_id FK
        bigint nguoi_yeu_cau_id "LFK -> nguoi_dung.id"
        varchar nguoi_yeu_cau
        varchar trang_thai
        decimal tong_tien
        int so_luong_mat_hang
        int tong_so_luong_hang
        varchar duyet1_nguoi
        varchar ky_nguoi
        varchar ky_ma_chu_ky_so
        timestamp ky_ngay
        varchar duyet2_nguoi
        varchar thu_kho_duyet_nguoi
        bigint xuat_phieu_id
        varchar xuat_ma_phieu
        varchar xuat_don_vi_van_chuyen
        varchar van_chuyen_trang_thai
        varchar van_chuyen_nguoi_xac_nhan
        timestamp van_chuyen_nhan_ngay
        timestamp van_chuyen_giao_ngay
        timestamp van_chuyen_hoan_thanh_ngay
        text van_chuyen_ghi_chu
        timestamp ngay_hoan_thanh
        varchar nguoi_nhan_hang
        text ly_do_tu_choi
        timestamp ngay_tao
    }
    chi_tiet_hop_dong_cung_ung {
        bigint id PK
        bigint hop_dong_id FK
        bigint san_pham_id FK
        varchar sku
        varchar ten_san_pham
        int so_luong
        decimal don_gia_si
        decimal thanh_tien
    }

    %% ================= 3. order_db =================
    voucher {
        bigint id PK
        bigint cua_hang_id "LFK -> kho_va_cua_hang.id"
        varchar ma_voucher UK
        int phan_tram_giam
        decimal giam_toi_da
        decimal don_hang_toi_thieu
        int so_luong_con_lai
        timestamp ngay_bat_dau
        timestamp ngay_het_han
        int version
        timestamp created_at
        timestamp updated_at
    }
    don_hang {
        bigint id PK
        varchar ma_giao_dich_goc
        bigint cua_hang_id "LFK -> kho_va_cua_hang.id"
        varchar ma_don_hang UK
        bigint nguoi_dung_id "LFK -> nguoi_dung.id"
        varchar ma_voucher_toan_san
        bigint voucher_id FK
        varchar don_vi_van_chuyen
        varchar ma_van_don
        varchar dia_chi_giao_hang
        varchar so_dien_thoai
        decimal tong_tien_hang
        decimal tien_giam_gia
        decimal tong_thanh_toan
        varchar phuong_thuc_thanh_toan
        varchar trang_thai_don_hang
        varchar trang_thai_thanh_toan
        varchar trang_thai_giao_hang
        varchar van_chuyen_nguoi_xac_nhan
        timestamp van_chuyen_nhan_ngay
        timestamp van_chuyen_giao_ngay
        timestamp van_chuyen_giao_thanh_cong_ngay
        timestamp created_at
        timestamp updated_at
    }
    chi_tiet_don_hang {
        bigint id PK
        bigint don_hang_id FK
        varchar ma_hang_hoa
        varchar ten_hang_hoa_snapshot
        decimal gia_mua_snapshot
        int so_luong
        timestamp created_at
        timestamp updated_at
    }

    %% ================= 4. payment_db =================
    vi_dien_tu {
        bigint id PK
        bigint nguoi_dung_id UK "LFK -> nguoi_dung.id"
        varchar tai_khoan
        decimal so_du
        varchar trang_thai
        int version
        timestamp ngay_tao
        timestamp ngay_cap_nhat
    }
    giao_dich_vi {
        bigint id PK
        varchar ma_giao_dich UK
        bigint nguoi_dung_id "LFK -> nguoi_dung.id"
        varchar tai_khoan
        varchar loai_giao_dich
        varchar phuong_thuc
        decimal so_tien
        decimal so_du_truoc
        decimal so_du_sau
        bigint doi_tac_id
        varchar doi_tac_tai_khoan
        varchar don_hang_id
        varchar ma_giao_dich_goc
        text noi_dung
        varchar trang_thai
        varchar momo_order_id
        text qr_code_url
        text pay_url
        text ghi_chu_admin
        timestamp ngay_tao
        timestamp ngay_cap_nhat
    }
    giao_dich_momo {
        bigint id PK
        varchar don_hang_id "LFK -> don_hang.ma_don_hang"
        varchar ma_giao_dich_goc "LFK -> don_hang.ma_giao_dich_goc"
        varchar momo_order_id UK
        varchar momo_request_id
        bigint momo_trans_id
        decimal so_tien
        varchar phuong_thuc
        varchar thong_tin_don_hang
        text pay_url
        text qr_code_url
        text deeplink
        varchar so_dien_thoai_nhan_tien
        varchar ten_nguoi_nhan
        varchar trang_thai
        timestamp ngay_tao
        timestamp ngay_cap_nhat
    }
    giao_dich_crypto {
        bigint id PK
        bigint don_hang_id "LFK -> don_hang.id"
        varchar ma_giao_dich_goc
        varchar tx_hash UK
        varchar wallet_address
        decimal so_tien
        varchar token_symbol
        int chain_id
        varchar trang_thai_giao_dich
        timestamp ngay_tao
        timestamp ngay_cap_nhat
    }

    %% ================= 5. inter_db =================
    binh_luan {
        bigint id PK
        bigint nguoi_dung_id "LFK -> nguoi_dung.id"
        bigint cua_hang_id "LFK -> kho_va_cua_hang.id"
        varchar ma_hang_hoa "LFK -> san_pham.sku"
        text noi_dung
        bigint parent_id FK
        varchar trang_thai
        timestamp ngay_tao
        timestamp ngay_cap_nhat
    }
    danh_gia {
        bigint id PK
        bigint nguoi_dung_id "LFK -> nguoi_dung.id"
        bigint cua_hang_id "LFK -> kho_va_cua_hang.id"
        varchar ma_hang_hoa "LFK -> san_pham.sku"
        varchar don_hang_id "LFK -> don_hang.ma_don_hang"
        int so_sao
        text noi_dung
        boolean da_mua_hang
        varchar trang_thai
        timestamp ngay_tao
        timestamp ngay_cap_nhat
    }
    tin_nhan_chat {
        bigint id PK
        bigint cua_hang_id "LFK -> kho_va_cua_hang.id"
        varchar ten_cua_hang
        varchar tai_khoan_khach "LFK -> nguoi_dung.tai_khoan"
        varchar ten_khach_hang
        varchar nguoi_gui_tai_khoan
        varchar ten_nguoi_gui
        varchar vai_tro_nguoi_gui
        text noi_dung
        timestamp ngay_gui
        timestamp ngay_tao
        timestamp ngay_cap_nhat
    }

    %% ================= PHYSICAL & LOGICAL RELATIONSHIPS =================
    nguoi_dung ||--|| thong_tin_nguoi_dung : "1-1 ho so"
    nguoi_dung ||--o{ nguoi_dung_vai_tro : "co"
    vai_tro ||--o{ nguoi_dung_vai_tro : "gan cho"

    danh_muc ||--o{ san_pham : "phan loai"
    nha_cung_cap ||--o{ san_pham : "cung cap"
    kho_va_cua_hang ||--o{ kho_va_cua_hang : "kho_cha_id"
    kho_va_cua_hang ||--o{ ton_kho : "chua"
    san_pham ||--o{ ton_kho : "luu tru"

    kho_va_cua_hang ||--o{ phieu_nhap_kho : "nhap vao"
    nha_cung_cap ||--o{ phieu_nhap_kho : "giao hang"
    phieu_nhap_kho ||--o{ chi_tiet_phieu_nhap : "gom"
    san_pham ||--o{ chi_tiet_phieu_nhap : "nhap"

    kho_va_cua_hang ||--o{ phieu_xuat_kho : "xuat tu"
    phieu_xuat_kho ||--o{ chi_tiet_phieu_xuat : "gom"
    san_pham ||--o{ chi_tiet_phieu_xuat : "xuat"

    kho_va_cua_hang ||--o{ the_kho : "ghi so"
    san_pham ||--o{ the_kho : "bien dong SKU"

    kho_va_cua_hang ||--o{ hop_dong_cung_ung : "cua_hang / kho_tong"
    hop_dong_cung_ung ||--o{ chi_tiet_hop_dong_cung_ung : "gom"
    san_pham ||--o{ chi_tiet_hop_dong_cung_ung : "dat mua"

    voucher ||--o{ don_hang : "ap dung"
    don_hang ||--o{ chi_tiet_don_hang : "chua"

    vi_dien_tu ||--o{ giao_dich_vi : "so cai bien dong"
    binh_luan ||--o{ binh_luan : "parent_id reply"

    %% Cross-DB Logical Foreign Keys (LFK)
    nguoi_dung ||--o{ kho_va_cua_hang : "quan_ly_id (LFK)"
    nguoi_dung ||--o| vi_dien_tu : "nguoi_dung_id (LFK)"
    nguoi_dung ||--o{ don_hang : "nguoi_dung_id (LFK)"
    nguoi_dung ||--o{ danh_gia : "nguoi_dung_id (LFK)"
    nguoi_dung ||--o{ binh_luan : "nguoi_dung_id (LFK)"
    kho_va_cua_hang ||--o{ don_hang : "cua_hang_id (LFK)"
    kho_va_cua_hang ||--o{ voucher : "cua_hang_id (LFK)"
    don_hang ||--o{ phieu_xuat_kho : "don_hang_id (LFK)"
    don_hang ||--o{ giao_dich_momo : "thanh toan (LFK)"
    don_hang ||--o{ giao_dich_crypto : "thanh toan (LFK)"
```

---

## 4. BẢNG CHÚ GIẢI LIÊN KẾT LIÊN DỊCH VỤ (LOGICAL FOREIGN KEYS)

Do kiến trúc **Database-per-Service** tách biệt 5 CSDL PostgreSQL độc lập, các bảng ở CSDL khác nhau không dùng ràng buộc khóa ngoại vật lý SQL mà liên kết qua **Logical Foreign Key (LFK)** và xác thực bằng REST API nội bộ qua `X-Internal-Secret`:

| Cột nguồn (DB nguồn) | Cột đích (DB đích) | Cơ chế đồng bộ thực tế |
|---|---|---|
| `wms_core_db.kho_va_cua_hang.quan_ly_id` | `identity_db.nguoi_dung.id` | Lấy từ header `X-User-Id` do `api-gateway` giải mã JWT |
| `order_db.don_hang.nguoi_dung_id` | `identity_db.nguoi_dung.id` | Lấy từ `X-User-Id`; kiểm tra chính chủ khi xem/hủy đơn |
| `order_db.don_hang.cua_hang_id` & `voucher.cua_hang_id` | `wms_core_db.kho_va_cua_hang.id` | `OrderService` gọi `GET /stores/{id}` & `GET /inventory/item` |
| `wms_core_db.phieu_xuat_kho.don_hang_id` | `order_db.don_hang.ma_don_hang` | Tạo phiếu xuất giữ chỗ sau commit; kiểm tra `sync-status` trước giao hàng |
| `payment_db.vi_dien_tu.nguoi_dung_id` & `giao_dich_vi.doi_tac_id` | `identity_db.nguoi_dung.id` | `WalletService` gọi `IdentityClient` (`GET /auth/profile/{taiKhoan}`) |
| `payment_db.giao_dich_momo.don_hang_id` / `giao_dich_crypto.ma_giao_dich_goc` | `order_db.don_hang` | `PaymentService` / `WalletService` gọi `OrderClient` đồng bộ `ĐÃ THANH TOÁN` |
| `inter_db.danh_gia.don_hang_id` & `ma_hang_hoa` | `order_db.don_hang` & `wms_core_db.san_pham.sku` | `DanhGiaService` gọi `GET /orders/purchased` xác minh `da_mua_hang` |
