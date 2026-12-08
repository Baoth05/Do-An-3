# KIẾN TRÚC & LOGIC HỆ THỐNG CHUYỂN TIỀN, VÍ CTUT PAY & VIETQR WEBHOOK

> **Thuộc hệ thống:** CTUT Gear — Kho vận 2 tầng & Sàn TMĐT đa gian hàng (`DA-TMDT-04`)  
> **Phân hệ chính:** `payment-service` (Port `8085`, DB: `payment_db`) ↔ `api-gateway` (`8080`) ↔ `order-service` (`8082`) ↔ `identity-service` (`8084`)  
> **Cập nhật theo mã nguồn:** 30/11/2026  
> **Tài liệu liên quan:** [LOGIC_HE_THONG_DO_AN_3.md](LOGIC_HE_THONG_DO_AN_3.md) · [TAI_LIEU_TICH_HOP_KIEN_TRUC_CSDL_HE_THONG.md](TAI_LIEU_TICH_HOP_KIEN_TRUC_CSDL_HE_THONG.md)

---

## MỤC LỤC
1. [Tổng Quan Kiến Trúc Chuyển Tiền & Thanh Toán](#1-tổng-quan-kiến-trúc-chuyển-tiền--thanh-toán)
2. [Cơ Chế Sinh Mã VietQR Miễn Phí & Quy Ước Mã Đối Soát](#2-cơ-chế-sinh-mã-vietqr-miễn-phí--quy-ước-mã-đối-soát)
3. [Luồng Nạp Tiền Thật Vào Ví CTUT Pay & Polling Thời Gian Thực](#3-luồng-nạp-tiền-thật-vào-ví-ctut-pay--polling-thời-gian-thực)
4. [Luồng Thanh Toán Đơn Hàng Đa Kênh (VietQR, Ví CTUT Pay, MoMo, Crypto, COD)](#4-luồng-thanh-toán-đơn-hàng-đa-kênh-vietqr-ví-ctut-pay-momo-crypto-cod)
5. [Luồng Chuyển Tiền Nội Bộ P2P Giữa Hai Tài Khoản Ví](#5-luồng-chuyển-tiền-nội-bộ-p2p-giữa-hai-tài-khoản-ví)
6. [Kiến Trúc Webhook Hợp Nhất (SePay, Casso V2 & MacroDroid Android)](#6-kiến-trúc-webhook-hợp-nhất-sepay-casso-v2--macrodroid-android)
7. [Bảo Mật, Khóa Lạc Quan & Idempotency](#7-bảo-mật-khóa-lạc-quan--idempotency)
8. [Cấu Trúc Dữ Liệu Dòng Tiền (`payment_db`) & Danh Mục API](#8-cấu-trúc-dữ-liệu-dòng-tiền-payment_db--danh-mục-api)
9. [Cấu Hình Ngrok & Kết Nối Chuyển Khoản Thật](#9-cấu-hình-ngrok--kết-nối-chuyển-khoản-thật)

---

## 1. TỔNG QUAN KIẾN TRÚC CHUYỂN TIỀN & THANH TOÁN

Phân hệ tiền tệ của hệ thống CTUT Gear được tập trung tại **`payment-service` (port `8085`)** với cơ sở dữ liệu riêng **`payment_db`**, phục vụ 4 nghiệp vụ cốt lõi:

1. **Nạp tiền thật vào Ví CTUT Pay (`NAP_TIEN`):** Người dùng tạo yêu cầu nạp tối thiểu `1.000 đ` (tối đa `100.000.000 đ`), quét mã VietQR hoặc MoMo chuyển khoản thật vào tài khoản thụ hưởng cấu hình trên server. Hệ thống tự động cộng số dư khi nhận Webhook hợp lệ (hoặc qua màn hình Admin đối soát thủ công tại `/payments`).
2. **Chuyển tiền nội bộ P2P (`CHUYEN_DI` / `NHAN_TIEN`):** Người dùng tra cứu trước họ tên người nhận theo tên tài khoản, sau đó chuyển tiền nguyên tử (atomic) từ ví mình sang ví người nhận.
3. **Thanh toán đơn hàng (`CTUT_PAY`, `VIETQR`, `MOMO`, `CRYPTO`, `COD`):** Hỗ trợ thanh toán gộp một phiên checkout nhiều gian hàng (`CHECKOUT-xxxxxxxx`) hoặc một đơn lẻ (`DH-xxxxxxxx`), giá luôn do server lấy từ `order-service` (Zero Client Trust).
4. **Theo dõi biến động thời gian thực (Polling + Webhook):** Cổng `POST /payments/bank-webhook` tiếp nhận biến động số dư từ **SePay**, **Casso V2** hoặc **MacroDroid (thông báo VCB Digibank / MoMo trên Android)** qua **Ngrok Tunnel**, đồng thời frontend tự polling mỗi **2 giây** để thông báo và cập nhật số dư ngay khi tiền vào.

```mermaid
flowchart LR
    UserApp["App Ngân hàng / MoMo\n(Người chuyển tiền thật)"] -->|Chuyển khoản kèm nội dung\nDOAN NAPxxxxxxxx / CHECKOUTxxxxxxxx| Bank["Tài khoản thụ hưởng\nVCB 1040414143 / MoMo"]
    Bank -->|Biến động số dư / Thông báo OTT| HookSrc["Nguồn Webhook\n(SePay / Casso V2 / MacroDroid)"]
    HookSrc -->|HTTPS POST + Secret| Ngrok["Ngrok Tunnel\nhttps://...ngrok-free.dev"]
    Ngrok -->|http://localhost:8080| GW["API Gateway :8080\n(AuthenticationFilter public route)"]
    GW -->|X-Internal-Secret| PayCtrl["PaymentController :8085\nPOST /payments/bank-webhook"]
    PayCtrl --> WalletSvc["WalletService\n1. Verify Secret (constant-time)\n2. Parse SePay/Casso/VCB Text\n3. Match NAP / CHECKOUT / DH"]
    WalletSvc -->|NAP hợp lệ| DB1[("payment_db\nvi_dien_tu (@Version)\ngiao_dich_vi -> COMPLETED")]
    WalletSvc -->|CHECKOUT / DH hợp lệ| DB2[("payment_db\ngiao_dich_momo -> SUCCESS")]
    WalletSvc -->|OrderClient SYSTEM| OrderSvc["order-service :8082\nCập nhật ĐÃ THANH TOÁN (CONFIRMED)"]
    Web["ecommerce-frontend :5173\n(Polling mỗi 2s)"] -->|GET /payments/wallet/topup/{ma}\nhoặc /payments/status/{id}| GW
```

---

## 2. CƠ CHẾ SINH MÃ VIETQR MIỄN PHÍ & QUY ƯỚC MÃ ĐỐI SOÁT

### 2.1. Thông số tài khoản thụ hưởng (`MomoConfig` / `application.yaml`)

Thông tin tài khoản nhận tiền không gắn cứng trong code giao diện mà được đọc từ `payment-service/src/main/resources/application.yaml` (override bằng biến môi trường `.env`):

| Biến môi trường | Thuộc tính YAML | Giá trị mặc định | Vai trò |
|---|---|---|---|
| `BANK_BIN` | `bank.bin` | `970436` | Mã BIN ngân hàng theo chuẩn Napas (Vietcombank = `970436`) |
| `BANK_NAME` | `bank.name` | `Vietcombank (VCB)` | Tên hiển thị ngân hàng thụ hưởng |
| `BANK_ACCOUNT_NUMBER` | `bank.account-number` | `1040414143` | Số tài khoản nhận tiền VietQR |
| `BANK_ACCOUNT_NAME` | `bank.account-name` | `TRUONG HOANG BAO` | Tên chủ tài khoản thụ hưởng |
| `BANK_QR_TEMPLATE` | `bank.qr-template` | `compact2` | Mẫu hiển thị ảnh QR của `img.vietqr.io` |
| `BANK_WEBHOOK_SECRET` | `bank.webhook-secret` | `ctut-bank-webhook-secret-change-me` | Khóa bí mật xác thực mọi request gửi về `/payments/bank-webhook` |
| `MOMO_ACCOUNT_NUMBER` | `momo.account-number` | `0971694448` | Số ví MoMo thụ hưởng dự phòng / hiển thị |
| `MOMO_ACCOUNT_NAME` | `momo.account-name` | `Trương Hoàng Bảo` | Tên chủ ví MoMo thụ hưởng |

### 2.2. Công thức sinh ảnh QR động miễn phí (`MomoGatewayHelper.buildVietQrUrl`)

`MomoGatewayHelper` ghép trực tiếp URL ảnh QR theo chuẩn công khai của `img.vietqr.io` (không cần API key trả phí):

```text
https://img.vietqr.io/image/{bankBin}-{bankAcc}-{template}.png?amount={amount}&addInfo={URL_ENCODE(transferMemo)}&accountName={URL_ENCODE(bankOwner)}
```

- Khi gọi `POST /payments/wallet/topup` với `phuongThuc = "BANK_QR"`, hệ thống dùng thẳng `buildVietQrUrl(amount, "DOAN " + maGiaoDich)`.
- Khi gọi `POST /payments/wallet/topup` với `phuongThuc = "MOMO"` hoặc `POST /payments/create` (`MOMO`), `MomoGatewayHelper.createLinks(...)` ký HMAC-SHA256 gửi MoMo Gateway V2; nếu Sandbox offline/lỗi mạng thì tự fallback sang `buildVietQrUrl(...)` để người dùng vẫn quét được QR bình thường.

### 2.3. Quy ước mã đối soát tự động (Chống mất ký tự `-` ở App Ngân Hàng)

Một số ứng dụng ngân hàng khi tự động lọc nội dung chuyển khoản thường bỏ dấu gạch ngang `-`. Do đó:
- **Mã lệnh nạp ví mới (`WalletService.createTopUp`):** sinh dạng **không gạch ngang** `NAP` + 8 ký tự hex viết hoa (`NAPXXXXXXXX`), nội dung chuyển khoản chuẩn là `DOAN NAPXXXXXXXX`.
- **Nội dung chuyển khoản đơn hàng (`PaymentService.createPayment` với `VIETQR`):** loại bỏ dấu `-` khỏi mã định danh để tạo `DOAN CHECKOUTXXXXXXXX` hoặc `DOAN DHXXXXXXXX`.
- **Biểu thức khớp phía Webhook (`WalletService`):**
  - `TOPUP_CODE_PATTERN = NAP-?[A-Z0-9]{8}` → tự tìm cả bản không dấu gạch (`NAPXXXXXXXX`) lẫn bản có dấu gạch (`NAP-XXXXXXXX`) trong CSDL (`findTopUpTransactionByToken`).
  - `ORDER_CODE_PATTERN = (CHECKOUT|DH)-?[A-Z0-9]{8}` → tự chuẩn hóa về `CHECKOUT-XXXXXXXX` hoặc `DH-XXXXXXXX` trước khi tìm trong `giao_dich_momo` (`findOrderGatewayTransaction`).

---

## 3. LUỒNG NẠP TIỀN THẬT VÀO VÍ CTUT PAY & POLLING THỜI GIAN THỰC

```mermaid
sequenceDiagram
    actor KH as Khách hàng / Chủ shop (:5173)
    participant PAY as payment-service (:8085)
    participant QR as img.vietqr.io
    actor ADM as Admin (:5174)
    participant WH as SePay / Casso / MacroDroid

    KH->>PAY: GET /payments/wallet
    PAY-->>KH: Tự khởi tạo vi_dien_tu (0 đ) nếu chưa có + cấu hình bank nhận + lịch sử

    KH->>PAY: POST /payments/wallet/topup { soTien: 2000, phuongThuc: "BANK_QR" }
    PAY->>PAY: Kiểm tra 1.000 <= soTien <= 100.000.000\nSinh maGiaoDich = NAPXXXXXXXX, memo = "DOAN NAPXXXXXXXX"
    PAY->>QR: Tạo link https://img.vietqr.io/image/970436-1040414143-compact2.png?...
    PAY-->>KH: WalletTransaction (trangThai=PENDING, qrCodeUrl, soDuTruoc/Sau giữ nguyên)

    loop Tự động mỗi 2 giây khi lệnh đang PENDING (CustomerProfile.jsx)
        KH->>PAY: GET /payments/wallet/topup/{maGiaoDich}
        PAY->>PAY: CurrentUser.requireSelfOrAdmin(tx.nguoiDungId)
        PAY-->>KH: Trả trạng thái mới nhất (PENDING | COMPLETED | REJECTED)
    end

    alt Nhánh A: Webhook tự động (1–3 giây sau chuyển khoản)
        WH->>PAY: POST /payments/bank-webhook (Secret hợp lệ + nội dung chứa NAPXXXXXXXX + số tiền >= 2000)
        PAY->>PAY: creditWalletForTopUp(): khóa @Version vi_dien_tu, cộng soDu, đổi trangThai=COMPLETED
        PAY-->>WH: 200 OK { type: "WALLET_TOPUP", trangThai: "COMPLETED", soDuMoi }
    else Nhánh B: MoMo IPN (khi phuongThuc = "MOMO")
        WH->>PAY: POST /payments/momo-ipn (HMAC-SHA256 hợp lệ, resultCode = 0)
        PAY->>PAY: PaymentService định tuyến WALLET_* -> WalletService.handleMomoTopUpIpn()
    else Nhánh C: Admin đối soát thủ công tại /payments
        ADM->>PAY: POST /payments/wallet/topup/{id}/confirm (hoặc /reject)
        PAY->>PAY: Kiểm tra ADMIN + PENDING -> cộng ví (hoặc đánh dấu REJECTED)
    end

    Note over KH: Lần polling kế tiếp nhận COMPLETED -> load lại số dư ví & hiện toast chúc mừng
```

**Các chốt kiểm soát nghiệp vụ khi nạp tiền (`WalletService`):**
- **Ngưỡng nạp (`MIN_TOPUP` / `MAX_TOPUP`):** tối thiểu `1.000 đ`, tối đa `100.000.000 đ`/lần.
- **Bảo vệ quyền xem trạng thái (`getTopUpStatus`):** chỉ chủ lệnh nạp hoặc `ADMIN` mới gọi được `GET /payments/wallet/topup/{maGiaoDich}` (`CurrentUser.requireSelfOrAdmin`), tránh người khác dò mã lệnh.
- **Số dư chỉ cộng khi xác thực thành công:** lúc tạo lệnh `NAP_TIEN`, `vi_dien_tu.so_du` không thay đổi (`soDuTruoc = soDuSau = soDu` hiện tại); chỉ hàm `creditWalletForTopUp` mới cộng số dư và ghi `soDuSau = soDuTruoc + soTien`.
- **Kiểm tra thiếu tiền:** nếu số tiền thực nhận từ Webhook nhỏ hơn `tx.getSoTien()`, hệ thống từ chối cộng ví và giữ lệnh chờ kiểm tra.

---

## 4. LUỒNG THANH TOÁN ĐƠN HÀNG ĐA KÊNH (`VIETQR`, `CTUT_PAY`, `MOMO`, `CRYPTO`, `COD`)

Tại trang `Checkout.jsx` (`POST /orders/checkout-multishop`), hệ thống sinh mã phiên checkout `CHECKOUT-xxxxxxxx` và tách đơn con `DH-xxxxxxxx` theo từng gian hàng. Sau đó tùy kênh thanh toán:

| Kênh (`phuongThuc`) | Endpoint xử lý | Cách tính tiền & Xác nhận | Đồng bộ sang `order-service` |
|---|---|---|---|
| **Ví CTUT Pay (`CTUT_PAY`)** | `POST /payments/wallet/pay-order` | `WalletService` gọi `OrderClient.findOrders(...)` lấy `tongThanhToan` thật từng đơn con, kiểm tra chính chủ (`requireSelfOrAdmin`), đơn chưa `PAID`/`CANCELLED`, đủ số dư → trừ `vi_dien_tu` (`@Version`), lưu bút toán `TT-XXXXXXXX` (`THANH_TOAN_DON`, `WALLET_ORDER`). | Gọi `PUT /orders/checkout-session/{id}/payment-status` → `ĐÃ THANH TOÁN` (`CONFIRMED`) ngay lập tức. |
| **VietQR (`VIETQR`)** | `POST /payments/create` (`phuongThuc="VIETQR"`) | `PaymentService` tính tổng đơn chưa thanh toán từ `order-service`, tạo `GiaoDichMoMo` (`VQR...`, `thongTinDonHang = "DOAN CHECKOUT..."`), trả `qrCodeUrl` (`img.vietqr.io`). `Checkout.jsx` polling `GET /payments/status/{maGiaoDichGoc}` mỗi **2 giây**. | Khi Webhook ngân hàng khớp `CHECKOUT`/`DH` + đủ số tiền → `GiaoDichMoMo.trangThai = "SUCCESS"` → `orderClient.syncPaymentStatus(..., "ĐÃ THANH TOÁN")`. |
| **MoMo (`MOMO`)** | `POST /payments/create` (`phuongThuc="MOMO"`) | Gọi MoMo API V2 (ký HMAC-SHA256); fallback VietQR nếu gateway offline. Xác nhận qua `POST /payments/momo-ipn` (kiểm tra chữ ký HMAC + `partnerCode` + số tiền). | `resultCode = 0` → `ĐÃ THANH TOÁN` (`CONFIRMED`); thất bại → rollback hủy đơn. |
| **Crypto (`CRYPTO`)** | `POST /payments/crypto/submit` | Kiểm tra định dạng TxHash `^0x[0-9a-fA-F]{64}$` & chống dùng lại (`tx_hash` unique), chuyển đơn sang `CHỜ XÁC MINH`. | Admin kiểm tra explorer tại `/payments` → `confirm` (`ĐÃ THANH TOÁN`) hoặc `reject` (rollback hủy đơn). |
| **COD (`COD`)** | Không gọi `payment-service` khi đặt | Tạo đơn `PENDING` + `UNPAID`. | Tự chuyển `PAID` khi chủ shop hoặc ĐVVC (`shipping_frontend` `CONFIRM_DELIVERED`) xác nhận giao thành công (`COMPLETED`) sau bước xuất kho WMS. |

> **Cơ chế chống treo tồn kho (`PaymentTimeoutJob`):** các đơn thanh toán online (`MOMO`, `VIETQR`, `CRYPTO`, `CTUT_PAY` chưa hoàn tất; trừ đơn `CHỜ XÁC MINH`) nếu quá **`30` phút** (`ORDER_PAYMENT_TIMEOUT_MINUTES`) vẫn chưa thanh toán sẽ bị job `@Scheduled` (chạy mỗi 5 phút) hủy sang `CANCELLED_PAYMENT_FAILED`, gọi WMS hủy phiếu xuất giữ chỗ và hoàn lượt voucher.

---

## 5. LUỒNG CHUYỂN TIỀN NỘI BỘ P2P GIỮA HAI TÀI KHOẢN VÍ

Nghiệp vụ chuyển tiền trực tiếp giữa hai tài khoản CTUT Pay (ví dụ khách hàng chuyển cho bạn bè hoặc giữa hai tài khoản trên sàn) diễn ra theo 2 bước:

1. **Tra cứu xác minh người nhận (`GET /payments/wallet/recipient?taiKhoan=...`):**
   - `CustomerProfile.jsx` tự động gọi API sau khi người gửi nhập tên tài khoản nhận.
   - `WalletService.previewRecipient` gọi nội bộ `IdentityClient.findByAccount(taiKhoan)` sang `identity-service` (`GET /auth/profile/{taiKhoan}` với `X-Internal-Secret`) để trả về `id`, `taiKhoan`, `hoTen`, `trangThai`, giúp người gửi nhìn thấy đúng **Họ và tên** trước khi bấm chuyển.
2. **Thực hiện chuyển tiền nguyên tử (`POST /payments/wallet/transfer`):**
   - Kiểm tra `soTien >= 1.000 đ` (`MIN_TRANSFER`).
   - Xác minh tài khoản nhận tồn tại, không bị khóa (`trangThai != false`), và khác `senderId` (chặn tự chuyển cho chính mình).
   - Lấy/tạo ví người gửi và ví người nhận (`getOrCreateWallet`). Kiểm tra `senderWallet.soDu >= soTien`.
   - Trong cùng một `@Transactional`:
     - Trừ `senderWallet.soDu` (`@Version` chống race condition khi bấm chuyển liên tiếp nhiều lần).
     - Cộng `recipientWallet.soDu` (`@Version`).
     - Sinh mã tham chiếu chung `CK-XXXXXXXX` và ghi **2 dòng sổ cái đối ứng** vào bảng `giao_dich_vi`:
       - Dòng bên gửi: `maGiaoDich = CK-XXXXXXXX-OUT`, `loaiGiaoDich = CHUYEN_DI`, `doiTacId = recipient.id`, `soDuTruoc` / `soDuSau`, `trangThai = COMPLETED`.
       - Dòng bên nhận: `maGiaoDich = CK-XXXXXXXX-IN`, `loaiGiaoDich = NHAN_TIEN`, `doiTacId = senderId`, `soDuTruoc` / `soDuSau`, `trangThai = COMPLETED`.

---

## 6. KIẾN TRÚC WEBHOOK HỢP NHẤT (SEPAY, CASSO V2 & MACRODROID ANDROID)

Endpoint công khai duy nhất tiếp nhận biến động số dư ngân hàng: **`POST /payments/bank-webhook`** (`PaymentController.handleBankWebhook` → `WalletService.handleBankWebhook`).

### 6.1. Chuẩn hóa đa định dạng đầu vào (`PaymentController.parseWebhookPayload`)

Để tương thích cùng lúc dịch vụ Webhook chuyên dụng (SePay, Casso V2) và app tự động trên điện thoại (MacroDroid), `PaymentController` tiếp nhận linh hoạt **3 kiểu payload**:

| Nguồn gửi | Header xác thực | Kiểu Body / Tham số | Cách `PaymentController` & `WalletService` xử lý |
|---|---|---|---|
| **SePay** | `Authorization: Apikey <secret>` | JSON object (`transferType: "in"\|"out"`, `transferAmount`, `content`, `description`, `id`) | Parse JSON trực tiếp. Chỉ xử lý khi `transferType = "in"` (hoặc `null`) và `transferAmount > 0`. |
| **Casso V2** | `secure-token: <secret>` | JSON `{ "error": 0, "data": [ { "id", "description", "amount" } ] }` | Duyệt từng phần tử `CassoItem` trong mảng `data[]`, gọi `processIncomingBankTransfer(...)` cho từng giao dịch. |
| **MacroDroid / SMS Forwarder** | Header `Authorization: Apikey <secret>` / `X-Webhook-Secret: <secret>` **hoặc** Query/Form param `secret=<secret>` | **Query Parameters / Form (`application/x-www-form-urlencoded`)**, **JSON** (tự làm sạch ký tự xuống dòng `\r`/`\n` thô), hoặc **`text/plain`** qua các trường `title`, `notificationText`, `rawText`, `message`, `text` | Gộp các trường văn bản bằng `resolveWebhookText(payload)`. Nếu không có trường số `transferAmount`/`amount`, tự phân tích chuỗi thông báo tiếng Việt. |

### 6.2. Thuật toán bóc tách thông báo VCB Digibank / MoMo (`WalletService`)

Khi nhận chuỗi thông báo thô (không có `transferAmount` dạng số), `WalletService` xử lý theo thứ tự ưu tiên chặt chẽ để không nhận nhầm tiền ra hoặc số dư sau (`SD`) thành tiền nạp:

1. **Loại bỏ giao dịch tiền ra (`isOutgoingNotification`):**
   - Khớp dấu trừ trước số tiền (`-\s*[0-9][0-9.,]*\s*(?:VND|VNĐ|Đ|D\b)`) **hoặc** động từ chi tiêu (`đã chuyển`, `chuyển tiền thành công`, `thanh toán cho`, `bị trừ`, `rút tiền` không kèm dấu hiệu tiền vào) → gán `transferType = "out"` → trả về `200 OK` (`ignored: true`) mà không cộng tiền.
2. **Trích xuất số tiền nhận (`extractIncomingAmountFromText`):**
   - Ưu tiên 1 (`PLUS_AMOUNT_PATTERN`): số đi sau dấu `+` và kèm đơn vị tiền tệ (`+2,000 VND`, `+ 10.000đ`).
   - Ưu tiên 2 (`VERB_AMOUNT_PATTERN`): số đi sau động từ nhận tiền (`nhận được 2.000đ`, `cộng 10,000 VND`, `tăng thêm 5.000 VNĐ`).
   - Ưu tiên 3 (`PLUS_NUMBER_PATTERN`): `+2,000` / `+10.000` (tối thiểu 3 chữ số).
   - Chuẩn hóa số (`parseVietnameseAmount`): cắt hậu tố `.00`/`,00` ở cuối nếu có, bỏ dấu phân tách hàng nghìn `.` và `,` → chuyển thành `BigDecimal`. *(Vì dùng `matcher.find()` lấy kết quả đầu tiên nên số tiền biến động `+2,000 VND` luôn được lấy trước phần `Số dư / SD` đứng phía sau).*
3. **Khớp mã giao dịch (`processIncomingBankTransfer`):**
   - Tìm `TOPUP_CODE_PATTERN` (`NAP-?[A-Z0-9]{8}`) → cộng ví CTUT Pay.
   - Nếu không phải lệnh nạp, tìm `ORDER_CODE_PATTERN` (`(CHECKOUT|DH)-?[A-Z0-9]{8}`) → xác nhận thanh toán đơn hàng.
   - Nếu thông báo không chứa mã nào (tin chuyển khoản cá nhân khác / tin quảng cáo) → trả `200 OK` với `ignored: true` để SePay/Casso/MacroDroid không báo lỗi retry.

---

## 7. BẢO MẬT, KHÓA LẠC QUAN & IDEMPOTENCY

1. **Whitelist có kiểm soát tại Gateway (`AuthenticationFilter`):** chỉ cho phép đi qua không cần JWT đối với `POST /payments/momo-ipn` và `POST /payments/bank-webhook`; Gateway vẫn lọc đường dẫn bất thường (`//`, `..`, `%2e`, `%2f`, `;`), xóa toàn bộ header `X-User-*` giả mạo và gắn `X-Internal-Secret` nội bộ.
2. **Xác thực Webhook hằng thời gian:** `WalletService.handleBankWebhook` so sánh khóa bí mật bằng `MessageDigest.isEqual(...)` (chống timing attack), trả `403 Forbidden` nếu thiếu hoặc sai `BANK_WEBHOOK_SECRET`.
3. **Khóa lạc quan `@Version` trên `vi_dien_tu`:** ngăn lỗi mất cập nhật (lost update) hoặc chi tiêu âm ví khi người dùng bấm chuyển tiền/thanh toán nhiều request đồng thời.
4. **Tính bất biến (Idempotency):**
   - Nạp ví (`handleBankWebhook` & `handleMomoTopUpIpn`): nếu `WalletTransaction.trangThai` khác `PENDING` thì bỏ qua an toàn, trả `alreadyProcessed: true`.
   - Thanh toán đơn (`handleBankWebhook` & `processIpn`): nếu `GiaoDichMoMo.trangThai` đã là `SUCCESS` thì bỏ qua lặp lại.
   - Thanh toán đơn bằng ví (`payOrderWithWallet`): chặn thanh toán lại nếu đơn đã thuộc `PAID_STATUSES` (`ĐÃ THANH TOÁN`, `PAID`, `SUCCESS`).
5. **Toàn vẹn giao dịch (`@Transactional`):** toàn bộ thao tác trừ/cộng ví + ghi sổ cái `giao_dich_vi` chạy trong một transaction; nếu có lỗi (ví gửi không đủ tiền, tài khoản nhận bị khóa, sai số tiền...) toàn bộ thay đổi bị rollback.

---

## 8. CẤU TRÚC DỮ LIỆU DÒNG TIỀN (`payment_db`) & DANH MỤC API

### 8.1. Các bảng chính trong `payment_db`

| Bảng | Entity Java | Vai trò trong luồng chuyển tiền | Trường khóa / Trạng thái chính |
|---|---|---|---|
| `vi_dien_tu` | `Wallet` | Lưu số dư tiền thật của từng người dùng (`nguoi_dung_id` unique) | `so_du` (`DECIMAL(19,2)`), `trang_thai = ACTIVE`, `@Version` |
| `giao_dich_vi` | `WalletTransaction` | Sổ cái mọi biến động nạp/chuyển/nhận/trả đơn | `ma_giao_dich` (`NAP...`, `CK-...-OUT`, `CK-...-IN`, `TT-...`), `loai_giao_dich`, `phuong_thuc`, `so_du_truoc`, `so_du_sau`, `trang_thai` (`PENDING\|COMPLETED\|REJECTED\|FAILED`) |
| `giao_dich_momo` | `GiaoDichMoMo` | Lưu giao dịch thanh toán đơn qua `MOMO` / `VIETQR` và lệnh nạp `MOMO_WALLET_TOPUP` | `momo_order_id` unique (`MOMO...`, `VQR...`, `WALLET_...`), `don_hang_id`, `ma_giao_dich_goc`, `qr_code_url`, `trang_thai` (`PENDING\|SUCCESS\|FAILED\|...`) |
| `giao_dich_crypto` | `GiaoDichCrypto` | Giao dịch chuyển khoản on-chain chờ Admin đối soát | `tx_hash` unique (`^0x[0-9a-fA-F]{64}$`), `trang_thai_giao_dich` |

### 8.2. Danh mục API chuyển tiền & ví (`payment-service` qua Gateway `:8080`)

| Method | Endpoint | Controller | Quyền (Gateway + Service) | Mô tả |
|---|---|---|---|---|
| `GET` | `/payments/wallet` | `WalletController` | `CUSTOMER` / `STORE_OWNER` / `ADMIN` | Lấy (hoặc tự khởi tạo `0 đ`) ví thật + thông tin ngân hàng nhận + lịch sử `giao_dich_vi` |
| `POST` | `/payments/wallet/topup` | `WalletController` | `CUSTOMER` / `STORE_OWNER` / `ADMIN` | Tạo lệnh nạp `BANK_QR` (VietQR) hoặc `MOMO`, sinh mã `NAPXXXXXXXX` |
| `GET` | `/payments/wallet/topup/{maGiaoDich}` | `WalletController` | Chính chủ lệnh / `ADMIN` | Polling trạng thái lệnh nạp theo thời gian thực |
| `GET` | `/payments/wallet/recipient?taiKhoan=` | `WalletController` | Đăng nhập (Mua sắm / `ADMIN`) | Tra cứu họ tên & trạng thái tài khoản người nhận P2P trước khi chuyển |
| `POST` | `/payments/wallet/transfer` | `WalletController` | Đăng nhập (Mua sắm / `ADMIN`) | Chuyển tiền P2P giữa 2 ví trong cùng transaction |
| `POST` | `/payments/wallet/pay-order` | `WalletController` | Chính chủ đơn / `ADMIN` | Thanh toán đơn hàng / phiên checkout bằng số dư Ví CTUT Pay |
| `GET` | `/payments/wallet/topups` | `WalletController` | Chỉ `ADMIN` | Danh sách toàn bộ lệnh nạp ví trên hệ thống |
| `POST` | `/payments/wallet/topup/{id}/confirm` | `WalletController` | Chỉ `ADMIN` | Admin duyệt thủ công cộng tiền vào ví |
| `POST` | `/payments/wallet/topup/{id}/reject` | `WalletController` | Chỉ `ADMIN` | Admin từ chối lệnh nạp ví đang `PENDING` |
| `POST` | `/payments/create` | `PaymentController` | Chính chủ đơn / `ADMIN` | Tạo giao dịch `MOMO` hoặc `VIETQR` cho đơn hàng / phiên checkout |
| `GET` | `/payments/status/{donHangId}` | `PaymentController` | Chính chủ / `ADMIN` | Polling trạng thái thanh toán `VIETQR` / `MOMO` của đơn hàng |
| `POST` | `/payments/momo-ipn` | `PaymentController` | Public (chữ ký HMAC-SHA256) | Webhook từ MoMo cho đơn hàng và `WALLET_*` |
| `POST` | `/payments/bank-webhook` | `PaymentController` | Public (`BANK_WEBHOOK_SECRET`) | Webhook hợp nhất nhận biến động số dư từ SePay, Casso V2 và MacroDroid |

---

## 9. CẤU HÌNH NGROK & KẾT NỐI CHUYỂN KHOẢN THẬT

### 9.1. Mở đường dẫn Public qua Ngrok
1. Gắn authtoken (1 lần): `ngrok config add-authtoken <NGROK_AUTHTOKEN>`
2. Mở tunnel trỏ về API Gateway cổng `8080`:
   ```powershell
   ngrok http 8080
   ```
3. Lấy domain `https://<domain-ngrok>` (theo dõi log request trực tiếp tại `http://127.0.0.1:4040`).

### 9.2. Các kênh đẩy biến động số dư hỗ trợ

- **Kênh 1 — SePay (`https://my.sepay.vn` — khuyên dùng cho MB, BIDV, ACB, TPBank, VPBank, OCB...):**
  - **Webhook URL:** `https://<domain-ngrok>/payments/bank-webhook`
  - **Loại giao dịch:** `Có tiền vào` · **Định dạng:** `JSON`
  - **Bảo mật:** `API Key` → `ctut-bank-webhook-secret-change-me` (gửi header `Authorization: Apikey ...`).
- **Kênh 2 — Casso Flow (`https://flow.casso.vn`):**
  - **Webhook URL (V2):** `https://<domain-ngrok>/payments/bank-webhook`
  - **Secure Token:** `ctut-bank-webhook-secret-change-me` (gửi header `secure-token: ...`).
- **Kênh 3 — MacroDroid trên Android (chỉ cần app VCB Digibank / MoMo có thông báo OTT, không cần mật khẩu ngân hàng):**
  - **Trình kích hoạt:** *Thông báo đã nhận* → chọn ứng dụng `VCB Digibank` (và `MoMo`).
  - **Hành động:** *Yêu cầu HTTP* → Phương thức `POST` → URL `https://<domain-ngrok>/payments/bank-webhook` → Lưu phản hồi: *Không lưu phản hồi HTTP*.
  - **Tab Tham số truy vấn:**
    - `secret` = `ctut-bank-webhook-secret-change-me`
    - `title` = *Tiêu đề thông báo* (`[not_title]`)
    - `notificationText` = *Văn bản thông báo* (`[notification]`)
    - `rawText` = *Văn bản lớn thông báo* (`[not_big_text]` — bắt trọn thông báo nhiều dòng của VCB)

---

### Kiểm thử tự động liên quan
Bộ kiểm thử đơn vị tại [WalletServiceTest.java](wms-ecommerce-system/payment-service/src/test/java/com/ctut/wms/paymentservice/service/WalletServiceTest.java) và [PaymentServiceTest.java](wms-ecommerce-system/payment-service/src/test/java/com/ctut/wms/paymentservice/service/PaymentServiceTest.java) kiểm chứng: tạo lệnh nạp QR, chặn xem trạng thái chéo người dùng, xác thực sai/đúng secret Webhook, payload SePay (`Apikey`), Casso V2 (`secure-token` + `data[]`), chuỗi thông báo VCB/MoMo từ MacroDroid (cả tiền vào `+` và bỏ qua tiền ra `-`), chuyển tiền P2P nguyên tử, và thanh toán đơn hàng theo tổng tiền server.
