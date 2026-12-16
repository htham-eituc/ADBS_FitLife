# Demo Branch / Services / Amenities — phần 01

> Cập nhật migration 008 (sau 007): mỗi chi nhánh mới luôn tạo một hồ sơ nhân viên quản lý riêng, không chọn hay gán lại người có sẵn. STAFF và WORK_ASSIGNMENT được lưu cùng transaction tạo chi nhánh. Các mô tả bên dưới về việc tạo mới không ghi nhân sự đã được thay thế bởi `007_auto_branch_manager.sql` và `008_dedicated_branch_manager.sql`. Sửa chi nhánh không tự tạo thêm quản lý.

## 1. Chuẩn bị

DB cần migrations 001 → 002 → 003 → 004_staff_pt.sql → **005_branch_management.sql**.
Không chạy lại seed hoặc reset DB hiện tại. Migration 005 đã được áp dụng trên
DB local `fitline_hub_test` trong phiên làm việc này. Nếu đã chạy bản branch management cũ,
chạy lại cùng file để cập nhật stored procedures và bỏ điều kiện cửa/nhân sự/PT
khi đổi trạng thái. Không reset hoặc sửa dữ liệu đã có. Máy khác chạy:

```powershell
sqlcmd -S localhost -E -C -I -b -d fitline_hub_test -f 65001 -i database/migrations/005_branch_management.sql
```

Kiểm tra `.env` trỏ đúng DB; quyền tài khoản ứng dụng được liệt kê trong
`database/migrations/README.md`. Từ thư mục repo chạy `npm run dev`.
Mở `http://localhost:5173/admin/catalog?tab=branches`, hoặc chọn vai
**Quản lý chi nhánh → Danh mục → Chi nhánh**.
Mã tự sinh có thể bị khuyết sau kiểm tra/xóa/rollback; SEQUENCE không tái sử dụng mã.
Các thao tác cấu hình hiện theo cơ chế đổi vai demo của repo, chưa có xác thực
và phân quyền chi nhánh thực tế.

## 2. Demo thêm chi nhánh và kiểm tra DB

1. Bấm **Thêm chi nhánh**. Nhập tên `Demo Chi nhánh`, địa chỉ, giờ `06:00–22:00`,
   sức chứa `100`, điện thoại. Chọn Gym/PT và một vài tiện ích cùng số lượng.
2. Chọn **Mở cửa** hoặc **Tạm đóng** rồi Lưu. Không cần tạo cửa hay phân công quản lý trước.
3. Tải lại trang: dữ liệu vẫn còn. Bấm **Chi tiết / Sửa** để xem các trường.
4. Trong SSMS chọn `fitline_hub_test`, chạy:

```sql
DECLARE @id INT = (
    SELECT TOP (1) branch_id FROM dbo.BRANCH
    WHERE name = N'Demo Chi nhánh' ORDER BY branch_id DESC
);
SELECT * FROM dbo.BRANCH WHERE branch_id = @id;
SELECT * FROM dbo.BRANCH_PHONE WHERE branch_id = @id;
SELECT bs.*, s.name FROM dbo.BRANCH_SERVICE bs
JOIN dbo.SERVICE s ON s.service_id = bs.service_id WHERE bs.branch_id = @id;
SELECT ba.*, a.name FROM dbo.BRANCH_AMENITY ba
JOIN dbo.AMENITY a ON a.amenity_id = ba.amenity_id WHERE ba.branch_id = @id;
SELECT p.product_id, p.name, st.quantity FROM dbo.PRODUCT p
LEFT JOIN dbo.STOCK st ON st.product_id = p.product_id AND st.branch_id = @id;
-- Mọi sản phẩm phải có quantity = 0, không có NULL.
```

Sang vai Nhân viên bán hàng → Tồn kho, chọn chi nhánh vừa thêm:
mỗi sản phẩm có tồn 0. Nhập hàng/điều chỉnh tồn tiếp tục dùng luồng hiện có.

## 3. Demo giờ / sức chứa / trạng thái

- Sửa tên, điện thoại hoặc số lượng tiện ích → lưu và đối chiếu lại SQL.
- Nhập giờ đóng trước giờ mở hoặc sức chứa 0 → bị từ chối.
- Chọn **Mở cửa** ngay khi tạo mới → lưu được dù chưa có cửa/quản lý/dịch vụ.
- Chuyển giữa **Mở cửa** và **Tạm đóng** → lưu đúng trạng thái đã chọn.
- Việc đổi trạng thái, giờ hoạt động hoặc sức chứa không yêu cầu điều chuyển
  nhân sự, xử lý lịch PT hay thay đổi check-in trước. Các bản ghi liên quan được giữ nguyên.
- Quy trình cửa, check-in, nhân sự và lịch PT do các phần tương ứng quản lý.

## 4. Demo dịch vụ của chi nhánh

Mở tab **Dịch vụ** (`?tab=services`). Có 5 loại theo schema hiện tại:
Gym, Yoga, GroupX, PT, Spa. Seed đã có đủ loại thì nút Thêm loại dịch vụ bị khóa.
Có thể sửa mô tả/ảnh và các chi nhánh cung cấp.

- Bỏ chọn một chi nhánh của Gym/PT đang có hội viên sở hữu gói còn hiệu lực:
  đọc cảnh báo và đánh dấu xác nhận trước khi lưu.
- Cảnh báo đếm hội viên toàn hệ thống vì MEMBER_PLAN không có chi nhánh sở hữu.
  Gỡ dịch vụ không xóa gói và không tự chặn quyền qua cổng chung.
- Có thể gỡ dịch vụ cuối cùng, kể cả ở chi nhánh Mở cửa. Gỡ PT không tự sửa lịch PT.
- Dịch vụ đã có gói: không xóa hoặc đổi loại. Giá/thời hạn/số buổi và danh mục
  gói thuộc phần 02; không chỉnh chúng ở màn hình này.
- Các kiểm tra gỡ dịch vụ cũng áp dụng khi sửa từ tab Chi nhánh.

## 5. Demo tiện ích

1. Tab **Tiện ích** → Thêm tiện ích `Tủ đồ demo`, mô tả tùy chọn.
2. Chọn chi nhánh vừa tạo, số lượng 10 → lưu.
3. Sửa thành 12 → lưu, tải lại để kiểm tra.
4. Bỏ chọn chi nhánh → gỡ liên kết ở nơi đó; tiện ích vẫn trong danh mục chung.
5. Xóa tiện ích → có xác nhận, gỡ khỏi tất cả chi nhánh sử dụng.
6. Số lượng 0/âm không hợp lệ; bỏ chọn chi nhánh để gỡ.

```sql
SELECT a.amenity_id, a.name, a.description, b.name AS branch_name, ba.quantity
FROM dbo.AMENITY a
LEFT JOIN dbo.BRANCH_AMENITY ba ON ba.amenity_id = a.amenity_id
LEFT JOIN dbo.BRANCH b ON b.branch_id = ba.branch_id
WHERE a.name = N'Tủ đồ demo';
```

## 6. Demo xóa và kiểm tra rollback

Chi nhánh demo Tạm đóng chưa có lịch sử, nhân sự, cửa hoặc hàng tồn khác 0
có thể xóa; các liên kết và dòng tồn 0 được dọn trong cùng transaction.
Chi nhánh đã có hóa đơn, phân công, lịch PT, check-in, phiếu nhập, cửa hoặc
hàng tồn thì không xóa; dùng Tạm đóng và giữ lịch sử.

F12 → Network → Fetch/XHR:

- `POST /api/branches`: 201 khi tạo thành công.
- `PUT /api/branches/:id`: 200 khi sửa; 400 dữ liệu sai; 409 vướng nghiệp vụ.
- `DELETE /api/branches/:id`: 204 thành công; 409 nếu không được xóa.
- `PUT /api/services/:id`: cùng quy tắc gỡ dịch vụ như Branch API.
- `POST/PUT/DELETE /api/amenities`: lưu/xóa danh mục và phân bổ cùng transaction.

Khi một lần lưu bị từ chối, tên/địa chỉ/điện thoại/dịch vụ/tiện ích không được
lưu một phần. Tải lại để đối chiếu.

## 7. Kiểm tra tự động

```powershell
npm test
npm run test:branches:db -w server
npm run build -w client
```

Integration test dùng `.env.product-test`, bắt buộc DB `fitline_hub_test` và
`sqlcmd` Windows administrator cho dữ liệu kiểm tra riêng. Các request API dùng
SQL app login. Test tạo bản ghi có tiền tố BRANCH-TEST-, đối chiếu SQL rồi dọn
fixture; không sửa seed/index hay dữ liệu nhân sự/lịch PT có sẵn.

Stored procedures thêm trong migration 004:

- `usp_SaveBranch`: tạo/sửa nhiều bảng, kiểm tra dữ liệu, giờ và trạng thái,
  cảnh báo gỡ dịch vụ, khởi tạo tồn kho.
- `usp_SetBranchServices`: kiểm tra và cập nhật dịch vụ của một chi nhánh;
  được dùng bởi cả Branch API và Services API hiện có.
- `usp_DeleteBranch`: xóa chi nhánh chưa sử dụng và các dòng cấu hình/tồn 0.

Truy vấn đọc và CRUD tiện ích vẫn ở repository. Các API plans, gate, nhân sự,
điều chuyển, lịch PT, thanh toán và toàn bộ index không nằm trong thay đổi này.

## 8. Navbar hội viên và đồng bộ ảnh dịch vụ

1. Máy khác chạy thêm `006_service_images.sql`; `002` đã có cột `SERVICE.image_url`
   nên không chạy lại `002`. Máy local phiên này đã được áp dụng `005`.
2. Quản lý → Danh mục → Dịch vụ → Chỉnh sửa → chọn ảnh JPG/PNG/WebP (tối đa 5 MB).
3. Đợi tải ảnh xong, xem ảnh preview rồi bấm **Lưu**. Tải file chỉ tạo URL ảnh;
   bấm Lưu mới cập nhật dịch vụ trong DB. Có thể nhập URL hoặc Bỏ ảnh.
4. Chuyển vai Hội viên → navbar **Dịch vụ & tiện ích**, hoặc mở `/member/facilities`.
5. Chọn cùng chi nhánh: ảnh dịch vụ giống ảnh đã lưu ở quản lý. Tiện ích hiển thị
   tên, mô tả và icon phù hợp của đúng chi nhánh. Số lượng chỉ hiển thị ở quản lý.
   Tải lại trang để xác nhận dữ liệu còn.
6. Đổi chi nhánh hoặc gán/gỡ dịch vụ, tiện ích ở quản lý rồi quay lại: danh mục
   hội viên cập nhật từ DB. Chi nhánh Tạm đóng được hiển thị rõ trạng thái.

```sql
SELECT service_id, name, description, image_url FROM dbo.SERVICE;
```

Ảnh có sẵn của UI được điền vào DB bằng migration 005 nếu URL đang trống.
Ảnh upload mới nằm trong `server/uploads/services/`; DB lưu URL `/uploads/services/...`.
Giữ thư mục uploads khi khởi động lại hoặc triển khai. Không lưu binary ảnh vào DB.
Tiện ích ở phía hội viên dùng tên/mô tả/icon theo loại (nước uống: chai nước,
Wi-Fi: sóng mạng, tủ đồ: locker...). Số lượng vẫn lưu trong DB và dùng ở quản lý,
nhưng được ẩn trên trang hội viên. Giờ hoạt động và điện thoại hiển thị tách riêng.

Kiểm tra tự động riêng: `npm run test:service-images:db -w server`.

### Thẻ dịch vụ hội viên

Trang `/member/facilities` dùng thẻ ảnh theo lưới 3 cột desktop, tên/mô tả ngắn
và nút **Đi tới cửa hàng**. Bộ chọn Tất cả dịch vụ / Lớp nhóm / PT 1-1 lọc dịch vụ;
Lớp nhóm gồm Yoga và GroupX. Nút Bộ lọc mở lựa chọn chi nhánh và ô tìm kiếm.
Liên kết cửa hàng giữ lại chi nhánh đang xem, đi tới `/member/orders`.
Migration 006 đã rút gọn mô tả dịch vụ/tiện ích và nhận diện cả nội dung do phiên
bản trước của 006 tạo ra; mô tả tùy chỉnh khác vẫn được giữ.
