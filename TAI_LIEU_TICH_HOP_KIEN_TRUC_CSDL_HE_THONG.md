# TÀI LIỆU TÍCH HỢP KIẾN TRÚC, VẬN HÀNH BÊN TRONG, USE CASE, CLASS DIAGRAM & ERD TOÀN HỆ THỐNG

> **Hệ thống:** Quản trị Kho vận 2 tầng kết hợp Sàn Thương mại Điện tử Tập trung (**CTUT Gear B2B2C**)  
> **Mã đề tài:** DA-TMDT-04  
> **Kiến trúc:** Microservices (Spring Boot / Spring Cloud Gateway / Netflix Eureka) + Database-per-Service (5 PostgreSQL DB) + 4 Web Frontend (React + Vite)  
> **Cập nhật theo mã nguồn thực tế:** 08/12/2026  
> **Tài liệu chuyên sâu Logic Chuyển tiền & VietQR Webhook:** [LOGIC_CHUYEN_TIEN_VIETQR_WEBHOOK.md](LOGIC_CHUYEN_TIEN_VIETQR_WEBHOOK.md)  

---

## MỤC LỤC
- [PHẦN 1: KIẾN TRÚC & CƠ CHẾ VẬN HÀNH BÊN TRONG](#phần-1-kiến-trúc--cơ-chế-vận-hành-bên-trong)
  - [1.1. Bản đồ hạ tầng Microservices, Cổng & Cơ sở dữ liệu](#11-bản-đồ-hạ-tầng-microservices-cổng--cơ-sở-dữ-liệu)
  - [1.2. Cơ chế xác thực, phân quyền 2 tầng & giao tiếp nội bộ](#12-cơ-chế-xác-thực-phân-quyền-2-tầng--giao-tiếp-nội-bộ)
  - [1.3. Luồng vận hành lõi (Sequence Diagrams)](#13-luồng-vận-hành-lõi-sequence-diagrams)
- [PHẦN 2: SƠ ĐỒ USE CASE & ĐẶC TẢ NGHIỆP VỤ](#phần-2-sơ-đồ-use-case--đặc-tả-nghiệp-vụ)
  - [2.1. Biểu đồ Use Case tổng thể](#21-biểu-đồ-use-case-tổng-thể)
  - [2.2. Đặc tả Use Case theo từng nhóm tác nhân](#22-đặc-tả-use-case-theo-từng-nhóm-tác-nhân)
- [PHẦN 3: TỪ ĐIỂN DỮ LIỆU (26 BẢNG THỰC THỂ + 1 BẢNG TRUNG GIAN = 27 BẢNG)](#phần-3-từ-điển-dữ-liệu-26-bảng-thực-thể--1-bảng-trung-gian--27-bảng)
  - [3.1. Cơ sở dữ liệu `identity_db` (identity-service :8084)](#31-cơ-sở-dữ-liệu-identity_db-identity-service-8084)
  - [3.2. Cơ sở dữ liệu `wms_core_db` (wms-core-service :8081)](#32-cơ-sở-dữ-liệu-wms_core_db-wms-core-service-8081)
  - [3.3. Cơ sở dữ liệu `order_db` (order-service :8082)](#33-cơ-sở-dữ-liệu-order_db-order-service-8082)
  - [3.4. Cơ sở dữ liệu `payment_db` (payment-service :8085)](#34-cơ-sở-dữ-liệu-payment_db-payment-service-8085)
  - [3.5. Cơ sở dữ liệu `inter_db` (interaction-service :8083)](#35-cơ-sở-dữ-liệu-inter_db-interaction-service-8083)
- [PHẦN 4: SƠ ĐỒ THỰC THỂ KẾT HỢP (ERD DIAGRAM)](#phần-4-sơ-đồ-thực-thể-kết-hợp-erd-diagram)
  - [4.1. ERD tổng thể liên kết liên dịch vụ (Physical FK + Logical FK)](#41-erd-tổng-thể-liên-kết-liên-dịch-vụ-physical-fk--logical-fk)
  - [4.2. ERD chi tiết `identity_db`](#42-erd-chi-tiết-identity_db)
  - [4.3. ERD chi tiết `wms_core_db`](#43-erd-chi-tiết-wms_core_db)
  - [4.4. ERD chi tiết `order_db` & `inter_db`](#44-erd-chi-tiết-order_db--inter_db)
  - [4.5. ERD chi tiết `payment_db`](#45-erd-chi-tiết-payment_db)
- [PHẦN 5: SƠ ĐỒ LỚP (CLASS DIAGRAM)](#phần-5-sơ-đồ-lớp-class-diagram)
  - [5.1. Class Diagram tầng Entity — `identity-service` & `order-service`](#51-class-diagram-tầng-entity--identity-service--order-service)
  - [5.2. Class Diagram tầng Entity — `wms-core-service`](#52-class-diagram-tầng-entity--wms-core-service)
  - [5.3. Class Diagram tầng Entity — `payment-service` & `interaction-service`](#53-class-diagram-tầng-entity--payment-service--interaction-service)
  - [5.4. Class Diagram tầng Service & Controller (Tổng hợp hành vi nghiệp vụ)](#54-class-diagram-tầng-service--controller-tổng-hợp-hành-vi-nghiệp-vụ)

---

## PHẦN 1: KIẾN TRÚC & CƠ CHẾ VẬN HÀNH BÊN TRONG

### 1.1. Bản đồ hạ tầng Microservices, Cổng & Cơ sở dữ liệu

Hệ thống gồm **11 tiến trình chạy song song**: 4 ứng dụng giao diện React + Vite, 1 Discovery Server, 1 API Gateway và 5 Microservice nghiệp vụ quản lý 5 schema PostgreSQL độc lập (mô hình *Database-per-Service*):

| Nhóm | Thành phần | Cổng | Database PostgreSQL | Trách nhiệm cốt lõi |
|---|---|:---:|---|---|
| Frontend | `ecommerce-frontend` | `5173` | — | Sàn TMĐT công khai, Giỏ hàng đa shop, Checkout (`CTUT_PAY`/`VIETQR`/`MOMO`/`CRYPTO`/`COD`), Hồ sơ `/profile`, Trang hoàn thiện `/profile/edit`, Ví tiền thật, Kênh Người Bán `/seller/*` |
| Frontend | `admin-frontend` | `5174` | — | Quản trị người dùng (`THUKHO`, `NVKHO`, `SHIPPER`), Duyệt Hợp đồng cung ứng B2B, Tài chính tách luồng B2B/GMV, Duyệt nạp ví CTUT Pay & đối soát Crypto (`/payments`), Báo cáo chiến lược |
| Frontend | `wms-frontend` | `5175` | — | Vận hành Kho Tổng (`KHO-457`): danh mục, sản phẩm, nhà cung cấp, phiếu nhập NCC, phiếu xuất bán lẻ/cung ứng, `/actual-exports`, thẻ kho, Thủ kho duyệt & xuất HĐ cung ứng |
| Frontend | `shipping_frontend` | `5176` | — | Cổng Điều Phối Đơn Vị Vận Chuyển (`SHIPPER`): cầu nối giao nhận minh bạch 3 bước (`CONFIRM_PICKUP` → `START_DELIVERY` → `CONFIRM_DELIVERED`) cho cả luồng B2B & bán lẻ |
| Hạ tầng | `discovery-server` | `8761` | — | Netflix Eureka Server đăng ký & phân giải địa chỉ `lb://<service>` |
| Hạ tầng | `api-gateway` | `8080` | — | Spring Cloud Gateway: cửa ngõ duy nhất, CORS toàn cục, kiểm tra đường dẫn bất thường, giải mã JWT, RBAC toàn cục |
| Microservice | `wms-core-service` | `8081` | `wms_core_db` | Danh mục, sản phẩm chuẩn SKU, kho & gian hàng 2 tầng, tồn kho (`@Version`), phiếu nhập/xuất, thẻ kho, hợp đồng cung ứng 7 bước + vận chuyển B2B, tài chính |
| Microservice | `order-service` | `8082` | `order_db` | Tách đơn đa gian hàng, Voucher 2 tầng (`@Version`), máy trạng thái đơn hàng & giao vận (gồm cầu nối ĐVVC), `PaymentTimeoutJob` (`@Scheduled` mỗi 5 phút) |
| Microservice | `interaction-service` | `8083` | `inter_db` | Bình luận hỏi đáp nhiều cấp (`parent_id`), Đánh giá 1–5 sao có xác minh `da_mua_hang`, và Chat trực tuyến 2 chiều (`tin_nhan_chat`) |
| Microservice | `identity-service` | `8084` | `identity_db` | Đăng ký, đăng nhập BCrypt, sinh JWT HMAC-SHA256, hồ sơ chi tiết, phân quyền RBAC, nâng cấp Fast-Switch sang `STORE_OWNER` |
| Microservice | `payment-service` | `8085` | `payment_db` | Thanh toán MoMo V2 (`HMAC-SHA256`, IPN), Web3 Crypto TxHash, và **Ví tiền thật CTUT Pay** (`vi_dien_tu`, `giao_dich_vi`) |

### 1.2. Cơ chế xác thực, phân quyền 2 tầng & giao tiếp nội bộ

```mermaid
flowchart LR
    Client["Trình duyệt / Client"] -->|Authorization Bearer JWT| GW["API Gateway :8080\nAuthenticationFilter"]
    GW -->|"1. Strip X-User-* & X-Internal-Secret cũ\n2. Chặn path traversal (.., //, ;, %2e)\n3. Verify JWT HMAC-SHA256 & RBAC"| Router{"Phân quyền RBAC"}
    Router -->|"Hợp lệ: gắn\nX-User-Account, X-User-Role,\nX-User-Id, X-Internal-Secret"| MS["Microservice (:8081..:8085)\nInternalAuthFilter + CurrentUser"]
    Router -->|"Sai JWT / Sai Role / Endpoint lạ"| Reject["401 / 403 Forbidden"]
    MS -->|"Gọi nội bộ qua Eureka (@LoadBalanced)\nInternalCallInterceptor gắn X-Internal-Secret\nvà X-User-Role: SYSTEM"| PeerMS["Peer Microservice"]
```

**Nguyên lý bảo mật bên trong:**
1. **Không tin header từ client:** Gateway xóa sạch mọi header `X-User-*` và `X-Internal-Secret` do client gửi trước khi parse JWT và gắn lại từ claim đã ký.
2. **Chống gọi tắt bỏ qua Gateway:** Cả 5 microservice đều có `InternalAuthFilter`; bất kỳ request nào gửi thẳng vào port `8081–8085` không kèm đúng `X-Internal-Secret` đều bị trả về HTTP `403`.
3. **Kiểm tra sở hữu tại từng Service (`CurrentUser`):** Ngoài RBAC cấp URL ở Gateway, từng service kiểm tra chính chủ (`userId == X-User-Id`, `store.quanLyId == X-User-Id`, hoặc `X-User-Role == ADMIN | SYSTEM`).
4. **Zero Client Trust trong tính tiền & trừ tồn:** Giá sản phẩm, tồn khả dụng, giá trị giảm giá voucher, tổng tiền thanh toán MoMo/Ví CTUT Pay luôn do server tính toán lại từ `wms_core_db` / `order_db` — không dùng tổng tiền từ frontend gửi lên.

### 1.3. Luồng vận hành lõi (Sequence Diagrams)

#### A. Luồng Mua Hàng Đa Gian Hàng, Thanh Toán (CTUT Pay / MoMo) & Rollback Tự Động

```mermaid
sequenceDiagram
    actor KH as Khách hàng (:5173)
    participant GW as API Gateway (:8080)
    participant OS as order-service (:8082)
    participant WMS as wms-core-service (:8081)
    participant PAY as payment-service (:8085)

    KH->>GW: POST /orders/checkout-multishop (JWT)
    GW->>OS: Forward + X-User-Id, X-Internal-Secret
    loop Từng sản phẩm của từng Shop
        OS->>WMS: GET /inventory/item?sanPhamId&khoHangId (SYSTEM)
        WMS-->>OS: giaBanHienTai, soLuongKhaDung, dangBan
    end
    OS->>OS: Kiểm tra & trừ Voucher toàn sàn + Voucher từng Shop (@Version)
    OS->>OS: Phân bổ giảm giá sàn theo tỷ trọng, sinh CHECKOUT-xxx & nhiều DH-xxx
    OS->>OS: Commit order_db (Transaction)
    OS-->>WMS: Sau commit: tạo ExportNote giữ chỗ (trừ so_luong_kha_dung)
    OS-->>KH: Trả MultiShopCheckoutResponse (maGiaoDichGoc)

    alt Phương thức CTUT_PAY (Ví tiền thật)
        KH->>PAY: POST /payments/wallet/pay-order (maGiaoDichGoc)
        PAY->>OS: GET /orders/checkout-session/{maGiaoDichGoc} (SYSTEM)
        OS-->>PAY: Danh sách đơn con + tongThanhToan server
        PAY->>PAY: Kiểm tra chính chủ, khóa @Version trừ vi_dien_tu, ghi giao_dich_vi (THANH_TOAN_DON)
        PAY->>OS: PUT /orders/checkout-session/{id}/payment-status (PAID -> CONFIRMED)
        PAY-->>KH: WalletTransaction COMPLETED
    else Phương thức MOMO
        KH->>PAY: POST /payments/create (maGiaoDichGoc)
        PAY->>OS: Lấy tổng tiền đơn chưa trả -> Gọi MoMo / sinh VietQR
        PAY-->>KH: qrCodeUrl + payUrl
        Note over PAY,OS: Khi MoMo gọi POST /payments/momo-ipn (chữ ký HMAC hợp lệ, resultCode=0): cập nhật PAID -> CONFIRMED
    else Quá hạn thanh toán (> 30 phút)
        OS->>WMS: PUT /export-notes/by-order/{maDonHang}/cancel (nhả tồn khả dụng)
        OS->>OS: Hoàn lượt Voucher & chuyển đơn CANCELLED_PAYMENT_FAILED
    end
```

#### B. Luồng Vận Hành Ví Tiền Thật CTUT Pay (Nạp VietQR + Webhook, Admin Duyệt & Chuyển P2P)

```mermaid
sequenceDiagram
    actor KH as Khách hàng A
    actor ADM as Quản trị viên (:5174)
    participant WH as SePay / Casso V2 / MacroDroid
    participant PAY as payment-service (:8085)
    participant ID as identity-service (:8084)

    KH->>PAY: GET /payments/wallet
    PAY-->>KH: Tự khởi tạo vi_dien_tu (0 đ) nếu chưa có + cấu hình bank nhận + lịch sử giao_dich_vi

    KH->>PAY: POST /payments/wallet/topup (soTien, phuongThuc=BANK_QR|MOMO)
    alt phuongThuc = BANK_QR
        PAY-->>KH: Giao dịch PENDING (maGiaoDich=NAPxxxxxxxx) + QR img.vietqr.io (DOAN NAPxxxxxxxx)
        Note over KH,PAY: Giao diện tự polling GET /payments/wallet/topup/{maGiaoDich} mỗi 2 giây
        alt Tự động qua Webhook ngân hàng (1–3 giây)
            WH->>PAY: POST /payments/bank-webhook (Secret + nội dung NAPxxxxxxxx + đủ tiền)
            PAY->>PAY: Cộng so_du vào vi_dien_tu (@Version) & đổi giao_dich_vi -> COMPLETED
        else Admin duyệt thủ công dự phòng
            ADM->>PAY: GET /payments/wallet/topups -> POST /payments/wallet/topup/{id}/confirm
            PAY->>PAY: Cộng so_du vào vi_dien_tu (@Version) & đổi giao_dich_vi -> COMPLETED
        end
    else phuongThuc = MOMO
        PAY-->>KH: Giao dịch PENDING + payUrl / qrCodeUrl MoMo
        Note over PAY: Webhook POST /payments/momo-ipn hợp lệ tự cộng so_du & đổi COMPLETED
    end

    KH->>PAY: GET /payments/wallet/recipient?taiKhoan=B
    PAY->>ID: GET /auth/profile/{B} (SYSTEM)
    ID-->>PAY: RecipientPreviewResponse (hoTen, trangThai)
    KH->>PAY: POST /payments/wallet/transfer (taiKhoanNhan=B, soTien, noiDung)
    PAY->>PAY: Trừ ví A + Cộng ví B (@Version) + Ghi cặp CK-xxx-OUT (CHUYEN_DI) & CK-xxx-IN (NHAN_TIEN)
    PAY-->>KH: Giao dịch CHUYEN_DI COMPLETED
```

#### C. Luồng Hợp Đồng Cung Ứng B2B 7 Bước (Kho Tổng ↔ Cửa Hàng)

```mermaid
flowchart LR
    S1["[1] Shop lập HĐ\nCHO_SHOP_KY\n(giá sỉ +1..5%, tự duyệt V1)"] --> S3["[3] Chủ shop ký số PIN\nCHUYEN_QUA_KHO\n(SHA-256, tự duyệt V2)"]
    S3 --> S5["[5] Thủ kho duyệt xuống\nTHU_KHO_DA_DUYET\n(chặn NVKHO duyệt thay)"]
    S5 --> S6["[6] Xuất tại /actual-exports\nDANG_GIAO_HANG\n(NV kho hoặc Thủ kho xuất Kho Tổng)"]
    S6 --> S6B["[ĐVVC :5176] 3 bước giao nhận\nDA_NHAN_TU_KHO → DANG_GIAO\n→ DA_GIAO_THANH_CONG"]
    S6B --> S7["[7] Chủ shop nhận hàng\nHOAN_THANH (Đã Nhận)\n(cộng tồn shop + Thẻ kho)"]
```

---

## PHẦN 2: SƠ ĐỒ USE CASE & ĐẶC TẢ NGHIỆP VỤ

### 2.1. Biểu đồ Use Case tổng thể

```mermaid
flowchart LR
    Customer(["👤 Khách hàng\nCUSTOMER"])
    Seller(["🏪 Chủ cửa hàng\nSTORE_OWNER"])
    Staff(["📦 Nhân viên kho\nNVKHO / WAREHOUSE_STAFF"])
    Manager(["🛡️ Thủ kho\nTHUKHO / WAREHOUSE_MANAGER"])
    Shipper(["🚚 Đơn vị vận chuyển\nSHIPPER / CARRIER"])
    Admin(["👑 Quản trị viên\nADMIN"])
    Sys(["⚙️ Hệ thống tự động\nBank Webhook, MoMo IPN & Scheduler"])

    subgraph UC_AUTH["Phân hệ Định danh & Hồ sơ (identity-service)"]
        UC1(["UC-01 Đăng ký / Đăng nhập JWT"])
        UC2(["UC-02 Xem hồ sơ & Sổ địa chỉ /profile"])
        UC3(["UC-03 Hoàn thiện hồ sơ & Ảnh đại diện /profile/edit"])
        UC4(["UC-04 Đổi mật khẩu"])
        UC5(["UC-05 Nâng cấp chủ shop 1 chạm Fast-Switch"])
        UC6(["UC-06 Quản trị tài khoản: Khóa / Duyệt / Tạo nhân sự"])
    end

    subgraph UC_SHOP["Phân hệ Mua sắm, Đơn hàng & Tương tác (order + interaction)"]
        UC7(["UC-07 Xem sàn, trang shop, xem chi tiết mới thêm giỏ"])
        UC8(["UC-08 Quản lý giỏ hàng đa shop (bắt buộc login)"])
        UC9(["UC-09 Đặt hàng tách đơn & Áp Voucher 2 tầng / 5 mã ngày"])
        UC10(["UC-10 Theo dõi & Hủy đơn chưa xuất kho"])
        UC11(["UC-11 Bình luận, Đánh giá đã mua & Chat trực tiếp Chủ shop"])
        UC12(["UC-12 Hủy đơn online quá hạn & Sinh 5 voucher hàng ngày"])
    end

    subgraph UC_PAY["Phân hệ Ví CTUT Pay & Thanh toán (payment-service)"]
        UC13(["UC-13 Xem số dư ví thật & Sổ cái giao dịch"])
        UC14(["UC-14 Nạp tiền thật vào ví (VietQR / MoMo)"])
        UC15(["UC-15 Chuyển tiền trực tiếp P2P giữa tài khoản"])
        UC16(["UC-16 Thanh toán đơn bằng CTUT Pay / MoMo / Crypto / COD"])
        UC17(["UC-17 Admin duyệt nạp ví VietQR & đối soát Crypto"])
        UC18(["UC-18 Xử lý Webhook MoMo IPN tự động"])
    end

    subgraph UC_SELLER["Phân hệ Kênh Người Bán (ecommerce-frontend /seller + wms-core)"]
        UC19(["UC-19 Quản lý thông tin & giao diện gian hàng"])
        UC20(["UC-20 Lập & ký số Hợp đồng cung ứng B2B"])
        UC21(["UC-21 Xác nhận nhận hàng từ Kho Tổng vào kho shop"])
        UC22(["UC-22 Chỉnh sửa nhiều ảnh, định giá & bật mở bán"])
        UC23(["UC-23 Tạo & hủy phát hành Voucher riêng của shop"])
        UC24(["UC-24 Xử lý đơn shop & bàn giao ĐVVC"])
    end

    subgraph UC_WMS["Phân hệ Kho Tổng & Tài chính (wms-core + admin)"]
        UC25(["UC-25 Quản lý danh mục, SKU, NCC, ĐVVC, Kho bãi"])
        UC26(["UC-26 Lập & duyệt Phiếu nhập từ NCC về Kho Tổng"])
        UC27(["UC-27 Thủ kho duyệt phiếu xuất & duyệt HĐ cung ứng"])
        UC28(["UC-28 NV kho xác nhận xuất kho bán lẻ & xuất HĐ B2B"])
        UC29(["UC-29 Tra cứu Thẻ kho biến động & Cảnh báo tồn"])
        UC30(["UC-30 Xem Báo cáo Tài chính tách luồng B2B & GMV"])
    end

    subgraph UC_SHIP["Phân hệ Cầu nối Đơn vị vận chuyển (shipping_frontend :5176)"]
        UC31(["UC-31 Xác nhận lấy hàng, giao hàng & giao thành công (B2B & Bán lẻ)"])
    end

    Customer --> UC1 & UC2 & UC3 & UC4 & UC5 & UC7 & UC8 & UC9 & UC10 & UC11 & UC13 & UC14 & UC15 & UC16
    Seller --> UC1 & UC2 & UC3 & UC4 & UC13 & UC14 & UC15 & UC16 & UC19 & UC20 & UC21 & UC22 & UC23 & UC24
    Staff --> UC1 & UC25 & UC26 & UC28 & UC29
    Manager --> UC1 & UC25 & UC26 & UC27 & UC28 & UC29
    Shipper --> UC1 & UC31
    Admin --> UC1 & UC6 & UC17 & UC20 & UC23 & UC25 & UC27 & UC30 & UC31
    Sys --> UC12 & UC18
```

### 2.2. Đặc tả Use Case theo từng nhóm tác nhân

| Mã UC | Tên Use Case | Tác nhân | Cơ chế xử lý & Ràng buộc chính | Bảng DB tác động |
|---|---|---|---|---|
| **UC-01** | Đăng ký & Đăng nhập JWT | Tất cả vai trò | Đăng ký tự do chỉ nhận `CUSTOMER`/`STORE_OWNER`; mật khẩu băm BCrypt; JWT HMAC-SHA256 chứa `role`, `userId`, hạn 24h | `nguoi_dung`, `thong_tin_nguoi_dung`, `vai_tro`, `nguoi_dung_vai_tro` |
| **UC-02** | Xem hồ sơ & Sổ địa chỉ | Khách hàng, Chủ shop | `CustomerProfile.jsx` tải hồ sơ thật từ `GET /auth/profile/{taiKhoan}`, tính % hoàn thiện hồ sơ và quản lý sổ địa chỉ mặc định | `nguoi_dung`, `thong_tin_nguoi_dung` |
| **UC-03** | Hoàn thiện hồ sơ & Ảnh đại diện | Khách hàng, Chủ shop | Trang riêng `/profile/edit` (`CustomerProfileEdit.jsx`) tải/nén ảnh đại diện và cập nhật `ho_ten`, `email`, `so_dien_thoai`, `gioi_tinh`, `ngay_sinh`, `dia_chi`, `anh_dai_dien` | `nguoi_dung`, `thong_tin_nguoi_dung` |
| **UC-04** | Đổi mật khẩu | Chính chủ / Admin | Kiểm tra mật khẩu cũ qua BCrypt ở tab Bảo mật (`CustomerProfile`) trước khi ghi mật khẩu mới | `nguoi_dung` |
| **UC-05** | Fast-Switch 1 chạm mở gian hàng | Khách hàng | `PUT /auth/upgrade-to-seller` đổi `CUSTOMER -> STORE_OWNER`, cấp JWT mới, tự khởi tạo gian hàng mặc định trên `wms-core` | `nguoi_dung`, `kho_va_cua_hang` |
| **UC-06** | Quản trị người dùng & RBAC | Admin | Khóa/mở khóa (`toggle-status`), duyệt tài khoản, tạo tài khoản nhân sự kho (`THUKHO`/`NVKHO`), xóa tài khoản | `nguoi_dung`, `thong_tin_nguoi_dung` |
| **UC-07** | Khám phá sàn, yêu thích & đã xem | Khách hàng | Tìm kiếm/lọc sản phẩm đang mở bán (`dang_ban=true` & `so_luong_kha_dung>0`), xem gian hàng, lưu yêu thích & lịch sử đã xem | `ton_kho`, `san_pham`, `kho_va_cua_hang` |
| **UC-08** | Giỏ hàng đa shop (yêu cầu đăng nhập) | Khách hàng | `CartContext` từ chối thêm giỏ nếu chưa có `customer_token` và điều hướng `/login`; gom nhóm theo từng `cuaHangId` | (State + `localStorage` client theo `taiKhoan`) |
| **UC-09** | Đặt hàng tách đơn & Voucher 2 tầng | Khách hàng | `OrderService.checkoutMultiShop`: tra giá & tồn thật từ WMS, kiểm tra/trừ lượt voucher sàn & shop (`@Version`), tách `DH-*` theo từng shop, sau commit tạo `ExportNote` giữ chỗ | `don_hang`, `chi_tiet_don_hang`, `voucher`, `phieu_xuat_kho`, `chi_tiet_phieu_xuat`, `ton_kho` |
| **UC-10** | Theo dõi & Hủy đơn | Khách/Shop/Admin | Khách không tự hủy được đơn đã thanh toán; hủy thành công khi `ExportNote` chưa xuất kho thực tế (gọi WMS nhả tồn khả dụng + hoàn lượt voucher) | `don_hang`, `voucher`, `phieu_xuat_kho`, `ton_kho` |
| **UC-11** | Bình luận, Đánh giá & Chat Shop | Khách hàng, Chủ shop | Hỏi đáp phân cấp (`parent_id`); đánh giá 1–5 sao kiểm tra `orders/purchased` (`da_mua_hang`); chat 2 chiều Khách ↔ Chủ shop lưu DB theo từng tài khoản (`tin_nhan_chat`) | `binh_luan`, `danh_gia`, `tin_nhan_chat`, `don_hang` |
| **UC-12** | Scheduler tự động | Scheduler | Hủy đơn online `PENDING` & `UNPAID` quá `30` phút (`CANCELLED_PAYMENT_FAILED`), nhả tồn & hoàn voucher; sinh 5 voucher toàn sàn mỗi ngày `00:00:05` theo Thứ 2 → Chủ Nhật | `don_hang`, `voucher`, `phieu_xuat_kho`, `ton_kho` |
| **UC-13** | Xem Ví CTUT Pay & Sổ cái | Khách hàng, Chủ shop | `GET /payments/wallet` tự tạo ví `0 đ` nếu chưa có; trả số dư thật + lịch sử nạp/chuyển/nhận/trả đơn | `vi_dien_tu`, `giao_dich_vi` |
| **UC-14** | Nạp tiền thật (`BANK_QR` / `MOMO`) & Polling | Khách hàng, Chủ shop | Sinh giao dịch `NAPxxxxxxxx` trạng thái `PENDING` kèm VietQR (`img.vietqr.io`) hoặc link MoMo; giao diện polling mỗi 2s; số dư tăng tự động qua Bank Webhook / MoMo IPN hoặc Admin duyệt | `vi_dien_tu`, `giao_dich_vi`, `giao_dich_momo` |
| **UC-15** | Tra cứu & Chuyển tiền P2P | Khách hàng, Chủ shop | Tra cứu họ tên người nhận (`/wallet/recipient`), kiểm tra số dư & khóa `@Version`, ghi cặp `CK-xxx-OUT` (`CHUYEN_DI`) / `CK-xxx-IN` (`NHAN_TIEN`) | `vi_dien_tu`, `giao_dich_vi`, `nguoi_dung` |
| **UC-16** | Thanh toán đơn hàng đa kênh | Khách hàng | Chọn `CTUT_PAY` (trừ ví thật tức thì -> `PAID`/`CONFIRMED`), `VIETQR` (QR + Bank Webhook tự động), `MOMO`, `CRYPTO` (nộp TxHash `0x...`), hoặc `COD` | `vi_dien_tu`, `giao_dich_vi`, `giao_dich_momo`, `giao_dich_crypto`, `don_hang` |
| **UC-17** | Admin duyệt nạp ví & đối soát Crypto | Admin | Tại `/payments` (`admin-frontend`): duyệt/từ chối lệnh nạp ví `BANK_QR` (dự phòng khi chưa có Webhook) và xác nhận/từ chối giao dịch Crypto | `vi_dien_tu`, `giao_dich_vi`, `giao_dich_crypto`, `don_hang` |
| **UC-18** | Webhook Ngân hàng & MoMo IPN | SePay / Casso / MacroDroid / MoMo | `POST /payments/bank-webhook` xác thực `BANK_WEBHOOK_SECRET`, parse SePay / Casso V2 / thông báo VCB-MoMo tự cộng ví hoặc chốt đơn `VIETQR`; `POST /payments/momo-ipn` xác thực HMAC-SHA256 | `giao_dich_momo`, `giao_dich_vi`, `vi_dien_tu`, `don_hang` |
| **UC-19** | Quản lý hồ sơ gian hàng mở rộng | Chủ shop | Chỉnh ảnh đại diện, ảnh bìa, giờ mở cửa, liên kết MXH, chính sách bảo hành/giao hàng, bộ ảnh gian hàng | `kho_va_cua_hang` |
| **UC-20..21** | Hợp đồng cung ứng B2B | Chủ shop, Thủ kho, NV kho, Admin | Shop lập yêu cầu (lọc loại/NCC, giá sỉ +1%–5% theo thời điểm, tự duyệt V1 sang `CHO_SHOP_KY`) → Shop ký PIN (tự duyệt V2 sang `CHUYEN_QUA_KHO`) → Thủ kho duyệt xuống (`THU_KHO_DA_DUYET`, hiện tại `/actual-exports`) → NV kho/Thủ kho xuất Kho Tổng → Shop nhận vào kho shop | `hop_dong_cung_ung`, `chi_tiet_hop_dong_cung_ung`, `phieu_xuat_kho`, `ton_kho`, `the_kho` |
| **UC-22** | Chỉnh sửa nhiều ảnh & Mở bán | Chủ shop | Trang `/seller/products/:id/edit` cập nhật `gia_ban_hien_tai`, `dang_ban`, `hinh_anh_rieng`, `danh_sach_hinh_anh`, `mo_ta_san_pham`, `thong_so_ky_thuat` | `ton_kho` |
| **UC-23** | Quản lý Voucher shop / sàn | Chủ shop, Admin | Chủ shop tạo & ngừng phát hành voucher cho đúng `cua_hang_id` của mình; Admin tạo voucher toàn sàn (`cua_hang_id IS NULL`) | `voucher` |
| **UC-24** | Xử lý đơn shop & Bàn giao ĐVVC | Chủ shop | Tiếp nhận đơn (`CONFIRMED`); chỉ chuyển `DELIVERING` (sinh `ma_van_don`) và `COMPLETED` khi WMS đã xuất kho thực tế `HOÀN THÀNH` | `don_hang`, `phieu_xuat_kho` |
| **UC-25..29** | Nghiệp vụ Kho Tổng WMS | Thủ kho, NV kho | Nhập hàng NCC chỉ về `KHO_TONG`; duyệt xuất kho & xuất thực tế (tăng `so_luong_da_ban` khi xuất bán lẻ); ghi sổ `the_kho` cho mọi biến động | `danh_muc`, `san_pham`, `nha_cung_cap`, `don_vi_van_chuyen`, `kho_va_cua_hang`, `phieu_nhap_kho`, `chi_tiet_phieu_nhap`, `phieu_xuat_kho`, `chi_tiet_phieu_xuat`, `ton_kho`, `the_kho` |
| **UC-30** | Báo cáo Tài chính & Chiến lược | Admin | Tách `b2bIncome` (xuất cung ứng giá sỉ), `expense` (nhập NCC) và `retailGmv` (bán lẻ các shop); Top 5 sản phẩm xuất kho & xuất báo cáo PDF (`pdfmake`) | `phieu_nhap_kho`, `phieu_xuat_kho`, `chi_tiet_phieu_xuat` |

---

## PHẦN 3: TỪ ĐIỂN DỮ LIỆU (26 BẢNG THỰC THỂ + 1 BẢNG TRUNG GIAN = 27 BẢNG)

> **Quy ước:**  
> - `PK`: Primary Key (tự tăng `IDENTITY` trừ bảng `thong_tin_nguoi_dung` dùng `@MapsId`).  
> - `FK`: Khóa ngoại vật lý trong cùng database (`@ManyToOne` / `@OneToOne` / `@JoinTable`).  
> - `LFK`: Logical Foreign Key tham chiếu sang bảng thuộc microservice/database khác (không có ràng buộc FK vật lý cấp DB).  
> - `@Version`: Cột phục vụ Optimistic Locking chống tranh chấp đồng thời.

### 3.1. Cơ sở dữ liệu `identity_db` (`identity-service` :8084)

#### 1. Bảng `nguoi_dung` (Entity: `User`)
| Cột SQL | Thuộc tính Java | Kiểu dữ liệu | Ràng buộc | Mặc định / Mô tả |
|---|---|---|---|---|
| `id` | `id` | `BIGINT` (`Long`) | `PK` | Khóa chính tự tăng |
| `tai_khoan` | `taiKhoan` | `VARCHAR(50)` | `UNIQUE` | Tên đăng nhập duy nhất |
| `mat_khau` | `matKhau` | `VARCHAR(255)` | | Mật khẩu đã mã hóa BCrypt |
| `email` | `email` | `VARCHAR(100)` | `UNIQUE` | Email liên hệ duy nhất |
| `trang_thai` | `trangThai` | `BOOLEAN` | | `true`: đang hoạt động, `false`: bị khóa |
| `vai_tro` | `vaiTro` | `VARCHAR(255)` | | Mã vai trò chính: `ADMIN`, `CUSTOMER`, `STORE_OWNER`, `WAREHOUSE_MANAGER`, `WAREHOUSE_STAFF` (`"USER"` mặc định trước khi gán) |
| `is_approved` | `isApproved` | `BOOLEAN` | | Trạng thái duyệt tài khoản (`true` mặc định) |
| `refresh_token` | `refreshToken` | `VARCHAR(255)` | | Token làm mới (dự phòng) |
| `token_expiry_date` | `tokenExpiryDate` | `TIMESTAMP` (`LocalDateTime`) | | Thời điểm hết hạn refresh token |
| `ngay_tao` | `ngayTao` | `TIMESTAMP` (`LocalDateTime`) | | Thời điểm tạo tài khoản |
| `ngay_cap_nhat` | `ngayCapNhat` | `TIMESTAMP` (`LocalDateTime`) | | Thời điểm cập nhật tài khoản |

#### 2. Bảng `thong_tin_nguoi_dung` (Entity: `UserInfo`)
| Cột SQL | Thuộc tính Java | Kiểu dữ liệu | Ràng buộc | Mô tả |
|---|---|---|---|---|
| `nguoi_dung_id` | `userId` / `user` | `BIGINT` (`Long`) | `PK, FK -> nguoi_dung.id` | Quan hệ 1-1 chia sẻ khóa chính (`@MapsId`) |
| `ho_ten` | `hoTen` | `VARCHAR(100)` | | Họ và tên đầy đủ |
| `so_dien_thoai` | `soDienThoai` | `VARCHAR(15)` | | Số điện thoại liên hệ / nhận hàng |
| `dia_chi` | `diaChi` | `VARCHAR(255)` | | Địa chỉ mặc định |
| `ngay_sinh` | `ngaySinh` | `DATE` (`LocalDate`) | | Ngày sinh |
| `gioi_tinh` | `gioiTinh` | `VARCHAR(255)` | | `Nam` / `Nữ` / `Khác` |
| `anh_dai_dien` | `anhDaiDien` | `VARCHAR(255)` / Data URL | | URL hoặc chuỗi ảnh đại diện |
| `ngay_cap_nhat` | `ngayCapNhat` | `TIMESTAMP` (`LocalDateTime`) | | Thời điểm sửa hồ sơ gần nhất |

#### 3. Bảng `vai_tro` (Entity: `Role`)
| Cột SQL | Thuộc tính Java | Kiểu dữ liệu | Ràng buộc | Mô tả |
|---|---|---|---|---|
| `id` | `id` | `BIGINT` (`Long`) | `PK` | Khóa chính tự tăng |
| `ma_vai_tro` | `maVaiTro` | `VARCHAR(50)` | `UNIQUE` | Mã vai trò chuẩn RBAC |
| `ten_vai_tro` | `tenVaiTro` | `VARCHAR(20)` | | Tên hiển thị vai trò |

#### 4. Bảng `nguoi_dung_vai_tro` (Bảng trung gian `@ManyToMany` của `User.roles`)
| Cột SQL | Kiểu dữ liệu | Ràng buộc | Mô tả |
|---|---|---|---|
| `user_id` | `BIGINT` | `PK, FK -> nguoi_dung.id` | ID người dùng |
| `role_id` | `BIGINT` | `PK, FK -> vai_tro.id` | ID vai trò |

---

### 3.2. Cơ sở dữ liệu `wms_core_db` (`wms-core-service` :8081)

> Các entity kế thừa `BaseEntity` (`ExportNote`, `ExportNoteDetail`) tự động có thêm 2 cột: `created_at` (`TIMESTAMP`, `updatable=false`) và `updated_at` (`TIMESTAMP`).

#### 5. Bảng `danh_muc` (Entity: `Category`)
| Cột SQL | Thuộc tính Java | Kiểu dữ liệu | Ràng buộc | Mô tả |
|---|---|---|---|---|
| `id` | `id` | `BIGINT` (`Long`) | `PK` | Khóa chính danh mục |
| `ten_danh_muc` | `tenDanhMuc` | `VARCHAR(255)` | `NOT NULL` | Tên danh mục sản phẩm |
| `mo_ta` | `moTa` | `VARCHAR(255)` | | Mô tả danh mục |

#### 6. Bảng `nha_cung_cap` (Entity: `Supplier`)
| Cột SQL | Thuộc tính Java | Kiểu dữ liệu | Ràng buộc | Mặc định / Mô tả |
|---|---|---|---|---|
| `id` | `id` | `BIGINT` (`Long`) | `PK` | Khóa chính nhà cung cấp |
| `ma_nha_cung_cap` | `maNhaCungCap` | `VARCHAR(255)` | | Mã nhà cung cấp |
| `ten_nha_cung_cap` | `tenNhaCungCap` | `VARCHAR(255)` | `NOT NULL` | Tên nhà cung cấp |
| `so_dien_thoai` | `soDienThoai` | `VARCHAR(255)` | | Điện thoại liên hệ |
| `email` | `email` | `VARCHAR(255)` | | Email NCC |
| `dia_chi` | `diaChi` | `VARCHAR(255)` | | Địa chỉ trụ sở/kho NCC |
| `ma_so_thue` | `maSoThue` | `VARCHAR(255)` | | Mã số thuế doanh nghiệp |
| `nguoi_lien_he` | `nguoiLienHe` | `VARCHAR(255)` | | Tên đầu mối liên hệ |
| `chuc_vu_nguoi_lien_he` | `chucVuNguoiLienHe` | `VARCHAR(255)` | | Chức vụ đầu mối |
| `ghi_chu` | `ghiChu` | `TEXT` | | Ghi chú hợp tác |
| `trang_thai` | `trangThai` | `VARCHAR(255)` | | Mặc định `"HOAT_DONG"` |

#### 7. Bảng `don_vi_van_chuyen` (Entity: `ShippingProvider`)
| Cột SQL | Thuộc tính Java | Kiểu dữ liệu | Ràng buộc | Mặc định / Mô tả |
|---|---|---|---|---|
| `id` | `id` | `BIGINT` (`Long`) | `PK` | Khóa chính ĐVVC |
| `ma_don_vi` | `maDonVi` | `VARCHAR(255)` | | Mã ĐVVC (`GHTK`, `GHN`, `VTPOST`...) |
| `ten_don_vi` | `tenDonVi` | `VARCHAR(255)` | `NOT NULL` | Tên đơn vị vận chuyển |
| `thong_tin_lien_he` | `thongTinLienHe` | `VARCHAR(255)` | | Hotline / SĐT liên hệ |
| `email` | `email` | `VARCHAR(255)` | | Email hỗ trợ ĐVVC |
| `website` | `website` | `VARCHAR(255)` | | Website tra cứu vận đơn |
| `dia_chi` | `diaChi` | `VARCHAR(255)` | | Địa chỉ bưu cục/trụ sở |
| `ghi_chu` | `ghiChu` | `TEXT` | | Ghi chú hợp đồng vận chuyển |
| `trang_thai` | `trangThai` | `VARCHAR(255)` | | Mặc định `"HOAT_DONG"` |

#### 8. Bảng `san_pham` (Entity: `Product`)
| Cột SQL | Thuộc tính Java | Kiểu dữ liệu | Ràng buộc | Mặc định / Mô tả |
|---|---|---|---|---|
| `id` | `id` | `BIGINT` (`Long`) | `PK` | Khóa chính Master Catalog |
| `sku` | `sku` | `VARCHAR(255)` | `UNIQUE, NOT NULL` | Mã hàng hóa / SKU duy nhất toàn sàn |
| `ten_san_pham` | `tenSanPham` | `VARCHAR(255)` | `NOT NULL` | Tên chuẩn sản phẩm |
| `don_vi_tinh` | `donViTinh` | `VARCHAR(255)` | `NOT NULL` | Đơn vị tính (`Cái`, `Chiếc`, `Bộ`...) |
| `gia_ban` | `giaBan` | `DOUBLE PRECISION` (`Double`) | | Giá bán lẻ niêm yết gợi ý |
| `gia_nhap` | `giaNhap` | `DOUBLE PRECISION` (`Double`) | | Giá vốn nhập từ NCC |
| `mo_ta` | `moTa` | `TEXT` | | Mô tả gốc từ Master Catalog |
| `hinh_anh` | `hinhAnh` | `VARCHAR(255)` | | Ảnh mặc định sản phẩm |
| `khoi_luong` | `khoiLuong` | `DOUBLE PRECISION` (`Double`) | | Khối lượng phục vụ tính vận chuyển |
| `trang_thai` | `trangThai` | `VARCHAR(255)` | | Mặc định `"DANG_KINH_DOANH"` |
| `danh_muc_id` | `danhMuc` | `BIGINT` | `FK -> danh_muc.id` | Danh mục sản phẩm |
| `nha_cung_cap_id` | `nhaCungCap` | `BIGINT` | `FK -> nha_cung_cap.id` | Nhà cung cấp gốc |

#### 9. Bảng `kho_va_cua_hang` (Entity: `Warehouse`)
| Cột SQL | Thuộc tính Java | Kiểu dữ liệu | Ràng buộc | Mô tả |
|---|---|---|---|---|
| `id` | `id` | `BIGINT` (`Long`) | `PK` | Khóa chính kho / gian hàng |
| `ma_kho_cua_hang` | `maKho` | `VARCHAR(50)` | `UNIQUE, NOT NULL` | Mã kho hoặc mã gian hàng (VD: `KHO-457`) |
| `ten_kho_cua_hang` | `tenKho` | `VARCHAR(255)` | `NOT NULL` | Tên kho hoặc tên Shop trên Sàn |
| `dia_chi` | `diaChi` | `TEXT` | | Địa chỉ kho / địa chỉ gửi hàng |
| `so_dien_thoai` | `soDienThoai` | `VARCHAR(20)` | | SĐT hotline gian hàng / kho |
| `email` | `email` | `VARCHAR(100)` | | Email liên hệ gian hàng / kho |
| `suc_chua_toi_da` | `sucChuaToiDa` | `INTEGER` (`Integer`) | | Sức chứa tối đa |
| `loai_hinh` | `loaiHinh` | `VARCHAR(50)` | | `KHO_TONG` hoặc `KHO_CUA_HANG` |
| `mo_ta_gian_hang` | `moTaGianHang` | `TEXT` | | Giới thiệu gian hàng |
| `anh_dai_dien_shop` | `anhDaiDienShop` | `TEXT` | | Avatar gian hàng |
| `anh_bia_shop` | `anhBiaShop` | `TEXT` | | Ảnh bìa gian hàng |
| `gio_mo_cua` | `gioMoCua` | `VARCHAR(120)` | | Khung giờ làm việc |
| `lien_ket_mang_xa_hoi` | `websiteHoacMangXaHoi` | `TEXT` | | Link website / Facebook / Zalo |
| `chinh_sach_bao_hanh` | `chinhSachBaoHanh` | `TEXT` | | Chính sách bảo hành của shop |
| `chinh_sach_giao_hang` | `chinhSachGiaoHang` | `TEXT` | | Chính sách giao nhận/đóng gói của shop |
| `hinh_anh_cua_hang` | `hinhAnhCuaHang` | `TEXT` | | Chuỗi JSON danh sách ảnh không gian shop |
| `quan_ly_id` | `quanLyId` | `BIGINT` (`Long`) | `LFK -> identity_db.nguoi_dung.id` | ID chủ shop (`STORE_OWNER`) hoặc quản lý kho |
| `trang_thai` | `trangThai` | `VARCHAR(50)` | | Trạng thái hoạt động |
| `ngay_tao` | `ngayTao` | `TIMESTAMP` (`LocalDateTime`) | | Thời điểm tạo gian hàng/kho |
| `kho_cha_id` | `khoCha` | `BIGINT` | `FK -> kho_va_cua_hang.id` | Tự tham chiếu: cây Kho Tổng → Kho Cửa Hàng |

#### 10. Bảng `ton_kho` (Entity: `Inventory`)
| Cột SQL | Thuộc tính Java | Kiểu dữ liệu | Ràng buộc | Mặc định / Mô tả |
|---|---|---|---|---|
| `id` | `id` | `BIGINT` (`Long`) | `PK` | Khóa chính dòng tồn kho theo cặp (SP, Kho) |
| `san_pham_id` | `sanPham` | `BIGINT` | `FK -> san_pham.id, NOT NULL` | Tham chiếu sản phẩm Master Catalog |
| `kho_cua_hang_id` | `khoHang` | `BIGINT` | `FK -> kho_va_cua_hang.id, NOT NULL` | Kho Tổng hoặc Kho Cửa Hàng sở hữu dòng tồn |
| `so_luong_thuc_te` | `soLuongThucTe` | `INTEGER` | `NOT NULL` | Hàng thực tế trên kệ (`0`) |
| `so_luong_kha_dung` | `soLuongKhaDung` | `INTEGER` | `NOT NULL` | Hàng bán được = thực tế − đã giữ chỗ (`0`) |
| `so_luong_canh_bao` | `soLuongToiThieu` | `INTEGER` | | Ngưỡng cảnh báo tồn thấp (`10`) |
| `so_luong_toi_da` | `soLuongToiDa` | `INTEGER` | | Ngưỡng tối đa kệ (`1000`) |
| `gia_ban_hien_tai` | `giaBanHienTai` | `DECIMAL(38,2)` (`BigDecimal`) | | Giá bán lẻ niêm yết của Shop trên sàn |
| `so_luong_da_ban` | `soLuongDaBan` | `INTEGER` | | Tổng số lượng đã bán thực tế (`0`) |
| `dang_ban` | `dangBan` | `BOOLEAN` | | `true` mới hiển thị công khai trên sàn (`false`) |
| `hinh_anh_rieng` | `hinhAnhRieng` | `TEXT` | | Ảnh chính riêng do Shop chọn |
| `danh_sach_hinh_anh` | `danhSachHinhAnh` | `TEXT` | | Mảng JSON danh sách nhiều ảnh sản phẩm |
| `mo_ta_san_pham` | `moTaSanPham` | `TEXT` | | Mô tả & ưu đãi riêng của Shop |
| `thong_so_ky_thuat` | `thongSoKyThuat` | `TEXT` | | Thông số kỹ thuật bổ sung của Shop |
| `version` | `version` | `INTEGER` | `@Version` | Khóa lạc quan chống race-condition khi mua |

#### 11. Bảng `phieu_nhap_kho` (Entity: `ImportNote`)
| Cột SQL | Thuộc tính Java | Kiểu dữ liệu | Ràng buộc | Mặc định / Mô tả |
|---|---|---|---|---|
| `id` | `id` | `BIGINT` (`Long`) | `PK` | Khóa chính phiếu nhập |
| `ma_phieu_nhap` | `maPhieuNhap` | `VARCHAR(255)` | `UNIQUE, NOT NULL` | Mã chứng từ phiếu nhập |
| `loai_nhap` | `loaiNhap` | `VARCHAR(30)` | | `NHAP_TU_NCC` hoặc `NHAP_TU_KHO_TONG` |
| `ngay_nhap` | `ngayNhap` | `TIMESTAMP` (`LocalDateTime`) | | Ngày lập phiếu nhập |
| `nha_cung_cap_id` | `nhaCungCap` | `BIGINT` | `FK -> nha_cung_cap.id` | NCC giao hàng (nullable khi nhập nội bộ) |
| `phieu_xuat_nguon_id` | `phieuXuatNguonId` | `BIGINT` | | ID phiếu xuất nguồn từ Kho Tổng (nếu có) |
| `nhan_vien_id` | `nhanVienId` | `BIGINT` | `LFK -> identity_db.nguoi_dung.id` | ID nhân sự lập phiếu |
| `nguoi_tao` | `nguoiTao` | `VARCHAR(255)` | | Tài khoản tạo phiếu |
| `kho_cua_hang_id` | `khoHang` | `BIGINT` | `FK -> kho_va_cua_hang.id` | Kho tiếp nhận (nhập NCC khóa về `KHO_TONG`) |
| `don_vi_van_chuyen_id` | `donViVanChuyen` | `BIGINT` | `FK -> don_vi_van_chuyen.id` | ĐVVC giao hàng vào kho |
| `trang_thai` | `trangThai` | `VARCHAR(255)` | | `CHỜ DUYỆT` (`CHO_DUYET`) → `DA_DUYET` → `DA_NHAP_KHO` / `TU_CHOI` |
| `tong_tien_nhap` | `tongTienNhap` | `DECIMAL(38,2)` (`BigDecimal`) | | Tổng giá trị nhập hàng từ NCC |

#### 12. Bảng `chi_tiet_phieu_nhap` (Entity: `ImportNoteDetail`)
| Cột SQL | Thuộc tính Java | Kiểu dữ liệu | Ràng buộc | Mô tả |
|---|---|---|---|---|
| `id` | `id` | `BIGINT` (`Long`) | `PK` | Khóa chính dòng chi tiết nhập |
| `phieu_nhap_id` | `phieuNhap` | `BIGINT` | `FK -> phieu_nhap_kho.id` | Phiếu nhập cha |
| `san_pham_id` | `sanPham` | `BIGINT` | `FK -> san_pham.id` | Sản phẩm được nhập |
| `so_luong` | `soLuong` | `INTEGER` | `NOT NULL` | Số lượng nhập (> 0) |
| `gia_nhap` | `giaNhap` | `DECIMAL(38,2)` (`BigDecimal`) | | Đơn giá nhập từ NCC |

#### 13. Bảng `phieu_xuat_kho` (Entity: `ExportNote extends BaseEntity`)
| Cột SQL | Thuộc tính Java | Kiểu dữ liệu | Ràng buộc | Mặc định / Mô tả |
|---|---|---|---|---|
| `id` | `id` | `BIGINT` (`Long`) | `PK` | Khóa chính phiếu xuất |
| `ma_phieu_xuat` | `maPhieuXuat` | `VARCHAR(255)` | `UNIQUE, NOT NULL` | Mã chứng từ xuất kho |
| `loai_xuat` | `loaiXuat` | `VARCHAR(30)` | | `XUAT_CUNG_UNG_CUA_HANG` hoặc `XUAT_BAN_LE_SAN_TMDT` |
| `don_hang_id` | `donHangId` | `VARCHAR(255)` | `LFK -> order_db.don_hang.ma_don_hang` | Mã đơn hàng `DH-...` đối với xuất bán lẻ |
| `kho_cua_hang_id` | `khoHang` | `BIGINT` | `FK -> kho_va_cua_hang.id` | Kho xuất hàng |
| `kho_nhan_id` | `khoNhan` | `BIGINT` | `FK -> kho_va_cua_hang.id` | Kho cửa hàng nhận (khi xuất cung ứng B2B) |
| `don_vi_van_chuyen_id` | `donViVanChuyen` | `BIGINT` | `FK -> don_vi_van_chuyen.id` | ĐVVC bàn giao |
| `nhan_vien_id` | `nhanVienId` | `BIGINT` | `LFK -> identity_db.nguoi_dung.id` | ID nhân sự xuất kho |
| `nguoi_tao` | `nguoiTao` | `VARCHAR(255)` | | Người lập phiếu |
| `ten_Shop` | `tenShop` | `VARCHAR(255)` | | Tên shop nhận / bán |
| `dia_chi_nhan` | `diaChiNhan` | `TEXT` | | Địa chỉ giao nhận |
| `ngay_xuat` | `ngayXuat` | `TIMESTAMP` (`LocalDateTime`) | | Thời điểm xuất kho thực tế |
| `trang_thai` | `trangThai` | `VARCHAR(255)` | | `CHỜ DUYỆT` → `CHỜ XUẤT KHO` → `HOÀN THÀNH` / `TỪ CHỐI` / `ĐÃ HỦY` |
| `da_giu_cho` | `daGiuCho` | `BOOLEAN` | | Cờ đánh dấu đã trừ `so_luong_kha_dung` khi lập phiếu |
| `created_at` | `createdAt` | `TIMESTAMP` | | Kế thừa `BaseEntity` |
| `updated_at` | `updatedAt` | `TIMESTAMP` | | Kế thừa `BaseEntity` |

#### 14. Bảng `chi_tiet_phieu_xuat` (Entity: `ExportNoteDetail extends BaseEntity`)
| Cột SQL | Thuộc tính Java | Kiểu dữ liệu | Ràng buộc | Mô tả |
|---|---|---|---|---|
| `id` | `id` | `BIGINT` (`Long`) | `PK` | Khóa chính dòng xuất kho |
| `phieu_xuat_id` | `phieuXuat` | `BIGINT` | `FK -> phieu_xuat_kho.id, NOT NULL` | Phiếu xuất cha |
| `san_pham_id` | `sanPham` | `BIGINT` | `FK -> san_pham.id, NOT NULL` | Sản phẩm xuất |
| `so_luong` | `soLuong` | `INTEGER` | `NOT NULL` | Số lượng xuất |
| `don_gia` | `donGia` | `DOUBLE PRECISION` (`Double`) | | Đơn giá sỉ (B2B) hoặc bán lẻ (TMĐT) để tính tài chính |
| `created_at` | `createdAt` | `TIMESTAMP` | | Kế thừa `BaseEntity` |
| `updated_at` | `updatedAt` | `TIMESTAMP` | | Kế thừa `BaseEntity` |

#### 15. Bảng `the_kho` (Entity: `TheKho`)
| Cột SQL | Thuộc tính Java | Kiểu dữ liệu | Ràng buộc | Mô tả |
|---|---|---|---|---|
| `id` | `id` | `BIGINT` (`Long`) | `PK` | Khóa chính sổ cái biến động kho |
| `kho_cua_hang_id` | `khoCuaHang` | `BIGINT` | `FK -> kho_va_cua_hang.id, NOT NULL` | Kho phát sinh biến động |
| `hang_hoa_id` | `hangHoa` | `BIGINT` | `FK -> san_pham.id, NOT NULL` | Sản phẩm phát sinh biến động |
| `phieu_nhap_id` | `phieuNhapId` | `BIGINT` | | Tham chiếu `phieu_nhap_kho.id` |
| `phieu_xuat_id` | `phieuXuatId` | `BIGINT` | | Tham chiếu `phieu_xuat_kho.id` |
| `ma_chung_tu` | `maChungTu` | `VARCHAR(50)` | | Mã phiếu / chứng từ gây biến động |
| `loai_giao_dich` | `loaiGiaoDich` | `VARCHAR(30)` | `NOT NULL` | `NHẬP KHO THỰC TẾ`, `NHẬP BỔ SUNG`, `XUẤT KHO`, `XUẤT CUNG ỨNG`, `NHẬP TỪ KHO TỔNG` |
| `so_luong_truoc_bien_dong` | `soLuongTruocBienDong` | `INTEGER` | `NOT NULL` | Tồn thực tế trước giao dịch |
| `so_luong_bien_dong` | `soLuongBienDong` | `INTEGER` | `NOT NULL` | Số lượng cộng (`+`) hoặc trừ (`-`) |
| `so_luong_sau_bien_dong` | `soLuongSauBienDong` | `INTEGER` | `NOT NULL` | Tồn thực tế sau giao dịch |
| `ngay_tao` | `ngayTao` | `TIMESTAMP` (`LocalDateTime`) | | Thời điểm ghi thẻ kho |

#### 16. Bảng `hop_dong_cung_ung` (Entity: `SupplyContract`)
| Cột SQL | Thuộc tính Java | Kiểu dữ liệu | Ràng buộc | Mô tả |
|---|---|---|---|---|
| `id` | `id` | `BIGINT` (`Long`) | `PK` | Khóa chính hợp đồng B2B |
| `ma_hop_dong` | `maHopDong` | `VARCHAR(60)` | `UNIQUE, NOT NULL` | Mã hợp đồng (`HDCU-...`) |
| `trang_thai` | `trangThai` | `VARCHAR(40)` | `NOT NULL` | `CHO_ADMIN_DUYET`, `CHO_SHOP_KY`, `DA_KY_CHO_DUYET_KHO`, `CHUYEN_QUA_KHO`, `THU_KHO_DA_DUYET`, `DANG_GIAO_HANG`, `HOAN_THANH`, `TU_CHOI` |
| `cua_hang_id` | `store` | `BIGINT` | `FK -> kho_va_cua_hang.id, NOT NULL` | Gian hàng đặt hàng cung ứng |
| `kho_tong_id` | `khoTong` | `BIGINT` | `FK -> kho_va_cua_hang.id, NOT NULL` | Kho Tổng cung ứng |
| `tong_tien` | `tongTien` | `DECIMAL(38,2)` (`BigDecimal`) | `NOT NULL` | Tổng tiền giá sỉ hợp đồng |
| `so_luong_mat_hang` | `soLuongMatHang` | `INTEGER` | | Số dòng mặt hàng khác nhau |
| `tong_so_luong_hang` | `tongSoLuongHang` | `INTEGER` | | Tổng số đơn vị sản phẩm |
| `nguoi_yeu_cau_id` | `nguoiYeuCauId` | `BIGINT` | `LFK -> identity_db.nguoi_dung.id` | ID chủ shop gửi yêu cầu |
| `nguoi_yeu_cau` | `nguoiYeuCau` | `VARCHAR(255)` | | Tên/tài khoản chủ shop |
| `chuc_vu_yeu_cau` | `chucVuYeuCau` | `VARCHAR(255)` | | Vai trò/chức danh người yêu cầu |
| `ngay_tao` | `ngayTao` | `TIMESTAMP` (`LocalDateTime`) | | Thời điểm tạo HĐ |
| `duyet1_nguoi`, `duyet1_ngay`, `duyet1_ghi_chu` | `duyet1Nguoi`, `duyet1Ngay`, `duyet1GhiChu` | `VARCHAR` / `TIMESTAMP` / `TEXT` | | Dấu vết Admin duyệt vòng 1 (bước 2) |
| `ky_nguoi`, `ky_chuc_vu`, `ky_ma_chu_ky_so`, `ky_ngay` | `kyNguoi`, `kyChucVu`, `kyMaChuKySo`, `kyNgay` | `VARCHAR` / `VARCHAR(100)` / `TIMESTAMP` | | Chữ ký số chủ shop (`DS-SHA256-...`) (bước 3) |
| `duyet2_nguoi`, `duyet2_ngay`, `duyet2_ghi_chu` | `duyet2Nguoi`, `duyet2Ngay`, `duyet2GhiChu` | `VARCHAR` / `TIMESTAMP` / `TEXT` | | Admin chuyển qua kho (bước 4) |
| `thu_kho_duyet_nguoi`, `thu_kho_duyet_ngay`, `thu_kho_duyet_ghi_chu` | `thuKhoDuyetNguoi`, `thuKhoDuyetNgay`, `thuKhoDuyetGhiChu` | `VARCHAR` / `TIMESTAMP` / `TEXT` | | Thủ kho duyệt xuống cho NV kho (bước 5) |
| `xuat_phieu_id`, `xuat_ma_phieu`, `xuat_nguoi`, `xuat_ngay`, `xuat_don_vi_van_chuyen` | `xuatPhieuId`, `xuatMaPhieu`, `xuatNguoi`, `xuatNgay`, `xuatDonViVanChuyen` | `BIGINT` / `VARCHAR(50)` / `TIMESTAMP` | | Thông tin phiếu xuất Kho Tổng (bước 6) |
| `van_chuyen_trang_thai`, `van_chuyen_nguoi_xac_nhan`, `van_chuyen_nhan_ngay`, `van_chuyen_giao_ngay`, `van_chuyen_hoan_thanh_ngay`, `van_chuyen_ghi_chu` | `vanChuyenTrangThai`, `vanChuyenNguoiXacNhan`, `vanChuyenNhanNgay`, `vanChuyenGiaoNgay`, `vanChuyenHoanThanhNgay`, `vanChuyenGhiChu` | `VARCHAR(40)` / `VARCHAR` / `TIMESTAMP` / `TEXT` | | Dấu vết 3 bước cầu nối ĐVVC (`shipping_frontend`): `CHO_LAY_HANG` → `DA_NHAN_TU_KHO` → `DANG_GIAO` → `DA_GIAO_THANH_CONG` |
| `ngay_hoan_thanh`, `nguoi_nhan_hang` | `ngayHoanThanh`, `nguoiNhanHang` | `TIMESTAMP` / `VARCHAR` | | Chủ shop xác nhận đã nhận vào kho shop (bước 7) |
| `ly_do_tu_choi`, `nguoi_tu_choi`, `ngay_tu_choi` | `lyDoTuChoi`, `nguoiTuChoi`, `ngayTuChoi` | `TEXT` / `VARCHAR` / `TIMESTAMP` | | Dấu vết từ chối hoặc rút yêu cầu |

#### 17. Bảng `chi_tiet_hop_dong_cung_ung` (Entity: `SupplyContractItem`)
| Cột SQL | Thuộc tính Java | Kiểu dữ liệu | Ràng buộc | Mô tả |
|---|---|---|---|---|
| `id` | `id` | `BIGINT` (`Long`) | `PK` | Khóa chính dòng chi tiết hợp đồng |
| `hop_dong_id` | `hopDong` | `BIGINT` | `FK -> hop_dong_cung_ung.id, NOT NULL` | Hợp đồng cha |
| `san_pham_id` | `sanPham` | `BIGINT` | `FK -> san_pham.id, NOT NULL` | Sản phẩm đặt cung ứng |
| `so_luong` | `soLuong` | `INTEGER` | `NOT NULL` | Số lượng đặt |
| `don_gia_si` | `donGiaSi` | `DECIMAL(38,2)` (`BigDecimal`) | `NOT NULL` | Giá sỉ (`gia_nhap` + biên cung ứng động `1%–5%`, hoặc 90% `gia_ban` nếu chưa có giá nhập) |
| `thanh_tien` | `thanhTien` | `DECIMAL(38,2)` (`BigDecimal`) | `NOT NULL` | `don_gia_si * so_luong` |

---

### 3.3. Cơ sở dữ liệu `order_db` (`order-service` :8082)

> Toàn bộ entity trong `order_db` kế thừa `BaseEntity` (`created_at`, `updated_at`).

#### 18. Bảng `voucher` (Entity: `Voucher extends BaseEntity`)
| Cột SQL | Thuộc tính Java | Kiểu dữ liệu | Ràng buộc | Mô tả |
|---|---|---|---|---|
| `id` | `id` | `BIGINT` (`Long`) | `PK` | Khóa chính mã giảm giá |
| `cua_hang_id` | `cuaHangId` | `BIGINT` | `LFK -> wms_core_db.kho_va_cua_hang.id` | `NULL`: Voucher toàn sàn; có ID: Voucher riêng của Shop |
| `ma_voucher` | `maVoucher` | `VARCHAR(255)` | `UNIQUE, NOT NULL` | Mã nhập áp dụng khi thanh toán |
| `phan_tram_giam` | `phanTramGiam` | `INTEGER` | | % giảm (1–100) |
| `giam_toi_da` | `giamToiDa` | `DECIMAL(38,2)` (`BigDecimal`) | | Trần giảm tối đa (VNĐ) |
| `don_hang_toi_thieu` | `donHangToiThieu` | `DECIMAL(38,2)` (`BigDecimal`) | | Giá trị đơn tối thiểu áp dụng |
| `so_luong_con_lai` | `soLuongConLai` | `INTEGER` | `NOT NULL` | Số lượt sử dụng còn lại |
| `ngay_bat_dau` | `ngayBatDau` | `TIMESTAMP` (`LocalDateTime`) | | Thời điểm mở hiệu lực |
| `ngay_het_han` | `ngayHetHan` | `TIMESTAMP` (`LocalDateTime`) | | Thời điểm hết hạn (00/quá hạn khi ngừng phát hành) |
| `version` | `version` | `INTEGER` | `@Version` | Khóa lạc quan chống trùng lượt cuối |
| `created_at`, `updated_at` | `createdAt`, `updatedAt` | `TIMESTAMP` | | Kế thừa `BaseEntity` |

#### 19. Bảng `don_hang` (Entity: `Order extends BaseEntity`)
| Cột SQL | Thuộc tính Java | Kiểu dữ liệu | Ràng buộc | Mặc định / Mô tả |
|---|---|---|---|---|
| `id` | `id` | `BIGINT` (`Long`) | `PK` | Khóa chính đơn hàng con |
| `ma_giao_dich_goc` | `maGiaoDichGoc` | `VARCHAR(50)` | | Mã phiên Checkout gộp (`CHECKOUT-...`) liên kết các đơn con |
| `cua_hang_id` | `cuaHangId` | `BIGINT` | `LFK -> wms_core_db.kho_va_cua_hang.id` | Gian hàng bán đơn con này |
| `ma_don_hang` | `maDonHang` | `VARCHAR(255)` | `UNIQUE, NOT NULL` | Mã đơn (`DH-...`) |
| `nguoi_dung_id` | `nguoiDungId` | `BIGINT` | `LFK -> identity_db.nguoi_dung.id, NOT NULL` | ID khách hàng mua |
| `ma_voucher_toan_san` | `maVoucherToanSan` | `VARCHAR(50)` | | Mã voucher toàn sàn dùng chung cho phiên checkout |
| `voucher_id` | `voucher` | `BIGINT` | `FK -> voucher.id` | Voucher riêng của shop đã áp lên đơn con |
| `don_vi_van_chuyen` | `donViVanChuyen` | `VARCHAR(100)` | | `GHTK` / `GHN` / `VTPOST` |
| `ma_van_don` | `maVanDon` | `VARCHAR(40)` | | Mã vận đơn sinh khi bàn giao `DELIVERING` |
| `dia_chi_giao_hang` | `diaChiGiaoHang` | `VARCHAR(255)` | | Địa chỉ nhận hàng |
| `so_dien_thoai` | `soDienThoai` | `VARCHAR(255)` | | SĐT người nhận |
| `tong_tien_hang` | `tongTienHang` | `DECIMAL(38,2)` (`BigDecimal`) | `NOT NULL` | Tổng tiền hàng gốc tính từ WMS (`0`) |
| `tien_giam_gia` | `tienGiamGia` | `DECIMAL(38,2)` (`BigDecimal`) | `NOT NULL` | Giảm giá shop + phân bổ giảm giá sàn (`0`) |
| `tong_thanh_toan` | `tongThanhToan` | `DECIMAL(38,2)` (`BigDecimal`) | `NOT NULL` | Số tiền thực trả (`0`) |
| `phuong_thuc_thanh_toan` | `phuongThucThanhToan` | `VARCHAR(255)` | | `CTUT_PAY`, `WALLET`, `MOMO`, `CRYPTO`, `COD` |
| `trang_thai_don_hang` | `trangThaiDonHang` | `VARCHAR(255)` | | `PENDING`, `CONFIRMED`, `COMPLETED`, `CANCELLED`, `CANCELLED_PAYMENT_FAILED` |
| `trang_thai_thanh_toan` | `trangThaiThanhToan` | `VARCHAR(255)` | | `UNPAID`, `PAID`, `CHỜ XÁC MINH`, `CHỜ HOÀN TIỀN`, `REFUNDED` |
| `trang_thai_giao_hang` | `trangThaiGiaoHang` | `VARCHAR(255)` | | `WAITING`, `PACKING`, `PICKED_UP`, `DELIVERING`, `DELIVERED`, `RETURNED` |
| `van_chuyen_nguoi_xac_nhan`, `van_chuyen_nhan_ngay`, `van_chuyen_giao_ngay`, `van_chuyen_giao_thanh_cong_ngay` | `vanChuyenNguoiXacNhan`, `vanChuyenNhanNgay`, `vanChuyenGiaoNgay`, `vanChuyenGiaoThanhCongNgay` | `VARCHAR(120)` / `TIMESTAMP` | | Dấu vết 3 bước xác nhận của ĐVVC trên `shipping_frontend` |
| `created_at`, `updated_at` | `createdAt`, `updatedAt` | `TIMESTAMP` | | Kế thừa `BaseEntity` |

#### 20. Bảng `chi_tiet_don_hang` (Entity: `OrderDetail extends BaseEntity`)
| Cột SQL | Thuộc tính Java | Kiểu dữ liệu | Ràng buộc | Mô tả |
|---|---|---|---|---|
| `id` | `id` | `BIGINT` (`Long`) | `PK` | Khóa chính dòng chi tiết đơn |
| `don_hang_id` | `donHang` | `BIGINT` | `FK -> don_hang.id, NOT NULL` | Đơn hàng cha |
| `ma_hang_hoa` | `maHangHoa` | `VARCHAR(255)` | `NOT NULL` | Mã SKU sản phẩm |
| `ten_hang_hoa_snapshot` | `tenHangHoaSnapshot` | `VARCHAR(255)` | `NOT NULL` | Tên sản phẩm chụp tại thời điểm đặt |
| `gia_mua_snapshot` | `giaMuaSnapshot` | `DECIMAL(38,2)` (`BigDecimal`) | `NOT NULL` | Giá mua snapshot lấy từ WMS |
| `so_luong` | `soLuong` | `INTEGER` | `NOT NULL` | Số lượng mua |
| `created_at`, `updated_at` | `createdAt`, `updatedAt` | `TIMESTAMP` | | Kế thừa `BaseEntity` |

---

### 3.4. Cơ sở dữ liệu `payment_db` (`payment-service` :8085)

> Các entity kế thừa `paymentservice.entity.BaseEntity` tự có 2 cột: `ngay_tao` (`TIMESTAMP`) và `ngay_cap_nhat` (`TIMESTAMP`).

#### 21. Bảng `giao_dich_momo` (Entity: `GiaoDichMoMo extends BaseEntity`)
| Cột SQL | Thuộc tính Java | Kiểu dữ liệu | Ràng buộc | Mặc định / Mô tả |
|---|---|---|---|---|
| `id` | `id` | `BIGINT` (`Long`) | `PK` | Khóa chính |
| `don_hang_id` | `donHangId` | `VARCHAR(255)` | `LFK -> order_db.don_hang.ma_don_hang` | Mã đơn hoặc `"TOPUP-" + nguoiDungId` khi nạp ví |
| `ma_giao_dich_goc` | `maGiaoDichGoc` | `VARCHAR(50)` | `LFK -> order_db.don_hang.ma_giao_dich_goc` | Mã phiên checkout hoặc mã lệnh nạp ví (`WLT-...`) |
| `momo_order_id` | `momoOrderId` | `VARCHAR(255)` | `UNIQUE, NOT NULL` | Mã định danh gửi sang MoMo |
| `momo_request_id` | `momoRequestId` | `VARCHAR(255)` | | Request ID gửi sang MoMo |
| `momo_trans_id` | `momoTransId` | `BIGINT` (`Long`) | | Mã giao dịch trả về từ MoMo IPN |
| `so_tien` | `soTien` | `DECIMAL(38,2)` (`BigDecimal`) | `NOT NULL` | Số tiền giao dịch (server tính) |
| `phuong_thuc` | `phuongThuc` | `VARCHAR(255)` | | `"MOMO"`, `"VIETQR"` (đơn hàng) hoặc `"MOMO_WALLET_TOPUP"` (nạp ví) |
| `thong_tin_don_hang` | `thongTinDonHang` | `VARCHAR(255)` | | Mô tả giao dịch |
| `pay_url` | `payUrl` | `TEXT` | | URL cổng thanh toán MoMo |
| `qr_code_url` | `qrCodeUrl` | `TEXT` | | URL ảnh QR MoMo / VietQR fallback |
| `deeplink` | `deeplink` | `TEXT` | | Deeplink mở app MoMo |
| `so_dien_thoai_nhan_tien` | `soDienThoaiNhanTien` | `VARCHAR(255)` | | Tài khoản nhận tiền |
| `ten_nguoi_nhan` | `tenNguoiNhan` | `VARCHAR(255)` | | Tên chủ tài khoản nhận |
| `trang_thai` | `trangThai` | `VARCHAR(255)` | | `PENDING`, `SUCCESS`, `FAILED`, `AMOUNT_MISMATCH` |
| `ngay_tao`, `ngay_cap_nhat` | `ngayTao`, `ngayCapNhat` | `TIMESTAMP` | | Kế thừa `BaseEntity` |

#### 22. Bảng `giao_dich_crypto` (Entity: `GiaoDichCrypto`)
| Cột SQL | Thuộc tính Java | Kiểu dữ liệu | Ràng buộc | Mặc định / Mô tả |
|---|---|---|---|---|
| `id` | `id` | `BIGINT` (`Long`) | `PK` | Khóa chính |
| `don_hang_id` | `donHangId` | `BIGINT` (`Long`) | `LFK` | ID đơn hàng (nullable khi thanh toán theo phiên gộp) |
| `ma_giao_dich_goc` | `maGiaoDichGoc` | `VARCHAR(50)` | `LFK` | Mã phiên checkout gộp |
| `tx_hash` | `txHash` | `VARCHAR(100)` | `UNIQUE, NOT NULL` | Mã băm giao dịch Blockchain (`^0x[0-9a-fA-F]{64}$`) |
| `wallet_address` | `walletAddress` | `VARCHAR(100)` | `NOT NULL` | Địa chỉ ví người gửi |
| `so_tien` | `soTien` | `DECIMAL(38,2)` (`BigDecimal`) | `NOT NULL` | Số lượng token |
| `token_symbol` | `tokenSymbol` | `VARCHAR(10)` | `NOT NULL` | `USDT`, `ETH`, `BNB`... |
| `chain_id` | `chainId` | `INTEGER` | `NOT NULL` | `1` (ETH), `56` (BSC), `137` (Polygon) |
| `trang_thai_giao_dich` | `trangThaiGiaoDich` | `VARCHAR(30)` | `NOT NULL` | `PENDING`, `SUCCESS`, `REVERTED`, `INVALID` |
| `ngay_tao`, `ngay_cap_nhat` | `ngayTao`, `ngayCapNhat` | `TIMESTAMP` (`LocalDateTime`) | | Dấu thời gian |

#### 23. Bảng `vi_dien_tu` (Entity: `Wallet extends BaseEntity`)
| Cột SQL | Thuộc tính Java | Kiểu dữ liệu | Ràng buộc | Mặc định / Mô tả |
|---|---|---|---|---|
| `id` | `id` | `BIGINT` (`Long`) | `PK` | Khóa chính ví tiền thật |
| `nguoi_dung_id` | `nguoiDungId` | `BIGINT` (`Long`) | `UNIQUE, NOT NULL, LFK` | Chủ sở hữu ví (`identity_db.nguoi_dung.id`) |
| `tai_khoan` | `taiKhoan` | `VARCHAR(50)` | | Tên tài khoản chủ ví |
| `so_du` | `soDu` | `DECIMAL(19,2)` (`BigDecimal`) | `NOT NULL` | Số dư tiền thật hiện có (khởi tạo `0.00`) |
| `trang_thai` | `trangThai` | `VARCHAR(30)` | `NOT NULL` | Mặc định `"ACTIVE"` |
| `version` | `version` | `INTEGER` | `@Version` | Khóa lạc quan chống trừ/cộng tiền sai khi đồng thời |
| `ngay_tao`, `ngay_cap_nhat` | `ngayTao`, `ngayCapNhat` | `TIMESTAMP` | | Kế thừa `BaseEntity` |

#### 24. Bảng `giao_dich_vi` (Entity: `WalletTransaction extends BaseEntity`)
| Cột SQL | Thuộc tính Java | Kiểu dữ liệu | Ràng buộc | Mô tả |
|---|---|---|---|---|
| `id` | `id` | `BIGINT` (`Long`) | `PK` | Khóa chính bút toán sổ cái ví |
| `ma_giao_dich` | `maGiaoDich` | `VARCHAR(60)` | `UNIQUE, NOT NULL` | Mã bút toán (`NAPxxxxxxxx`, `CK-xxxxxxxx-OUT`/`-IN`, `TT-xxxxxxxx`) |
| `nguoi_dung_id` | `nguoiDungId` | `BIGINT` | `NOT NULL, LFK` | ID chủ ví phát sinh biến động |
| `tai_khoan` | `taiKhoan` | `VARCHAR(50)` | | Tên tài khoản chủ ví |
| `loai_giao_dich` | `loaiGiaoDich` | `VARCHAR(30)` | `NOT NULL` | `NAP_TIEN`, `CHUYEN_DI`, `NHAN_TIEN`, `THANH_TOAN_DON`, `HOAN_TIEN` |
| `phuong_thuc` | `phuongThuc` | `VARCHAR(30)` | `NOT NULL` | `BANK_QR`, `MOMO`, `WALLET_TRANSFER`, `WALLET_ORDER` |
| `so_tien` | `soTien` | `DECIMAL(19,2)` | `NOT NULL` | Giá trị giao dịch |
| `so_du_truoc` | `soDuTruoc` | `DECIMAL(19,2)` | | Số dư trước biến động |
| `so_du_sau` | `soDuSau` | `DECIMAL(19,2)` | | Số dư sau biến động |
| `doi_tac_id` | `doiTacId` | `BIGINT` | `LFK` | ID người nhận/gửi trong giao dịch P2P |
| `doi_tac_tai_khoan` | `doiTacTaiKhoan` | `VARCHAR(50)` | | Tài khoản đối tác P2P |
| `don_hang_id` | `donHangId` | `VARCHAR(60)` | `LFK` | Mã đơn hàng thanh toán bằng ví |
| `ma_giao_dich_goc` | `maGiaoDichGoc` | `VARCHAR(60)` | `LFK` | Mã phiên checkout thanh toán bằng ví |
| `noi_dung` | `noiDung` | `TEXT` | | Diễn giải giao dịch |
| `trang_thai` | `trangThai` | `VARCHAR(30)` | `NOT NULL` | `PENDING`, `COMPLETED`, `REJECTED`, `FAILED` |
| `momo_order_id` | `momoOrderId` | `VARCHAR(80)` | | Liên kết giao dịch MoMo nếu nạp qua MoMo |
| `qr_code_url` | `qrCodeUrl` | `TEXT` | | Ảnh QR nạp tiền (VietQR / MoMo) |
| `pay_url` | `payUrl` | `TEXT` | | Link cổng MoMo nạp tiền |
| `ghi_chu_admin` | `ghiChuAdmin` | `TEXT` | | Ghi chú của Admin khi duyệt / từ chối |
| `ngay_tao`, `ngay_cap_nhat` | `ngayTao`, `ngayCapNhat` | `TIMESTAMP` | | Kế thừa `BaseEntity` |

---

### 3.5. Cơ sở dữ liệu `inter_db` (`interaction-service` :8083)

> Các entity kế thừa `interactionservice.entity.BaseEntity` có `ngay_tao` (`TIMESTAMP`) và `ngay_cap_nhat` (`TIMESTAMP`).

#### 25. Bảng `binh_luan` (Entity: `BinhLuan extends BaseEntity`)
| Cột SQL | Thuộc tính Java | Kiểu dữ liệu | Ràng buộc | Mặc định / Mô tả |
|---|---|---|---|---|
| `id` | `id` | `BIGINT` (`Long`) | `PK` | Khóa chính bình luận |
| `nguoi_dung_id` | `nguoiDungId` | `BIGINT` | `NOT NULL, LFK` | ID người bình luận / chủ shop trả lời |
| `cua_hang_id` | `cuaHangId` | `BIGINT` | `LFK` | ID gian hàng bán sản phẩm |
| `ma_hang_hoa` | `maHangHoa` | `VARCHAR(255)` | `NOT NULL, LFK` | Mã SKU sản phẩm |
| `noi_dung` | `noiDung` | `TEXT` | `NOT NULL` | Nội dung câu hỏi / trả lời |
| `trang_thai` | `trangThai` | `VARCHAR(255)` | | Mặc định `"ĐÃ DUYỆT"` (`CHỜ DUYỆT`, `ĐÃ DUYỆT`, `ẨN`) |
| `parent_id` | `parentComment` | `BIGINT` | `FK -> binh_luan.id` | Tự tham chiếu: comment cha cho cấu trúc cây Reply |
| `ngay_tao`, `ngay_cap_nhat` | `ngayTao`, `ngayCapNhat` | `TIMESTAMP` | | Kế thừa `BaseEntity` |

#### 26. Bảng `danh_gia` (Entity: `DanhGia extends BaseEntity`)
| Cột SQL | Thuộc tính Java | Kiểu dữ liệu | Ràng buộc | Mặc định / Mô tả |
|---|---|---|---|---|
| `id` | `id` | `BIGINT` (`Long`) | `PK` | Khóa chính đánh giá |
| `nguoi_dung_id` | `nguoiDungId` | `BIGINT` | `NOT NULL, LFK` | ID khách hàng đánh giá |
| `cua_hang_id` | `cuaHangId` | `BIGINT` | `LFK` | ID gian hàng được đánh giá |
| `ma_hang_hoa` | `maHangHoa` | `VARCHAR(255)` | `NOT NULL, LFK` | Mã SKU sản phẩm |
| `don_hang_id` | `donHangId` | `VARCHAR(255)` | `NOT NULL, LFK` | Mã đơn hàng đối chiếu |
| `so_sao` | `soSao` | `INTEGER` | `NOT NULL` | Điểm 1–5 sao |
| `noi_dung` | `noiDung` | `TEXT` | | Nội dung nhận xét chi tiết |
| `da_mua_hang` | `daMuaHang` | `BOOLEAN` | | `true` nếu xác minh qua `order-service` đã mua & nhận hàng |
| `trang_thai` | `trangThai` | `VARCHAR(255)` | | Mặc định `"ĐÃ DUYỆT"` |
| `ngay_tao`, `ngay_cap_nhat` | `ngayTao`, `ngayCapNhat` | `TIMESTAMP` | | Kế thừa `BaseEntity` |

#### 27. Bảng `tin_nhan_chat` (Entity: `ChatMessage extends BaseEntity`)
| Cột SQL | Thuộc tính Java | Kiểu dữ liệu | Ràng buộc | Mặc định / Mô tả |
|---|---|---|---|---|
| `id` | `id` | `BIGINT` (`Long`) | `PK` | Khóa chính tin nhắn chat |
| `cua_hang_id` | `cuaHangId` | `BIGINT` | `NOT NULL, LFK, IDX` | ID gian hàng (`idx_chat_store`) |
| `ten_cua_hang` | `tenCuaHang` | `VARCHAR(255)` | | Tên gian hàng snapshot |
| `tai_khoan_khach` | `taiKhoanKhach` | `VARCHAR(120)` | `NOT NULL, LFK, IDX` | Tài khoản khách hàng (`idx_chat_customer_store`) |
| `ten_khach_hang` | `tenKhachHang` | `VARCHAR(255)` | | Tên hiển thị khách hàng |
| `nguoi_gui_tai_khoan` | `nguoiGuiTaiKhoan` | `VARCHAR(120)` | `NOT NULL` | Tài khoản người trực tiếp gửi |
| `ten_nguoi_gui` | `tenNguoiGui` | `VARCHAR(255)` | | Tên hiển thị người gửi |
| `vai_tro_nguoi_gui` | `vaiTroNguoiGui` | `VARCHAR(20)` | `NOT NULL` | `CUSTOMER` \| `SELLER` |
| `noi_dung` | `noiDung` | `TEXT` | `NOT NULL` | Nội dung tin nhắn |
| `ngay_gui` | `ngayGui` | `TIMESTAMP` | `NOT NULL` | Thời điểm gửi tin nhắn |
| `ngay_tao`, `ngay_cap_nhat` | `ngayTao`, `ngayCapNhat` | `TIMESTAMP` | | Kế thừa `BaseEntity` |

---

## PHẦN 4: SƠ ĐỒ THỰC THỂ KẾT HỢP (ERD DIAGRAM)

### 4.1. ERD tổng thể liên kết liên dịch vụ (Physical FK + Logical FK)

```mermaid
erDiagram
    nguoi_dung ||--|| thong_tin_nguoi_dung : "1-1 ho so"
    nguoi_dung ||--o{ nguoi_dung_vai_tro : "co"
    vai_tro ||--o{ nguoi_dung_vai_tro : "gan cho"

    nguoi_dung ||--o{ kho_va_cua_hang : "quan_ly_id (LFK)"
    nguoi_dung ||--o| vi_dien_tu : "nguoi_dung_id (LFK)"
    nguoi_dung ||--o{ don_hang : "nguoi_dung_id (LFK)"
    nguoi_dung ||--o{ danh_gia : "nguoi_dung_id (LFK)"
    nguoi_dung ||--o{ binh_luan : "nguoi_dung_id (LFK)"

    danh_muc ||--o{ san_pham : "phan loai"
    nha_cung_cap ||--o{ san_pham : "cung cap"
    kho_va_cua_hang ||--o{ kho_va_cua_hang : "kho_cha_id"
    kho_va_cua_hang ||--o{ ton_kho : "chua"
    san_pham ||--o{ ton_kho : "luu tru"

    kho_va_cua_hang ||--o{ hop_dong_cung_ung : "cua_hang / kho_tong"
    hop_dong_cung_ung ||--o{ chi_tiet_hop_dong_cung_ung : "gom"
    san_pham ||--o{ chi_tiet_hop_dong_cung_ung : "dat hang"

    phieu_nhap_kho ||--o{ chi_tiet_phieu_nhap : "gom"
    phieu_xuat_kho ||--o{ chi_tiet_phieu_xuat : "gom"
    kho_va_cua_hang ||--o{ the_kho : "ghi bien dong"
    san_pham ||--o{ the_kho : "bien dong SKU"

    voucher ||--o{ don_hang : "ap dung"
    don_hang ||--o{ chi_tiet_don_hang : "chua"
    don_hang ||--o{ phieu_xuat_kho : "don_hang_id (LFK)"
    don_hang ||--o{ giao_dich_momo : "thanh toan (LFK)"
    don_hang ||--o{ giao_dich_crypto : "thanh toan (LFK)"

    vi_dien_tu ||--o{ giao_dich_vi : "so cai bien dong"
    binh_luan ||--o{ binh_luan : "parent_id reply"
```

### 4.2. ERD chi tiết `identity_db`

```mermaid
erDiagram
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
        bigint nguoi_dung_id PK,FK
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
        bigint user_id PK,FK
        bigint role_id PK,FK
    }

    nguoi_dung ||--|| thong_tin_nguoi_dung : "MapsId"
    nguoi_dung ||--o{ nguoi_dung_vai_tro : "user_id"
    vai_tro ||--o{ nguoi_dung_vai_tro : "role_id"
```

### 4.3. ERD chi tiết `wms_core_db`

```mermaid
erDiagram
    danh_muc {
        bigint id PK
        varchar ten_danh_muc
        varchar mo_ta
    }
    nha_cung_cap {
        bigint id PK
        varchar ma_nha_cung_cap
        varchar ten_nha_cung_cap
        varchar so_dien_thoai
        varchar email
        varchar dia_chi
        varchar ma_so_thue
        varchar nguoi_lien_he
        varchar chuc_vu_nguoi_lien_he
        text ghi_chu
        varchar trang_thai
    }
    don_vi_van_chuyen {
        bigint id PK
        varchar ma_don_vi
        varchar ten_don_vi
        varchar thong_tin_lien_he
        varchar email
        varchar website
        varchar dia_chi
        text ghi_chu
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
        varchar hinh_anh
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
        text anh_dai_dien_shop
        text anh_bia_shop
        varchar gio_mo_cua
        text lien_ket_mang_xa_hoi
        text chinh_sach_bao_hanh
        text chinh_sach_giao_hang
        text hinh_anh_cua_hang
        bigint quan_ly_id
        varchar trang_thai
        timestamp ngay_tao
        bigint kho_cha_id FK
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
        bigint nha_cung_cap_id FK
        bigint phieu_xuat_nguon_id
        bigint nhan_vien_id
        varchar nguoi_tao
        bigint kho_cua_hang_id FK
        bigint don_vi_van_chuyen_id FK
        varchar trang_thai
        decimal tong_tien_nhap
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
        varchar don_hang_id
        bigint kho_cua_hang_id FK
        bigint kho_nhan_id FK
        bigint don_vi_van_chuyen_id FK
        bigint nhan_vien_id
        varchar nguoi_tao
        varchar ten_Shop
        text dia_chi_nhan
        timestamp ngay_xuat
        varchar trang_thai
        boolean da_giu_cho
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
        bigint kho_cua_hang_id FK
        bigint hang_hoa_id FK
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
        varchar trang_thai
        bigint cua_hang_id FK
        bigint kho_tong_id FK
        decimal tong_tien
        int so_luong_mat_hang
        int tong_so_luong_hang
        bigint nguoi_yeu_cau_id
        varchar nguoi_yeu_cau
        varchar ky_ma_chu_ky_so
        bigint xuat_phieu_id
        varchar xuat_ma_phieu
        varchar xuat_don_vi_van_chuyen
        varchar van_chuyen_trang_thai
        varchar van_chuyen_nguoi_xac_nhan
        timestamp van_chuyen_nhan_ngay
        timestamp van_chuyen_giao_ngay
        timestamp van_chuyen_hoan_thanh_ngay
        text van_chuyen_ghi_chu
        timestamp ngay_tao
        timestamp ngay_hoan_thanh
    }
    chi_tiet_hop_dong_cung_ung {
        bigint id PK
        bigint hop_dong_id FK
        bigint san_pham_id FK
        int so_luong
        decimal don_gia_si
        decimal thanh_tien
    }

    danh_muc ||--o{ san_pham : "danh_muc_id"
    nha_cung_cap ||--o{ san_pham : "nha_cung_cap_id"
    kho_va_cua_hang ||--o{ kho_va_cua_hang : "kho_cha_id"
    san_pham ||--o{ ton_kho : "san_pham_id"
    kho_va_cua_hang ||--o{ ton_kho : "kho_cua_hang_id"
    nha_cung_cap ||--o{ phieu_nhap_kho : "nha_cung_cap_id"
    kho_va_cua_hang ||--o{ phieu_nhap_kho : "kho_cua_hang_id"
    don_vi_van_chuyen ||--o{ phieu_nhap_kho : "don_vi_van_chuyen_id"
    phieu_nhap_kho ||--o{ chi_tiet_phieu_nhap : "phieu_nhap_id"
    san_pham ||--o{ chi_tiet_phieu_nhap : "san_pham_id"
    kho_va_cua_hang ||--o{ phieu_xuat_kho : "kho_cua_hang_id / kho_nhan_id"
    don_vi_van_chuyen ||--o{ phieu_xuat_kho : "don_vi_van_chuyen_id"
    phieu_xuat_kho ||--o{ chi_tiet_phieu_xuat : "phieu_xuat_id"
    san_pham ||--o{ chi_tiet_phieu_xuat : "san_pham_id"
    kho_va_cua_hang ||--o{ the_kho : "kho_cua_hang_id"
    san_pham ||--o{ the_kho : "hang_hoa_id"
    kho_va_cua_hang ||--o{ hop_dong_cung_ung : "cua_hang_id / kho_tong_id"
    hop_dong_cung_ung ||--o{ chi_tiet_hop_dong_cung_ung : "hop_dong_id"
    san_pham ||--o{ chi_tiet_hop_dong_cung_ung : "san_pham_id"
```

### 4.4. ERD chi tiết `order_db` & `inter_db`

```mermaid
erDiagram
    voucher {
        bigint id PK
        bigint cua_hang_id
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
        bigint cua_hang_id
        varchar ma_don_hang UK
        bigint nguoi_dung_id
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
    binh_luan {
        bigint id PK
        bigint nguoi_dung_id
        bigint cua_hang_id
        varchar ma_hang_hoa
        text noi_dung
        varchar trang_thai
        bigint parent_id FK
        timestamp ngay_tao
        timestamp ngay_cap_nhat
    }
    danh_gia {
        bigint id PK
        bigint nguoi_dung_id
        bigint cua_hang_id
        varchar ma_hang_hoa
        varchar don_hang_id
        int so_sao
        text noi_dung
        boolean da_mua_hang
        varchar trang_thai
        timestamp ngay_tao
        timestamp ngay_cap_nhat
    }
    tin_nhan_chat {
        bigint id PK
        bigint cua_hang_id
        varchar ten_cua_hang
        varchar tai_khoan_khach
        varchar ten_khach_hang
        varchar nguoi_gui_tai_khoan
        varchar ten_nguoi_gui
        varchar vai_tro_nguoi_gui
        text noi_dung
        timestamp ngay_gui
        timestamp ngay_tao
        timestamp ngay_cap_nhat
    }

    voucher ||--o{ don_hang : "voucher_id"
    don_hang ||--o{ chi_tiet_don_hang : "don_hang_id"
    binh_luan ||--o{ binh_luan : "parent_id"
```

### 4.5. ERD chi tiết `payment_db`

```mermaid
erDiagram
    vi_dien_tu {
        bigint id PK
        bigint nguoi_dung_id UK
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
        bigint nguoi_dung_id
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
        varchar don_hang_id
        varchar ma_giao_dich_goc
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
        bigint don_hang_id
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

    vi_dien_tu ||--o{ giao_dich_vi : "nguoi_dung_id"
```

---

## PHẦN 5: SƠ ĐỒ LỚP (CLASS DIAGRAM)

### 5.1. Class Diagram tầng Entity — `identity-service` & `order-service`

```mermaid
classDiagram
    class User {
        -Long id
        -String taiKhoan
        -String matKhau
        -String email
        -Boolean trangThai
        -String refreshToken
        -LocalDateTime tokenExpiryDate
        -LocalDateTime ngayTao
        -LocalDateTime ngayCapNhat
        -String vaiTro
        -Boolean isApproved
        -Set~Role~ roles
        -UserInfo userInfo
    }
    class UserInfo {
        -Long userId
        -User user
        -String hoTen
        -String soDienThoai
        -String diaChi
        -LocalDateTime ngayCapNhat
        -LocalDate ngaySinh
        -String gioiTinh
        -String anhDaiDien
    }
    class Role {
        -Long id
        -String maVaiTro
        -String tenVaiTro
    }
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

    User "1" -- "1" UserInfo : has profile
    User "*" -- "*" Role : nguoi_dung_vai_tro
    OrderBaseEntity <|-- Voucher
    OrderBaseEntity <|-- Order
    OrderBaseEntity <|-- OrderDetail
    Voucher "0..1" <-- "*" Order : applies
    Order "1" *-- "1..*" OrderDetail : contains
```

### 5.2. Class Diagram tầng Entity — `wms-core-service`

```mermaid
classDiagram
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
        -LocalDateTime ngayTao
    }
    class SupplyContractItem {
        -Long id
        -Integer soLuong
        -BigDecimal donGiaSi
        -BigDecimal thanhTien
    }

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
```

### 5.3. Class Diagram tầng Entity — `payment-service` & `interaction-service`

```mermaid
classDiagram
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

    PaymentBaseEntity <|-- Wallet
    PaymentBaseEntity <|-- WalletTransaction
    PaymentBaseEntity <|-- GiaoDichMoMo
    Wallet "1" ..> "*" WalletTransaction : nguoiDungId ledger
    InterBaseEntity <|-- BinhLuan
    InterBaseEntity <|-- DanhGia
    InterBaseEntity <|-- ChatMessage
    BinhLuan "0..1" o-- "*" BinhLuan : replies
```

### 5.4. Class Diagram tầng Service & Controller (Tổng hợp hành vi nghiệp vụ)

```mermaid
classDiagram
    class AuthController {
        +register(RegisterRequest) ResponseEntity~String~
        +login(LoginRequest) ResponseEntity~AuthResponse~
        +upgradeToSeller() ResponseEntity~AuthResponse~
        +getUserProfile(String) ResponseEntity~UserProfileResponse~
        +updateUser(Long, UpdateUserRequest) ResponseEntity~String~
        +changePassword(String, ChangePasswordRequest) ResponseEntity~String~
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
    class OrderService {
        +placeOrder(OrderRequest) Order
        +checkoutMultiShop(MultiShopCheckoutRequest) MultiShopCheckoutResponse
        +updateOrderStatus(Long, String) Order
        +updateShippingStatus(Long, String, String) Order
        +updatePaymentStatusForCheckoutSession(String, String) void
        +cancelOrder(Long) Order
        +rollbackUnpaidOrder(Long, String) boolean
        +hasPurchased(Long, String) boolean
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
        +getTopUpsForAdmin() List~WalletTransaction~
        +transfer(TransferRequest) WalletTransaction
        +payOrderWithWallet(WalletPayRequest) WalletTransaction
    }
    class PaymentController {
        +createPayment(PaymentRequest) ResponseEntity
        +handleMomoIpn(MomoIpnRequest) ResponseEntity
        +handleBankWebhook(String, Map, String, String, String) ResponseEntity
        +getPaymentStatus(String) ResponseEntity
        +confirmManualPayment(String, Long, String) ResponseEntity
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
    class SupplyContractService {
        +create(CreateRequest) ContractResponse
        +approveRequest(Long, String) ContractResponse
        +sign(Long, SignRequest) ContractResponse
        +approveTransfer(Long, String) ContractResponse
        +warehouseManagerApprove(Long, String) ContractResponse
        +dispatch(Long, String) ContractResponse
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
    class VoucherService {
        +ensureDailyVouchers(LocalDate) List~Voucher~
        +getDailyVouchers() List~Voucher~
    }
    class ChatMessageController {
        +getMyMessages(Long) ResponseEntity
        +sendCustomerMessage(ChatMessageRequest) ResponseEntity
        +getStoreMessages(Long) ResponseEntity
        +replyAsStore(Long, ChatMessageRequest) ResponseEntity
    }
    class ChatMessageService {
        +getCustomerMessages(Long) List~ChatMessage~
        +sendCustomerMessage(ChatMessageRequest) ChatMessage
        +getStoreMessages(Long) List~ChatMessage~
        +replyStoreMessage(Long, ChatMessageRequest) ChatMessage
    }

    AuthController --> AuthService
    ChatMessageController --> ChatMessageService
    ChatMessageService --> InventoryService : WmsStoreClient verify store owner
    PaymentController --> PaymentService
    PaymentController --> WalletService : routes bank-webhook
    WalletController --> WalletService
    PaymentService --> WalletService : routes MOMO_WALLET_TOPUP IPN
    WalletService --> AuthService : IdentityClient GET profile
    WalletService --> OrderService : OrderClient get & update payment
    OrderService --> InventoryService : check price & stock
    OrderService --> ExportNoteService : reserve & cancel export note
    SupplyContractService --> ExportNoteService : step 6 dispatch
    SupplyContractService --> InventoryService : step 7 receive stock
```
