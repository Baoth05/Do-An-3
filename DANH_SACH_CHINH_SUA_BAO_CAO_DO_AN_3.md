# CHECKLIST CHỈNH SỬA BÁO CÁO ĐỒ ÁN 3 (`v8_3-final.docx`)

> **Mục đích**: Danh sách đầy đủ các phần còn thiếu hoặc chưa khớp giữa file `DoAn3_TruongHoangBao-TruongPhatHung-v8_3-final.docx` với mã nguồn thực tế hiện tại (ngày 08/12/2026), sắp xếp đúng **từ đầu đến cuối báo cáo** để bạn mở Word lên và sửa trực tiếp từng chỗ.

---

## PHẦN A — TÌM & THAY NHANH TOÀN BÀI (`Ctrl + H`)

Chạy trước các lệnh **Find & Replace** sau trong Word (bỏ qua Mục lục vì bước cuối sẽ bấm *Update Field* để Word tự cập nhật):

| Tìm kiếm (Cũ) | Thay thế (Mới) | Lý do |
|---|---|---|
| `mười tiến trình` | `mười một tiến trình` | Thêm `shipping_frontend` (:5176) |
| `ba ứng dụng giao diện web` | `bốn ứng dụng giao diện web` | 4 SPA: `5173`, `5174`, `5175`, `5176` |
| `ba ứng dụng web đơn trang` | `bốn ứng dụng web đơn trang` | Đồng bộ 4 SPA |
| `ba dự án ReactJS` | `bốn dự án ReactJS` | Đồng bộ 4 SPA |
| `ba ứng dụng ReactJS` | `bốn ứng dụng ReactJS` | Đồng bộ 4 SPA |
| `5173, 5174 và 5175` | `5173, 5174, 5175 và 5176` | Thêm cổng `5176` |
| `hai mươi lăm thực thể` | `hai mươi sáu thực thể` | Thêm `ChatMessage` trong `interaction-service` |
| `hai mươi lăm lớp thực thể` | `hai mươi sáu lớp thực thể` | Đồng bộ 26 thực thể |
| `hai mươi lăm bảng thực thể` | `hai mươi sáu bảng thực thể` | Đồng bộ 26 bảng thực thể |
| `hai mươi sáu bảng` | `hai mươi bảy bảng` | 26 thực thể + 1 bảng trung gian `nguoi_dung_vai_tro` = 27 bảng |
| `ba mươi ca sử dụng` | `ba mươi hai ca sử dụng` | Bổ sung `UC-31` (Vận chuyển 3 bước) và `UC-32` (Chat) |
| `từ UC-01 đến UC-30` | `từ UC-01 đến UC-32` | Đồng bộ 32 Use Case |
| `ngày 30 tháng 11 năm 2026` | `ngày 08 tháng 12 năm 2026` | Cập nhật ngày đối chiếu mã nguồn ở mục 6.2 |

---

## PHẦN B — CHI TIẾT CẦN SỬA / BỔ SUNG THEO TỪNG CHƯƠNG

### 1. Chương 1 — Tổng quan
- **Mục `1.3. Phạm vi đề tài`**:
  - *Đoạn "Phạm vi đối tượng sử dụng"*: đổi `năm nhóm vai trò` → **`sáu nhóm vai trò`** và bổ sung **`Đơn vị vận chuyển mang mã SHIPPER hoặc CARRIER`**.
  - *Đoạn "Phạm vi phân hệ nghiệp vụ và giao diện"*: bổ sung phân hệ thứ 4 vào cuối câu:
    > `...và Cổng Điều Phối Đơn Vị Vận Chuyển (shipping_frontend) trên cổng 5176 làm cầu nối giao nhận minh bạch ba bước giữa Kho Tổng, Chủ gian hàng và Khách hàng.`
- **Mục `1.4.3. Hệ quản trị cơ sở dữ liệu`**:
  - Sửa câu cuối về `inter_db`:
    > `cuối cùng inter_db gồm ba bảng quản lý bình luận hỏi đáp, đánh giá đã mua hàng và tin nhắn trò chuyện trực tuyến tin_nhan_chat.`

---

### 2. Chương 3 — Phân tích và thiết kế hệ thống
- **Mục `3.1.1. Yêu cầu chức năng`**:
  - Đoạn `interaction-service`: thêm vế cuối: *"đồng thời hỗ trợ trò chuyện trực tuyến hai chiều giữa Khách hàng và Chủ gian hàng lưu trên bảng `tin_nhan_chat`."*
  - Nên bổ sung thêm 1 gạch đầu dòng/đoạn ngắn cho **Cầu nối điều phối vận chuyển (`shipping_frontend`, cổng `5176`)**: quản lý minh bạch 3 bước (`Xác nhận nhận hàng` → `Giao hàng` → `Xác nhận giao thành công`) cho cả 2 luồng `Kho Tổng → Gian Hàng` (B2B) và `Gian Hàng → Khách Hàng` (E-Commerce).
- **Mục `3.2.1. Sơ đồ ca sử dụng tổng quát`**:
  - Đổi `sáu nhóm tác nhân` → **`bảy nhóm tác nhân`** (bổ sung **`Đơn vị vận chuyển mang mã SHIPPER`**).
- **Bảng `3.1` (Đặc tả ca sử dụng)** — **Thêm 2 dòng mới** ở cuối bảng:

| Mã UC | Tên ca sử dụng | Tác nhân | Cơ chế xử lý và ràng buộc chính |
|---|---|---|---|
| `UC-31` | Cầu nối vận chuyển minh bạch 3 bước (`shipping_frontend`) | Đơn vị vận chuyển (`SHIPPER`), Quản trị viên | Trên cổng `5176`: xác nhận nhận hàng từ Kho Tổng hoặc Chủ gian hàng (`CONFIRM_PICKUP`), bắt đầu giao hàng (`START_DELIVERY`) và xác nhận giao thành công (`CONFIRM_DELIVERED`) cho cả luồng B2B lẫn bán lẻ, lưu dấu vết thời gian và người xác nhận |
| `UC-32` | Trò chuyện trực tuyến giữa Khách hàng và Gian hàng | Khách hàng, Chủ cửa hàng | Trao đổi tin nhắn hai chiều theo từng gian hàng trên bảng `tin_nhan_chat` (`ChatMessage`) thuộc `interaction-service` |

- **Mục `3.3.2. Sơ đồ lớp tổng thể`**:
  - Sửa đoạn `Nhóm dịch vụ interaction-service`: đổi `hai thực thể` → **`ba thực thể`**, bổ sung **`ChatMessage` (bảng `tin_nhan_chat`)**.
- **Bảng `3.7` (`hop_dong_cung_ung` trong `wms_core_db`)** — **Thêm 1 dòng mới** cho 6 cột vận chuyển B2B:

| Tên cột SQL | Kiểu dữ liệu | Ràng buộc | Mô tả chi tiết |
|---|---|---|---|
| `van_chuyen_trang_thai`, `van_chuyen_nguoi_xac_nhan`, `van_chuyen_nhan_ngay`, `van_chuyen_giao_ngay`, `van_chuyen_hoan_thanh_ngay`, `van_chuyen_ghi_chu` | `VARCHAR`, `TIMESTAMP`, `TEXT` | Không bắt buộc | Theo dõi minh bạch 3 bước giao nhận B2B từ `shipping_frontend` (`CHO_LAY_HANG` → `DA_NHAN_TU_KHO` → `DANG_GIAO` → `DA_GIAO_THANH_CONG`) kèm mốc thời gian, người xác nhận và ghi chú bàn giao |

- **Bảng `3.8` (`order_db`)** — **Cập nhật dòng `don_hang` cột trạng thái**:
  - Thêm 4 cột: `van_chuyen_nguoi_xac_nhan`, `van_chuyen_nhan_ngay`, `van_chuyen_giao_ngay`, `van_chuyen_giao_thanh_cong_ngay`.
  - Cập nhật chuỗi trạng thái giao hàng: `WAITING` → `PICKED_UP` → `DELIVERING` → `DELIVERED`.
- **Bảng `3.11` (`inter_db`)**:
  - Sửa tiêu đề bảng thành: **`Bảng 3.11: Chi tiết ba bảng của cơ sở dữ liệu inter_db gồm binh_luan, danh_gia và tin_nhan_chat`**.
  - **Thêm 1 dòng mới**:

| Bảng và cột SQL | Kiểu dữ liệu | Ràng buộc | Mô tả chi tiết |
|---|---|---|---|
| `tin_nhan_chat`: `id`, `cua_hang_id`, `ten_cua_hang`, `tai_khoan_khach`, `ten_khach_hang`, `nguoi_gui_tai_khoan`, `ten_nguoi_gui`, `vai_tro_nguoi_gui`, `noi_dung`, `ngay_gui` | `BIGINT`, `VARCHAR`, `TEXT`, `TIMESTAMP` | PK, 2 Index, LFK | Lưu trữ hội thoại trò chuyện trực tuyến giữa Khách hàng (`CUSTOMER`) và Chủ gian hàng (`SELLER`), đánh chỉ mục theo `(tai_khoan_khach, cua_hang_id)` và `cua_hang_id` |

---

### 3. Chương 4 — Chi tiết các phân hệ nghiệp vụ
- **Bảng `4.1` (Ma trận phân quyền RBAC)**:
  - Sửa tiêu đề: `...trên bốn ứng dụng giao diện web`.
  - Cập nhật dòng **Quản trị viên (`ADMIN`)**: ghi rõ toàn quyền trên cả 4 cổng (bao gồm `shipping_frontend` cổng `5176`) và tạo/sửa tài khoản `SHIPPER`.
  - Cập nhật dòng **Thủ kho (`WAREHOUSE_MANAGER, THUKHO`)**: ghi rõ **toàn quyền vận hành trong phạm vi Kho Tổng (`5175`)**, duyệt bước 5 xuống màn hình `/actual-exports` và có thể hỗ trợ xuất kho khi cần.
  - **Thêm 1 dòng mới** cho vai trò **Đơn vị vận chuyển**:

| Nhóm | Mã vai trò | Sàn | Kênh Bán | WMS | Admin | Quyền nghiệp vụ trọng tâm |
|---|---|---|---|---|---|---|
| Đơn vị vận chuyển | `SHIPPER`, `CARRIER`, `VAN_CHUYEN` | Không | Không | Không | Không (Cổng `5176`) | Truy cập độc lập `shipping_frontend` (`5176`): thực hiện 3 bước minh bạch (Xác nhận nhận hàng, Giao hàng, Xác nhận giao thành công) qua `/supply-contracts/shipping` và `/orders/shipping` |

- **Bảng `4.2` (Vòng đời Hợp đồng cung ứng 7 bước)** — **Chỉnh lại 4 bước cho khớp đúng code hiện tại**:
  - **Bước 1**: Giá sỉ không chỉ bằng `gia_nhap`, mà là **`gia_nhap` cộng biên lợi nhuận cung ứng động `1%–5%` theo khung giờ** (hoặc `90%` giá niêm yết nếu chưa có giá nhập).
  - **Bước 3**: Sau khi Chủ cửa hàng ký số SHA-256 (`/sign`), hệ thống **tự động duyệt vòng 2** (`Hệ thống (Duyệt tự động)`) và chuyển thẳng sang trạng thái **`CHUYEN_QUA_KHO`** chờ Thủ kho duyệt lệnh xuất (vẫn giữ API `/approve-transfer` khi cần duyệt thủ công).
  - **Bước 5**: Khi Thủ kho duyệt sang `THU_KHO_DA_DUYET`, đơn đồng bộ hiển thị tại cả `/supply-contracts` và màn hình **Xử lý Xuất kho thực tế (`/actual-exports`)** để Nhân viên kho thực hiện xuất hàng.
  - **Bước 6**: Khi xuất kho (`/dispatch`), hệ thống khởi tạo thêm `van_chuyen_trang_thai = CHO_LAY_HANG` để tự động đẩy sang cổng **`shipping_frontend` (`5176`)**.

- **Bổ sung tiểu mục mới `4.3.4`** (chèn ngay sau Hình `4.3`):
  > **4.3.4. Quy trình cầu nối vận chuyển minh bạch ba bước trên phân hệ shipping_frontend (Cổng 5176)**
  >
  > Nhằm khép kín chuỗi cung ứng và đảm bảo tính minh bạch tuyệt đối giữa Kho Tổng WMS, Chủ Gian Hàng và Khách Hàng E-Commerce, hệ thống bổ sung ứng dụng điều phối vận chuyển độc lập `shipping_frontend` chạy trên cổng `5176` dành cho vai trò Đơn vị vận chuyển (`SHIPPER`, `CARRIER`, `VAN_CHUYEN`) và Quản trị viên (`ADMIN`). Mọi kiện hàng thuộc hai luồng — luồng bán buôn B2B (Kho Tổng → Gian Hàng tại `wms-core-service`) và luồng bán lẻ E-Commerce (Gian Hàng → Khách Hàng tại `order-service`) — đều vận hành theo ba bước khép kín:
  > - **Bước 1 — Xác nhận nhận hàng từ Kho Tổng / Chủ gian hàng (`CONFIRM_PICKUP`)**: Ở luồng B2B (`PUT /supply-contracts/{id}/carrier-status`), chuyển từ `CHO_LAY_HANG` sang `DA_NHAN_TU_KHO` và lưu `van_chuyen_nhan_ngay`, `van_chuyen_nguoi_xac_nhan`. Ở luồng bán lẻ (`PUT /orders/{id}/carrier-status`), chuyển `trang_thai_giao_hang` sang `PICKED_UP` và đồng bộ xuất kho qua `wmsClient.dispatchExportForOrder`.
  > - **Bước 2 — Điều phối và Giao hàng (`START_DELIVERY`)**: Chỉ cho phép từ trạng thái đã lấy hàng chuyển sang `DANG_GIAO` (B2B) hoặc `DELIVERING` (bán lẻ), ghi nhận mốc `van_chuyen_giao_ngay` và tự sinh mã vận đơn nếu chưa có.
  > - **Bước 3 — Xác nhận giao thành công (`CONFIRM_DELIVERED`)**: Ở luồng B2B, chuyển `DA_GIAO_THANH_CONG`, ghi `van_chuyen_hoan_thanh_ngay` và đồng bộ hiển thị lên `wms-frontend` cùng `SellerContractDetail` để Chủ shop kiểm đếm nhập kho bước 7. Ở luồng bán lẻ, chuyển `DELIVERED` + `COMPLETED`, đồng thời chốt thanh toán COD sang `PAID` và lưu `van_chuyen_giao_thanh_cong_ngay`.

- **Mục `4.4.2. Tương tác khách hàng`**:
  - Bổ sung 1 câu về dịch vụ nhắn tin trực tuyến hai chiều giữa Khách hàng và Chủ gian hàng trên bảng `tin_nhan_chat`.

---

### 4. Chương 5 — Xây dựng và cài đặt hệ thống
- **Bảng `5.1` (Công cụ & thư viện)**:
  - Dòng 3: `PostgreSQL gồm 5 cơ sở dữ liệu và 27 bảng`.
  - Dòng 5: `Phát triển bốn ứng dụng web đơn trang độc lập tại các cổng 5173, 5174, 5175 và 5176`.
- **Bảng `5.2` (Biến môi trường)**:
  - Dòng `VITE_API_GATEWAY_URL`: đổi thành `4 ứng dụng giao diện (5173–5176)` và bổ sung mô tả cơ chế `resolveGatewayUrl()` tự khớp động `localhost` hoặc IP mạng LAN đang mở trên trình duyệt.
- **Mục `5.1.2`**: Bổ sung script `start-all.bat` / `start-frontends.bat` khởi chạy đồng thời 4 frontend (`5173`, `5174`, `5175`, `5176`).
- **Mục `5.2.1` (Admin `5174`)**: Bổ sung chức năng tạo, chỉnh sửa và lọc tài khoản **Đơn vị vận chuyển (`SHIPPER`)** trong `StaffManagement.jsx`, `AddStaffForm.jsx`, `EditStaffForm.jsx`.
- **Mục `5.2.2` (WMS `5175`)**: Bổ sung việc đơn cung ứng sau khi Thủ kho duyệt sẽ hiện đồng bộ tại màn hình **Xử lý Xuất kho thực tế (`/actual-exports`)** và hiển thị tiến độ giao hàng từ `shipping_frontend`.
- **Thêm tiểu mục mới `5.2.5. Phân hệ Đơn vị vận chuyển trên cổng 5176 (shipping_frontend)`** (và đổi số mục `5.2.5` cũ thành **`5.2.6`**):
  > **5.2.5. Phân hệ Đơn vị vận chuyển trên cổng 5176 (`shipping_frontend`)**
  >
  > Phân hệ `shipping_frontend` chạy độc lập trên cổng `5176` theo phong cách giao diện *Logistics Control Tower*, gồm màn hình đăng nhập phân quyền (`Login.jsx`), thanh điều hướng theo 3 bước (`ShippingLayout.jsx`) và không gian điều phối vận đơn hợp nhất (`ShippingWorkspace.jsx`). Giao diện cung cấp 4 thẻ KPI tương tác (Chờ Xác Nhận Nhận Hàng, Đã Lấy • Chờ Xuất Phát, Đang Giao Hàng, Giao Thành Công), bộ lọc tách luồng giữa `Kho Tổng → Gian Hàng (WMS)` và `Gian Hàng → Khách Hàng (E-Commerce)`, cùng thẻ vận đơn dạng Waybill hiển thị tuyến đường hai đầu, danh sách sản phẩm và thanh tiến trình Stepper 3 bước kèm mốc thời gian và dấu xác nhận của đơn vị vận chuyển.
  >
  > *(Chèn **Hình 5.13**: Giao diện Cổng Điều Phối Đơn Vị Vận Chuyển `shipping_frontend` trên cổng 5176)*

- **Bảng `5.4` (API `wms-core-service`)**:
  - Dòng `/supply-contracts`: bổ sung thêm 2 endpoint **`GET /supply-contracts/shipping`** và **`PUT /supply-contracts/{id}/carrier-status`** (quyền `SHIPPER`, `ADMIN`).
- **Bảng `5.5` (API `order-service` & `interaction-service`)**:
  - Dòng `order`: bổ sung **`GET /orders/shipping`** và **`PUT /orders/{id}/carrier-status`** (quyền `SHIPPER`, `ADMIN`).
  - Dòng `interaction`: bổ sung **`GET, POST /chat/**`** (trò chuyện trực tuyến với gian hàng).
- **Bảng `5.6` (Dữ liệu khởi tạo mẫu)**:
  - Dòng `SEED_DEMO_USERS=true`: bổ sung tài khoản **`shipper`** (vai trò `SHIPPER` — *Đối Tác Vận Chuyển CTUT*).
- **Bảng `5.7` (Bộ kiểm thử đơn vị JUnit 5 & Mockito)** — Cập nhật số liệu kiểm thử mới nhất đã chạy đạt 100%:
  - `api-gateway`: `AuthenticationFilterTest` (**73/73 tests đạt**), bao gồm ma trận phân quyền cho vai trò `SHIPPER`/`CARRIER` với `/supply-contracts/shipping` và `/orders/shipping`.
  - `order-service`: `OrderServiceTest` (**34/34 tests đạt**), bổ sung nhóm `CarrierFlow` kiểm chứng luồng vận chuyển 3 bước từ `shipping_frontend`.
  - `wms-core-service`: `SupplyContractServiceTest` (**10/10 tests đạt**), bổ sung kiểm thử biên giá sỉ `1%–5%` và `carrierThreeStepBridgeUpdatesB2BContract`.

---

### 5. Chương 6 — Kết luận và hướng phát triển
- **Mục `6.1. Kết quả đạt được`**:
  - Cập nhật `11 tiến trình`, `27 bảng`, `4 ứng dụng ReactJS` và nhấn mạnh đã hoàn thiện cầu nối vận chuyển minh bạch 3 bước (`shipping_frontend` cổng `5176`).
- **Mục `6.2. Những hạn chế của hệ thống`**:
  - Cập nhật ngày đối chiếu thành `ngày 08 tháng 12 năm 2026`.
  - Chỉnh lại câu về vận chuyển: đã xây dựng hoàn chỉnh cổng điều phối vận chuyển nội bộ `shipping_frontend` (`5176`) theo dõi minh bạch 3 bước, chỉ còn hạn chế là chưa tích hợp API vận đơn thời gian thực của hãng thứ ba bên ngoài (GHN, GHTK, Viettel Post).

---

## PHẦN C — ẢNH CHỤP MÀN HÌNH & SƠ ĐỒ CẦN BỔ SUNG

### 1. 5 khung ảnh chụp màn hình còn trống cần chèn ảnh thật
1. **Hình 5.3**: Admin `/payments` (duyệt nạp Ví CTUT Pay, đối soát Crypto) và báo cáo tài chính tách luồng.
2. **Hình 5.6**: WMS `/actual-exports` (Xử lý xuất kho thực tế có đơn cung ứng Thủ kho duyệt xuống) & sổ thẻ kho.
3. **Hình 5.11**: Khách hàng `/profile`, `/profile/edit` & Ví tiền thật CTUT Pay.
4. **Hình 5.12**: Giỏ hàng đa gian hàng, mã giảm giá 2 tầng & màn hình thanh toán.
5. **Hình 5.13 (Mới)**: Giao diện `shipping_frontend` tại `http://localhost:5176` (chụp màn hình danh sách vận đơn có Stepper 3 bước + màn hình đăng nhập mới).

### 2. Sơ đồ StarUML nên bổ sung cho khớp 100% (nếu có thời gian)
- **Hình 3.1 & 3.3 (Use Case)**: Thêm tác nhân `Đơn vị vận chuyển (SHIPPER)` nối với `UC-31`, và thêm `UC-32` (Chat) cho Khách hàng & Chủ gian hàng.
- **Hình 3.4 (Kiến trúc tổng thể)**: Thêm khối thứ 4 ở tầng Frontend: `shipping_frontend (Port 5176)` kết nối vào `API Gateway (Port 8080)`.
- **Hình 3.5 & 3.6 (Class & ERD)**: Thêm lớp/bảng `ChatMessage` (`tin_nhan_chat`) trong cụm `interaction-service` (`inter_db`), và bổ sung nhóm thuộc tính `van_chuyen_*` ở `SupplyContract` & `Order`.

---

## PHẦN D — BƯỚC CHỐT CUỐI TRONG MICROSOFT WORD

Sau khi sửa xong toàn bộ nội dung trên file `DoAn3_TruongHoangBao-TruongPhatHung-v8_3-final.docx`:
1. Nhấn chuột phải vào **Mục lục** → chọn **Update Field** → **Update entire table**.
2. Nhấn chuột phải vào **Danh mục hình ảnh** và **Danh mục bảng biểu** → chọn **Update Field** → **Update entire table**.
3. Lưu lại (hoặc xuất PDF để kiểm tra lần cuối không bị nhảy trang/rớt bảng).
