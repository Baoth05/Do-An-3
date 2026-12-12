# SƠ ĐỒ USE CASE TỔNG THỂ & USE CASE CHI TIẾT TỪNG CHỨC NĂNG

> **Hệ thống:** CTUT Gear — Quản trị Kho vận 2 tầng kết hợp Sàn TMĐT đa gian hàng (`DA-TMDT-04`)  
> **Định dạng:** Mermaid Diagrams (render trực tiếp trên GitHub, VS Code, hoặc xuất ảnh PNG/SVG tại `https://mermaid.live`)  
> **Cập nhật theo mã nguồn:** 12/12/2026

---

## MỤC LỤC
1. [Sơ Đồ Use Case Tổng Thể Toàn Hệ Thống](#1-sơ-đồ-use-case-tổng-thể-toàn-hệ-thống)
2. [Use Case Phân Hệ 1: Định Danh, Hồ Sơ & Phân Quyền (`identity-service`)](#2-use-case-phân-hệ-1-định-danh-hồ-sơ--phân-quyền-identity-service)
3. [Use Case Phân Hệ 2: Mua Sắm, Tách Đơn Đa Shop & Voucher 2 Tầng (`order-service`)](#3-use-case-phân-hệ-2-mua-sắm-tách-đơn-đa-shop--voucher-2-tầng-order-service)
4. [Use Case Phân Hệ 3: Ví CTUT Pay, Chuyển Khoản VietQR, P2P & Webhook (`payment-service`)](#4-use-case-phân-hệ-3-ví-ctut-pay-chuyển-khoản-vietqr-p2p--webhook-payment-service)
5. [Use Case Phân Hệ 4: Kênh Người Bán & Hợp Đồng Cung Ứng B2B 7 Bước (`wms-core-service`)](#5-use-case-phân-hệ-4-kênh-người-bán--hợp-đồng-cung-ứng-b2b-7-bước-wms-core-service)
6. [Use Case Phân Hệ 5: Kho Tổng WMS, Thẻ Kho & Báo Cáo Tài Chính (`wms-core-service`)](#6-use-case-phân-hệ-5-kho-tổng-wms-thẻ-kho--báo-cáo-tài-chính-wms-core-service)
7. [Use Case Phân Hệ 6: Bình Luận Hỏi Đáp, Đánh Giá & Chat Shop (`interaction-service`)](#7-use-case-phân-hệ-6-bình-luận-hỏi-đáp-đánh-giá--chat-shop-interaction-service)
8. [Use Case Phân Hệ 7: Cầu Nối Đơn Vị Vận Chuyển (`shipping_frontend :5176`)](#8-use-case-phân-hệ-7-cầu-nối-đơn-vị-vận-chuyển-shipping_frontend-5176)

---

## 1. SƠ ĐỒ USE CASE TỔNG THỂ TOÀN HỆ THỐNG

```mermaid
flowchart LR
    Customer(["Khách hàng\n(CUSTOMER)"])
    Seller(["Chủ cửa hàng\n(STORE_OWNER)"])
    Staff(["Nhân viên kho\n(NVKHO / WAREHOUSE_STAFF)"])
    Manager(["Thủ kho\n(THUKHO / WAREHOUSE_MANAGER)"])
    Shipper(["Đơn vị vận chuyển\n(SHIPPER / CARRIER)"])
    Admin(["Quản trị viên\n(ADMIN)"])
    Sys(["Hệ thống tự động\n(Bank Webhook / MoMo IPN / Scheduler)"])

    subgraph SYS["HỆ THỐNG CTUT GEAR B2B2C"]
        subgraph UC_AUTH["1. Định danh & Hồ sơ"]
            UC01(["UC-01 Đăng ký & Đăng nhập JWT"])
            UC02(["UC-02 Xem & Cập nhật hồ sơ / Sổ địa chỉ"])
            UC03(["UC-03 Đổi mật khẩu"])
            UC04(["UC-04 Fast-Switch nâng cấp Chủ shop"])
            UC05(["UC-05 Quản trị tài khoản & Nhân sự (Kho / ĐVVC)"])
        end

        subgraph UC_SHOP["2. Sàn TMĐT & Đơn hàng"]
            UC06(["UC-06 Xem sàn xen kẽ đa shop, lọc giá 1k–10k & chi tiết SP responsive"])
            UC07(["UC-07 Quản lý giỏ hàng đa shop"])
            UC08(["UC-08 Đặt hàng tách đơn & Áp Voucher 2 tầng / 5 mã ngày"])
            UC09(["UC-09 Theo dõi & Hủy đơn chưa xuất kho"])
            UC10(["UC-10 Hủy đơn quá hạn 30p & Sinh 5 voucher hàng ngày"])
        end

        subgraph UC_PAY["3. Ví CTUT Pay & Thanh toán"]
            UC11(["UC-11 Xem ví thật & Lịch sử giao dịch"])
            UC12(["UC-12 Nạp tiền thật vào ví qua VietQR / MoMo"])
            UC13(["UC-13 Tra cứu & Chuyển tiền nội bộ P2P"])
            UC14(["UC-14 Thanh toán đơn (CTUT Pay / VietQR / MoMo / Crypto / COD)"])
            UC15(["UC-15 Đối soát tự động qua Bank Webhook & MoMo IPN"])
            UC16(["UC-16 Admin duyệt nạp ví & xác minh Crypto"])
        end

        subgraph UC_SELLER["4. Kênh Người Bán & HĐ B2B"]
            UC17(["UC-17 Quản lý hồ sơ & Giao diện gian hàng"])
            UC18(["UC-18 Lập & Ký số Hợp đồng cung ứng B2B"])
            UC19(["UC-19 Xác nhận nhận hàng vào kho shop (Trạng thái Đã Nhận)"])
            UC20(["UC-20 Chỉnh sửa nhiều ảnh, thông số kỹ thuật, định giá & mở bán"])
            UC21(["UC-21 Tạo & Xóa/Hủy phát hành Voucher shop (lọc ẩn mã hết hạn)"])
            UC22(["UC-22 Xử lý đơn shop & Bàn giao ĐVVC"])
        end

        subgraph UC_WMS["5. Kho Tổng WMS & Tài chính"]
            UC23(["UC-23 Quản lý danh mục, SKU, NCC, ĐVVC, Kho"])
            UC24(["UC-24 Lập & Duyệt phiếu nhập NCC về Kho Tổng"])
            UC25(["UC-25 Thủ kho duyệt phiếu xuất & duyệt HĐ B2B"])
            UC26(["UC-26 Xuất kho bán lẻ & HĐ B2B tại /actual-exports"])
            UC27(["UC-27 Tra cứu Thẻ kho & Cảnh báo tồn"])
            UC28(["UC-28 Báo cáo Tài chính & Chiến lược PDF"])
        end

        subgraph UC_INTER["6. Tương tác & Chat Shop"]
            UC29(["UC-29 Bình luận hỏi đáp đa cấp"])
            UC30(["UC-30 Đánh giá sao xác minh đã mua hàng"])
            UC31(["UC-31 Chat 2 chiều Khách hàng & Chủ cửa hàng"])
        end

        subgraph UC_SHIP["7. Cầu nối Đơn vị vận chuyển (shipping_frontend :5176)"]
            UC32(["UC-32 Xác nhận lấy hàng, Giao hàng & Giao thành công (B2B & E-Commerce)"])
        end
    end

    Customer --> UC01 & UC02 & UC03 & UC04 & UC06 & UC07 & UC08 & UC09 & UC11 & UC12 & UC13 & UC14 & UC29 & UC30 & UC31
    Seller --> UC01 & UC02 & UC03 & UC06 & UC07 & UC08 & UC09 & UC11 & UC12 & UC13 & UC14 & UC17 & UC18 & UC19 & UC20 & UC21 & UC22 & UC29 & UC30 & UC31
    Staff --> UC01 & UC02 & UC03 & UC23 & UC24 & UC26 & UC27
    Manager --> UC01 & UC02 & UC03 & UC23 & UC24 & UC25 & UC26 & UC27
    Shipper --> UC01 & UC32
    Admin --> UC01 & UC05 & UC16 & UC18 & UC21 & UC23 & UC25 & UC28 & UC32
    Sys --> UC10 & UC15
```

---

## 2. USE CASE PHÂN HỆ 1: ĐỊNH DANH, HỒ SƠ & PHÂN QUYỀN (`identity-service`)

```mermaid
flowchart LR
    Guest(["Khách vãng lai"])
    User(["Người dùng đã đăng nhập\n(CUSTOMER / SELLER / WMS)"])
    Customer(["Khách hàng\n(CUSTOMER)"])
    Admin(["Quản trị viên\n(ADMIN)"])
    GW(["API Gateway\n(AuthenticationFilter)"])

    subgraph SUB_AUTH["Phân hệ Định danh & Hồ sơ (Port 8084 - identity_db)"]
        A1(["Đăng ký tài khoản\n(CUSTOMER / STORE_OWNER)"])
        A2(["Đăng nhập & Cấp JWT HMAC-SHA256"])
        A3(["Xem hồ sơ & Tiến độ hoàn thiện (/profile)"])
        A4(["Chỉnh sửa hồ sơ & Tải ảnh đại diện (/profile/edit)"])
        A5(["Quản lý Sổ địa chỉ mặc định\n(Đồng bộ xuống DB)"])
        A6(["Đổi mật khẩu (Kiểm tra BCrypt mật khẩu cũ)"])
        A7(["Nâng cấp Chủ shop 1 chạm (Fast-Switch)"])
        A8(["Khởi tạo Gian hàng mặc định trên wms-core"])
        A9(["Quản lý danh sách người dùng & Tạo nhân sự kho"])
        A10(["Khóa / Mở khóa / Duyệt tài khoản"])
        A11(["Cấp / Đổi vai trò người dùng"])
        A12(["Xác thực JWT & Gắn X-User-Id, X-Internal-Secret"])
    end

    Guest --> A1 & A2
    User --> A3 & A4 & A5 & A6
    Customer --> A7
    A7 -. "<<include>>" .-> A8
    A7 -. "<<include>>" .-> A2
    Admin --> A9 & A10 & A11
    GW --> A12
```

---

## 3. USE CASE PHÂN HỆ 2: MUA SẮM, TÁCH ĐƠN ĐA SHOP & VOUCHER 2 TẦNG (`order-service`)

```mermaid
flowchart LR
    Guest(["Khách vãng lai"])
    Buyer(["Người mua hàng\n(CUSTOMER / STORE_OWNER)"])
    Seller(["Chủ cửa hàng\n(STORE_OWNER)"])
    Admin(["Quản trị viên\n(ADMIN)"])
    Job(["PaymentTimeoutJob\n(Mỗi 5 phút)"])

    subgraph SUB_ORDER["Phân hệ Mua sắm, Đơn hàng & Voucher (Port 8082 - order_db)"]
        O1(["Xem sản phẩm xen kẽ đa shop, lọc giá 1.000đ–10.000đ & xem chi tiết (0 sao mặc định)"])
        O2(["Lưu sản phẩm Yêu thích & Lịch sử đã xem"])
        O3(["Thêm sản phẩm vào Giỏ hàng đa shop\n(Bắt buộc đăng nhập)"])
        O4(["Lưu & Sử dụng Voucher toàn sàn / Voucher shop còn hiệu lực / 5 mã ngày"])
        O5(["Đặt hàng Checkout đa gian hàng\n(Tách đơn DH-* theo từng shop)"])
        O6(["Tra giá & Tồn khả dụng thật từ wms-core"])
        O7(["Phân bổ giảm giá sàn theo tỷ trọng\n& Khóa @Version trừ lượt Voucher"])
        O8(["Tạo Phiếu xuất kho giữ chỗ (Sau commit)"])
        O9(["Xem đơn mua (/profile, /my-orders)"])
        O10(["Hủy đơn chưa xuất kho thực tế\n(Nhả tồn & Hoàn lượt Voucher)"])
        O11(["Tạo & Xóa/Hủy phát hành Voucher gian hàng\n(Xóa hẳn nếu chưa dùng / Hủy mềm nếu đã gắn đơn)"])
        O12(["Tạo / Ngừng Voucher toàn sàn & Sinh 5 voucher theo Thứ 2–CN"])
        O13(["Tự động hủy đơn online quá hạn 30 phút"])
    end

    Guest --> O1
    Buyer --> O1 & O2 & O3 & O4 & O5 & O9 & O10
    O5 -. "<<include>>" .-> O6
    O5 -. "<<include>>" .-> O7
    O5 -. "<<include>>" .-> O8
    O5 -. "<<extend>>" .-> O4
    Seller --> O11
    Admin --> O12
    Job --> O13
    O13 -. "<<include>>" .-> O10
```

---

## 4. USE CASE PHÂN HỆ 3: VÍ CTUT PAY, CHUYỂN KHOẢN VIETQR, P2P & WEBHOOK (`payment-service`)

```mermaid
flowchart LR
    User(["Người dùng\n(CUSTOMER / STORE_OWNER)"])
    Admin(["Quản trị viên\n(ADMIN)"])
    BankHook(["SePay / Casso V2 / MacroDroid\n(Ngrok Tunnel)"])
    MoMo(["Cổng MoMo V2"])

    subgraph SUB_PAY["Phân hệ Chuyển tiền, Ví CTUT Pay & Webhook (Port 8085 - payment_db)"]
        P1(["Xem số dư Ví thật & 3 biến động gần nhất"])
        P2(["Xem toàn bộ Sổ cái ví & Lọc tìm kiếm (/wallet-history)"])
        P3(["Tạo lệnh nạp tiền (1.000 - 100.000.000 đ)"])
        P4(["Sinh ảnh QR miễn phí qua img.vietqr.io\n(Nội dung DOAN NAPxxxxxxxx)"])
        P5(["Polling trạng thái nạp / thanh toán mỗi 2 giây"])
        P6(["Tra cứu họ tên người nhận P2P (/wallet/recipient)"])
        P7(["Chuyển tiền P2P nguyên tử\n(Ghi cặp CK-OUT / CK-IN)"])
        P8(["Thanh toán đơn hàng bằng Ví CTUT Pay\n(Ghi TT-xxxxxxxx & Đổi PAID)"])
        P9(["Thanh toán đơn hàng trực tiếp bằng VietQR"])
        P10(["Thanh toán qua Cổng MoMo & Nộp TxHash Crypto"])
        P11(["Xử lý Bank Webhook (/payments/bank-webhook)\nXác thực Secret & Tách tiền vào (+)"])
        P12(["Xử lý MoMo IPN (Kiểm tra chữ ký HMAC-SHA256)"])
        P13(["Admin duyệt / từ chối nạp ví & xác minh Crypto (/payments)"])
    end

    User --> P1 & P2 & P3 & P6 & P7 & P8 & P9 & P10
    P1 -. "<<extend>>" .-> P2
    P3 -. "<<include>>" .-> P4
    P3 -. "<<include>>" .-> P5
    P9 -. "<<include>>" .-> P4
    P9 -. "<<include>>" .-> P5
    P7 -. "<<include>>" .-> P6
    BankHook --> P11
    MoMo --> P12
    Admin --> P13
```

---

## 5. USE CASE PHÂN HỆ 4: KÊNH NGƯỜI BÁN & HỢP ĐỒNG CUNG ỨNG B2B 7 BƯỚC (`wms-core-service`)

```mermaid
flowchart LR
    Seller(["Chủ cửa hàng\n(STORE_OWNER)"])
    Admin(["Quản trị viên\n(ADMIN)"])
    Manager(["Thủ kho\n(THUKHO / WAREHOUSE_MANAGER)"])
    Staff(["Nhân viên kho\n(NVKHO / WAREHOUSE_STAFF)"])
    Shipper(["Đơn vị vận chuyển\n(SHIPPER / CARRIER)"])

    subgraph SUB_SELLER["Phân hệ Kênh Người Bán & Hợp đồng B2B (Port 8081 - wms_core_db)"]
        S1(["Cập nhật thông tin & ảnh bìa/avatar Gian hàng"])
        S2(["Bước 1: Lập yêu cầu HĐ B2B (lọc loại/NCC, giá sỉ +1%–5%, tự duyệt V1)"])
        S3(["(API dự phòng) Admin duyệt yêu cầu V1"])
        S4(["Bước 3: Chủ shop ký số điện tử PIN (sinh DS-SHA256, tự duyệt V2)"])
        S5(["(API dự phòng) Admin duyệt chuyển qua Kho Tổng"])
        S6(["Bước 5: Thủ kho duyệt xuống cho NV lên đơn\n(Chặn NVKHO duyệt thay)"])
        S7(["Bước 6: Xuất hàng Kho Tổng tại /actual-exports\n(NV kho hoặc Thủ kho xuất kho)"])
        S7B(["Cầu nối ĐVVC (:5176): Xác nhận nhận từ Kho Tổng\n→ Đang giao → Giao thành công (DA_GIAO_THANH_CONG)"])
        S8(["Bước 7: Chủ shop xác nhận đã nhận hàng\n(Trạng thái Đã Nhận • Cộng tồn kho shop + Ghi Thẻ kho)"])
        S9(["Từ chối / Rút hợp đồng trước bước 6"])
        S10(["Định giá bán lẻ, nhiều ảnh, thông số kỹ thuật & Bật đăng bán"])
        S11(["Tiếp nhận đơn shop (CONFIRMED)"])
        S12(["Bàn giao ĐVVC & Hoàn tất đơn\n(Kiểm tra WMS đã xuất kho HOÀN THÀNH)"])
    end

    Seller --> S1 & S2 & S4 & S8 & S9 & S10 & S11 & S12
    Admin --> S3 & S5 & S6 & S7 & S7B & S9
    Manager --> S6 & S7 & S9
    Staff --> S7 & S9
    Shipper --> S7B
```

---

## 6. USE CASE PHÂN HỆ 5: KHO TỔNG WMS, THẺ KHO & BÁO CÁO TÀI CHÍNH (`wms-core-service`)

```mermaid
flowchart LR
    Staff(["Nhân viên kho\n(NVKHO)"])
    Manager(["Thủ kho\n(THUKHO)"])
    Admin(["Quản trị viên\n(ADMIN)"])

    subgraph SUB_WMS["Phân hệ Kho Tổng WMS & Tài chính (Port 8081 - wms_core_db)"]
        W1(["Quản lý Danh mục, Sản phẩm (SKU), NCC, ĐVVC & Kho"])
        W2(["Lập phiếu nhập hàng từ NCC\n(Khóa cứng vào Kho Tổng)"])
        W3(["Duyệt & Xác nhận nhập kho thực tế\n(Cộng tồn + Ghi Thẻ kho)"])
        W4(["Duyệt phiếu xuất bán lẻ & xuất cung ứng"])
        W5(["Xác nhận xuất kho thực tế\n(Trừ thực tế, tăng Đã bán, ghi Thẻ kho)"])
        W6(["Điều chỉnh kiểm kê nội bộ / Hoàn trả\n(POST /inventory/add)"])
        W7(["Tra cứu Thẻ kho & Cảnh báo tồn tối thiểu"])
        W8(["Xem Báo cáo Tài chính tách luồng B2B & GMV Shop"])
        W9(["Xem Báo cáo Chiến lược & Top 5 sản phẩm B2B"])
    end

    Staff --> W1 & W2 & W5 & W6 & W7
    Manager --> W1 & W2 & W3 & W4 & W5 & W6 & W7
    Admin --> W1 & W3 & W4 & W8 & W9
```

---

## 7. USE CASE PHÂN HỆ 6: BÌNH LUẬN HỎI ĐÁP, ĐÁNH GIÁ & CHAT SHOP (`interaction-service`)

```mermaid
flowchart LR
    Guest(["Khách vãng lai"])
    User(["Người dùng đã đăng nhập\n(CUSTOMER / STORE_OWNER)"])
    Seller(["Chủ cửa hàng"])
    OrderSvc(["order-service\n(GET /orders/purchased)"])

    subgraph SUB_INTER["Phân hệ Tương tác & Chat Shop (Port 8083 - inter_db)"]
        I1(["Xem bình luận & đánh giá theo Sản phẩm / Shop\n(Hiển thị 0 sao nếu chưa có đánh giá)"])
        I2(["Gửi bình luận hỏi đáp mới"])
        I3(["Trả lời bình luận (Cây cha-con parent_id)"])
        I4(["Gửi đánh giá 1-5 sao"])
        I5(["Xác minh nhãn Đã mua hàng (da_mua_hang)"])
        I6(["Chat 2 chiều Khách hàng & Chủ cửa hàng (tin_nhan_chat)"])
    end

    Guest --> I1
    User --> I2 & I3 & I4 & I6
    Seller --> I3 & I6
    I4 -. "<<include>>" .-> I5
    I5 --> OrderSvc
```

---

## 8. USE CASE PHÂN HỆ 7: CẦU NỐI ĐƠN VỊ VẬN CHUYỂN (`shipping_frontend :5176`)

```mermaid
flowchart LR
    Shipper(["Đơn vị vận chuyển\n(SHIPPER / CARRIER)"])
    Admin(["Quản trị viên\n(ADMIN)"])
    WMS(["wms-core-service (:8081)\n/supply-contracts/carrier"])
    OrderSvc(["order-service (:8082)\n/orders/carrier"])

    subgraph SUB_SHIP["Phân hệ Điều Phối Đơn Vị Vận Chuyển (Port 5176)"]
        SH1(["Đăng nhập cổng vận chuyển (JWT role SHIPPER / ADMIN)"])
        SH2(["Xem tổng quan vận đơn 2 luồng\n(B2B Kho Tổng → Shop & Bán lẻ Shop → Khách)"])
        SH3(["Bước 1: Xác nhận đã lấy hàng từ Kho Tổng / Chủ Shop\n(CONFIRM_PICKUP → DA_NHAN_TU_KHO / PICKED_UP)"])
        SH4(["Bước 2: Bắt đầu giao hàng tới điểm nhận\n(START_DELIVERY → DANG_GIAO / DELIVERING)"])
        SH5(["Bước 3: Xác nhận giao hàng thành công\n(CONFIRM_DELIVERED → DA_GIAO_THANH_CONG / DELIVERED)"])
        SH6(["Ghi dấu vết minh bạch người xác nhận & mốc thời gian\n(van_chuyen_nguoi_xac_nhan, *_ngay)"])
    end

    Shipper --> SH1 & SH2 & SH3 & SH4 & SH5
    Admin --> SH1 & SH2 & SH3 & SH4 & SH5
    SH3 -. "<<include>>" .-> SH6
    SH4 -. "<<include>>" .-> SH6
    SH5 -. "<<include>>" .-> SH6
    SH2 --> WMS & OrderSvc
    SH6 --> WMS & OrderSvc
```
