# Module 01 — API contract và architecture

> Cập nhật migration 008 (sau 007): mỗi chi nhánh mới luôn tạo một hồ sơ nhân viên quản lý riêng, không chọn hay gán lại người có sẵn. STAFF và WORK_ASSIGNMENT được lưu cùng transaction tạo chi nhánh. Các mô tả bên dưới về việc tạo mới không ghi nhân sự đã được thay thế bởi `007_auto_branch_manager.sql` và `008_dedicated_branch_manager.sql`. Sửa chi nhánh không tự tạo thêm quản lý.

Phạm vi: Branch, Services của chi nhánh, Amenities, Products, Inventory,
ảnh sản phẩm/dịch vụ và trang khám phá dành cho hội viên. Tài liệu mô tả code
hiện có trong workspace, không đổi API hay thêm index.

## 1. Kiến trúc

Một ứng dụng Express theo các lớp, dùng chung SQL Server với các module khác.
Không phải mỗi nhóm chức năng là một microservice riêng.

```mermaid
flowchart TD
    UI[React + Vite: màn hình quản lý và hội viên] --> HTTP[client/src/api: request HTTP]
    HTTP --> R[Express routes + validation middleware]
    R --> C[Controllers: nhận request, trả HTTP response]
    C --> S[Services: điều phối và ánh xạ lỗi nghiệp vụ]
    S --> REP[Repositories: SQL tham số hóa, dùng connection pool]
    REP --> DB[(SQL Server)]
    REP --> SP[Stored procedures cho nghiệp vụ Branch]
    SP --> DB
    C --> IMG[Image services: kiểm tra và ghi file]
    IMG --> DISK[server/uploads/products và services]
    DISK --> STATIC[Express static: /uploads]
    STATIC --> UI
```

- Frontend dev: `http://localhost:5173`.
- API local: `http://localhost:4000/api` (port thực tế lấy từ cấu hình server).
- Vite proxy `/api` và `/uploads` đến `http://127.0.0.1:4000`.
- `server/src/app.js` cấu hình JSON, static uploads, routes và error middleware.
- `server/src/config/database.js`: pool `mssql` kết nối theo `.env`.
- Controllers không viết SQL; repository không quyết định HTTP status.
- Luồng upload ảnh đi vào image service, không ghi binary ảnh trong SQL Server.
- Đổi vai trò hiện là demo; chưa có authentication/authorization bằng token.
  Không coi việc ẩn/hiện navbar là phân quyền backend.

| Nhóm | UI / API client | Backend | DB chính |
|---|---|---|---|
| Branch | BranchesPanel / api/branches.ts | branchRoutes → branchController → branchService → branchRepository | BRANCH, BRANCH_PHONE, BRANCH_SERVICE, BRANCH_AMENITY, STOCK |
| Services/Amenities | ServicesPanel, AmenitiesPanel / api/catalog.ts | catalogRoutes → catalogController → catalogService → catalogRepository | SERVICE, AMENITY và các bảng liên kết |
| Products | ProductsPanel, ProductEditor / api/products.ts | productRoutes → productController → productService → productRepository | PRODUCT, STOCK |
| Inventory | Inventory, StockReceipts / api/catalog.ts | inventoryRoutes → inventoryController → inventoryService → inventoryRepository | STOCK, STOCK_RECEIPT, STOCK_RECEIPT_LINE |
| Hội viên | Facilities / api/catalog.ts | catalogRoutes → catalogController → catalogService → catalogRepository | Public DTO từ branch/service/amenity |
| Ảnh | ImageInput | productImageService / serviceImageService | DB giữ image_url, filesystem giữ file |

## 2. Quy ước contract

- Các đường dẫn bên dưới tính từ `/api`.
- Request ghi dữ liệu dùng `Content-Type: application/json`, trừ upload ảnh.
- GET danh sách trả trực tiếp mảng; GET chi tiết/POST/PUT trả object. Không có
  wrapper `{data: ...}`, phân trang hay tham số tìm kiếm chung.
- Tìm kiếm trên các màn hình hiện thực hiện ở frontend.
- ID dạng số nguyên dương; ID mới do DB sinh, không truyền vào body tạo mới.
- PUT là cập nhật đầy đủ dữ liệu của tài nguyên theo DTO: gửi đủ giá trị muốn giữ.
  Các mảng liên kết được thay thế theo danh sách gửi lên, không phải append/PATCH.
- Với ảnh/mô tả nullable, UI nên gửi rõ giá trị hoặc null. Bỏ trường có thể được
  backend diễn giải như null và làm mất giá trị cũ khi PUT.
- Request time của Branch chấp nhận `HH:mm` hoặc `HH:mm:ss`; Branch detail và
  public catalog trả `HH:mm:ss`. Lookup `/catalog/options` cũ có thể serialize
  time dưới dạng ISO theo driver; dùng Branch detail để hiển thị giờ.
- Tiền là JSON number; quantity là số nguyên. Không gửi chuỗi số.
- Upload ảnh: raw bytes, JPG/PNG/WebP, tối đa 5 MB; MIME hỗ trợ image/jpeg,
  image/png, image/webp hoặc application/octet-stream. Không dùng multipart.
- Danh sách rỗng là `[]`; API discovery khi chưa có dữ liệu trả ba mảng rỗng.

| Status | Ý nghĩa |
|---|---|
| 200 | Đọc/cập nhật thành công, trả JSON |
| 201 | Tạo tài nguyên hoặc upload ảnh thành công, trả JSON |
| 204 | Xóa/điều chỉnh tồn thành công, không có response body |
| 400 | Dữ liệu hoặc định dạng mã không hợp lệ |
| 404 | Tài nguyên chi tiết cần thao tác không tồn tại |
| 409 | Vướng nghiệp vụ hoặc xung đột dữ liệu |
| 413 | Vượt giới hạn payload/ảnh |
| 415 | File upload không phải ảnh hỗ trợ |
| 500 | Lỗi xử lý phía server |

Lỗi thông thường: `{ "message": "Thông báo lỗi" }`. Không có error-code enum
ổn định cho module này; frontend hiển thị `message`. Mỗi endpoint chỉ dùng các
status liên quan; không mặc định mọi endpoint có đầy đủ các status trên.

## 3. Branch

| Method | Endpoint | Input | Thành công |
|---|---|---|---|
| GET | /branches | Không có | 200 Branch[] |
| GET | /branches/:branchId | ID | 200 Branch |
| POST | /branches | BranchInput | 201 Branch |
| PUT | /branches/:branchId | ID + BranchInput | 200 Branch |
| DELETE | /branches/:branchId | ID | 204 |

```ts
type BranchInput = {
  name: string;             // 1..150 ký tự
  street: string;           // 1..200
  ward: string;             // 1..100
  city: string;             // 1..100
  open_time: string;
  close_time: string;
  capacity: number;         // nguyên dương
  status: 'Mở cửa' | 'Tạm đóng';
  phones: string[];         // không trùng sau chuẩn hóa; 9–15 chữ số, có thể có + đầu
  service_ids: number[];    // không trùng
  amenities: {amenity_id:number; quantity:number}[]; // quantity nguyên dương
  confirm_service_removal?: boolean;
};
type Branch = Omit<BranchInput,'amenities'|'confirm_service_removal'> & {
  branch_id: number;
  services: {branch_id:number; service_id:number; name:string}[];
  amenities: {branch_id:number; amenity_id:number; name:string; quantity:number}[];
  gate_count: number;
  manager_count: number;
  manager_names: string | null;
  assigned_staff_count: number;  // phân công hiện tại/tương lai
  booked_pt_count: number;
  present_count: number;
};
```

Các điều kiện ghi dữ liệu:

- Chọn trực tiếp Mở cửa / Tạm đóng khi tạo mới hoặc sửa; không yêu cầu cửa,
  quản lý hay dịch vụ, không buộc điều chuyển nhân viên hoặc xử lý lịch PT.
- Giờ mở < giờ đóng; sức chứa là số nguyên dương.
- Cập nhật chi nhánh không chỉnh sửa dữ liệu nhân sự, lịch PT hay check-in.
- Tạo Branch tạo STOCK quantity=0 cho tất cả Product trong cùng transaction.
- Xóa chỉ cho Branch Tạm đóng chưa có lịch sử, phân công, cửa hoặc tồn khác 0.
  Xóa thành công dọn các liên kết và dòng STOCK 0, không xóa lịch sử nghiệp vụ.
- Gỡ dịch vụ áp dụng các điều kiện ở mục 4.

## 4. Services

| Method | Endpoint | Input | Thành công |
|---|---|---|---|
| GET | /services | Không có | 200 Service[] |
| GET | /services/:id | ID | 200 Service |
| POST | /services | ServiceInput | 201 Service |
| PUT | /services/:id | ID + ServiceInput | 200 Service |
| DELETE | /services/:id | ID | 204 |
| POST | /services/image | Raw image bytes | 201 ImageUpload |

```ts
type ServiceInput = {
  name: 'Gym'|'Yoga'|'GroupX'|'PT'|'Spa';
  description?: string | null;  // <=300
  image_url?: string | null;    // <=2048, HTTP(S) hoặc đường dẫn /...
  branch_ids: number[];
  confirm_service_removal?: boolean;
};
type Service = {
  service_id:number; name:ServiceInput['name'];
  description:string|null; image_url:string|null; branch_ids:number[];
  plan_count:number; active_member_count:number;
};
type ImageUpload = { image_url:string };
```

- Tên loại dịch vụ duy nhất, thuộc 5 loại hiện có trong schema.
- Có gói thì chặn đổi loại hoặc xóa dịch vụ.
- Gỡ dịch vụ có hội viên sở hữu gói còn hiệu lực: yêu cầu xác nhận bằng
  `confirm_service_removal:true`; nếu thiếu, trả 409.
- Cho phép gỡ dịch vụ cuối cùng khỏi Branch Mở cửa. Gỡ PT không tự sửa lịch PT.
- active_member_count tính toàn hệ thống; MEMBER_PLAN không lưu chi nhánh sở hữu.
- Gỡ dịch vụ không xóa quyền sở hữu gói, không đổi quyền qua cổng chung.
- Ảnh thuộc SERVICE chung toàn hệ thống; không phải ảnh riêng theo chi nhánh/gói.

## 5. Amenities

| Method | Endpoint | Input | Thành công |
|---|---|---|---|
| GET | /amenities | Không có | 200 Amenity[] |
| GET | /amenities/:id | ID | 200 Amenity |
| POST | /amenities | AmenityInput | 201 Amenity |
| PUT | /amenities/:id | ID + AmenityInput | 200 Amenity |
| DELETE | /amenities/:id | ID | 204 |

```ts
type AmenityInput = {
  name:string; description?:string|null;  // name 1..150, description <=300
  branches:{branch_id:number; quantity:number}[];
};
type Amenity = {
  amenity_id:number; name:string; description:string|null;
  branches:{branch_id:number; amenity_id:number; quantity:number; branch_name:string}[];
};
```

Mỗi chi nhánh một dòng, quantity nguyên dương. `branches:[]` giữ tiện ích trong
danh mục nhưng gỡ tất cả phân bổ. DELETE gỡ tiện ích khỏi tất cả chi nhánh và
xóa danh mục trong cùng transaction. Hiện không có ảnh/bảng ảnh tiện ích.

## 6. Products

| Method | Endpoint | Input | Thành công |
|---|---|---|---|
| GET | /products | branch_id tùy chọn | 200 Product[] |
| GET | /products/:productId | ID | 200 Product |
| POST | /products | ProductInput | 201 Product |
| PUT | /products/:productId | ID + ProductInput | 200 Product |
| DELETE | /products/:productId | ID | 204 |
| POST | /products/image | Raw image bytes | 201 ImageUpload |

```ts
type ProductInput = {
  name:string; category:string; price:number;
  status:'Đang bán'|'Ngừng bán'; image_url?:string|null;
};
type Product = {
  product_id:number; name:string; category:string; price:number;
  status:'Đang bán'|'Ngừng bán'; image_url:string|null;
  stock_count:number; stock_quantity_total:number;
  receipt_count:number; invoice_count:number;
  stock_quantity:number|null;
  branch_status:string|null;
  available:boolean|null;
};
```

- price >0, tối đa 2 chữ số thập phân; tên <=150, category <=100.
- Khi có query branch_id, stock_quantity và available được tính cho CN đó.
- Không truyền branch_id thì stock_quantity/branch_status/available là null;
  tổng tồn vẫn trả qua stock_quantity_total.
- available=true khi Product Đang bán, Branch Mở cửa và quantity>0.
- Tạo Product tạo STOCK 0 ở mọi Branch; không tự tạo phiếu nhập.
- Không xóa Product có tồn khác 0 hoặc lịch sử giao dịch; dùng Ngừng bán.

## 7. Inventory / nhập hàng / lookup

| Method | Endpoint | Input | Thành công |
|---|---|---|---|
| GET | /catalog/options | Không có | 200 {branches:LookupBranch[],staff:StaffChoice[]} |
| GET | /inventory | branch_id bắt buộc | 200 InventoryRow[] |
| PUT | /inventory/:branchId/:productId | StockAdjustment | 204 |
| GET | /stock-receipts | branch_id tùy chọn | 200 StockReceipt[] |
| POST | /stock-receipts | ReceiptInput | 201 StockReceipt |

```ts
type StockAdjustment = {
  quantity:number;          // tồn mới, không phải delta
  expected_quantity:number;// tồn frontend đã đọc, dùng phát hiện ghi đè dữ liệu cũ
};
type ReceiptInput = {
  branch_id:number; staff_id:number;
  lines:{product_id:number; quantity:number; import_price:number}[];
};
type StockReceipt = ReceiptInput & {
  receipt_id:number; branch_name:string; staff_name:string; received_at:string;
  lines:(ReceiptInput['lines'][number] & {line_no:number; product_name:string})[];
};
type InventoryRow = {
  product_id:number;name:string;category:string;price:number;status:string;
  image_url:string|null;branch_id:number;quantity:number;has_stock:boolean;
};
type StaffChoice = {staff_id:number;full_name:string;branch_id:number;position:string};
```

- quantity/expected_quantity của adjustment là số nguyên không âm.
- Nếu tồn hiện tại khác expected_quantity → 409; frontend tải lại rồi thử lại.
- Phiếu nhập có 1..100 dòng, không lặp product_id, quantity/import_price >0.
- Nhân viên phải có phân công phù hợp tại CN nhập hàng vào ngày thực hiện.
- Header, chi tiết phiếu và cộng tồn được commit/rollback cùng nhau.
- LookupBranch gồm branch_id, tên, địa chỉ, giờ, sức chứa và trạng thái.
  StaffChoice là lựa chọn nhân viên theo phân công, không phải bằng chứng đăng nhập.

## 8. Danh mục hội viên

```http
GET /api/branch-catalog
```

Không có query/body. Response 200:

```ts
type BranchCatalog = {
  branches:{branch_id:number;name:string;street:string;ward:string;city:string;
    status:string;open_time:string;close_time:string;phones:string[]}[];
  services:{service_id:number;name:string;description:string|null;
    image_url:string|null;branch_ids:number[]}[];
  amenities:{amenity_id:number;name:string;description:string|null;
    branches:{branch_id:number;quantity:number}[]}[];
};
```

Chỉ các dịch vụ/tiện ích đã gán ít nhất một chi nhánh mới xuất hiện. Frontend
lọc theo branch_id đang chọn; Branch Tạm đóng vẫn xuất hiện với đúng trạng thái.
DTO không chứa nhân viên, phân công, số hội viên hay thông tin báo cáo nội bộ.

## 9. Luồng ảnh

```text
Chọn file → POST /services/image hoặc /products/image → nhận image_url
→ xem preview → POST/PUT tài nguyên với image_url → DB lưu URL
→ GET danh mục → trình duyệt tải ảnh qua /uploads hoặc /images
```

Upload trả 201 chưa có nghĩa tài nguyên đã cập nhật ảnh: cần bấm Lưu để gọi
POST/PUT. URL null là bỏ ảnh; file tải trước đó không tự bị xóa khỏi filesystem.
Ảnh upload phục vụ bởi Express; ảnh `/images/...` là asset có sẵn của frontend.
Giữ `server/uploads` khi khởi động lại/triển khai.

## 10. Transaction, migrations và điểm giao với module khác

| Thao tác | Nơi xử lý | Tính nguyên tử |
|---|---|---|
| Tạo/sửa Branch | usp_SaveBranch | Thông tin, điện thoại, dịch vụ, tiện ích, STOCK mới cùng transaction |
| Gán/gỡ dịch vụ | usp_SetBranchServices | Kiểm tra và cập nhật quan hệ; được gọi cả từ Branch và Services API |
| Xóa Branch | usp_DeleteBranch | Kiểm tra lịch sử và dọn cấu hình/tồn 0 cùng transaction |
| Sửa Service/Amenity | catalogRepository + transaction helper | Metadata và phân bổ cùng transaction |
| Tạo Product | productRepository + transaction helper | Product + STOCK ở mọi Branch cùng transaction |
| Nhập hàng | inventoryRepository + transaction helper | Header + lines + cộng tồn cùng transaction |
| Điều chỉnh tồn | inventoryRepository + transaction helper | Khóa dòng và so expected_quantity trước khi ghi |
| Bán hàng/trừ tồn | Transaction do phần 04 sở hữu | Dùng helper của Inventory trong transaction thanh toán |

Transaction helper repository dùng SERIALIZABLE; stored procedures Branch dùng
transaction và các khóa UPDLOCK/HOLDLOCK cần thiết. Không có background queue
hoặc cơ chế tự động retry chung. Khi có xung đột, frontend hiển thị lỗi/tải lại;
không tự gửi lặp phiếu nhập.

- 001: bảng và ràng buộc nền.
- 002: image_url và ID catalog/receipt tự sinh.
- 003: view/procedure hội viên dùng để đọc trạng thái gói khi cảnh báo.
- 004: BranchIdSequence và 3 stored procedures Branch.
- 005: điền URL ảnh dịch vụ đang trống từ bộ ảnh UI, giữ URL đã chỉnh.
- 006: bổ sung mô tả dịch vụ và mô tả ngắn tiện ích, giữ nội dung đã được người dùng chỉnh.
- Index/partition chưa thay đổi trong phần việc này.

Ranh giới phối hợp:

- Phần 02 sở hữu SERVICE_PLAN, gói đã mua, gate/device, check-in/check-out.
  `/service-plans` vẫn tồn tại trong catalogRoutes nhưng thuộc phần 02.
- Phần 03 sở hữu WORK_ASSIGNMENT, điều chuyển và PT_APPOINTMENT. Branch không
  yêu cầu điều chuyển hay hủy lịch khi đổi trạng thái; chỉ kiểm tra tham chiếu
  khi xóa để giữ nguyên lịch sử. Các số liệu đọc bổ sung trong DTO không chặn lưu.
- Phần 04 sở hữu invoice/payment/loyalty/report. Khi thanh toán, gọi
  `inventoryRepository.getProductForSale(transaction,branchId,productId)` và
  `deductStockInTransaction(transaction,branchId,productId,quantity)`.
  Không có HTTP endpoint trừ tồn bán hàng riêng hoặc chuyển sang dùng
  StockAdjustment cho thanh toán; cần cùng transaction với invoice/payment.
- Services/Amenities là danh mục hiện hành, không thêm phiên bản thời gian.
