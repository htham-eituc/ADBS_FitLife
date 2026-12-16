# Module 02 - Dữ liệu và luồng test Web

Web: http://localhost:5173/gate. API dùng DB fitline_hub_test.

## Chi nhánh demo

| Chi nhánh | ID | Điều kiện |
|---|---|---|
| DEMO M02 A - Tất cả dịch vụ | 103 | Mở gần cả ngày, sức chứa 3, cửa 1/2 |
| DEMO M02 B - Chỉ Yoga | 104 | Chỉ Yoga; gói Gym vẫn qua cổng được |
| DEMO M02 Sức chứa 1 | 105 | Chỉ cho 1 người đang ở trong |
| DEMO M02 Tạm đóng | 106 | Không nhận vào mới |
| DEMO M02 Ngoài giờ | 107 | Chỉ mở 00:00:00 - 00:00:01; dùng test ngoài giờ |

## Thẻ hội viên

| Hội viên | ID | Mã thẻ | Trạng thái fixture |
|---|---|---|---|
| DEMO M02 - Hợp lệ | 40 | CARD040 | today |
| DEMO M02 - PT còn buổi | 41 | CARD041 | today |
| DEMO M02 - Vé Spa | 42 | CARD042 | today |
| DEMO M02 - Chưa có gói | 43 | CARD043 | today |
| DEMO M02 - Gói hết hạn | 44 | CARD044 | expired |
| DEMO M02 - PT hết buổi | 45 | CARD045 | zero |
| DEMO M02 - Gói chưa bắt đầu | 46 | CARD046 | future |

## Các bước test

| Bước | Thao tác Web | Kỳ vọng |
|---|---|---|
| 1 | /gate → chọn chi nhánh A, cửa 1 → tìm thẻ Hợp lệ → Quét vào | Thành công, có một lượt trong DB và số đang có mặt tăng 1 |
| 2 | Quét vào lại hoặc đổi sang B và quét vào cùng thẻ | Từ chối lượt đang mở trên toàn hệ thống |
| 3 | Quay lại A, cửa 2 → Quét ra | Ghi giờ ra; số đang có mặt giảm |
| 4 | Thẻ Hợp lệ có Gym → vào B chỉ có Yoga → ra ở B | Vẫn thành công vì cổng chung không xét dịch vụ tại CN |
| 5 | Thử thẻ Chưa có gói, Gói hết hạn, PT hết buổi, Gói chưa bắt đầu | Từ chối, không thêm CHECKIN |
| 6 | Dùng thẻ hợp lệ vào CN Tạm đóng / Ngoài giờ | Từ chối đúng lý do |
| 7 | CN Sức chứa 1: một thẻ hợp lệ vào, thẻ PT khác thử vào | Người thứ hai bị chặn; quét ra người thứ nhất để phục hồi |
| 8 | Chọn tài khoản Vé Spa → Hồ sơ → Gói dịch vụ của bạn; xem còn 1 lượt. Qua cổng và ra rồi xem lại | Qua cổng không trừ vé |
| 9 | Ở Hồ sơ → Gói dịch vụ của bạn → Đã sử dụng vé Spa → xác nhận → tải lại | Còn 0 lượt và nút dùng lại bị khóa; dữ liệu đã lưu DB |
| 10 | Lễ tân → Ra vào, chọn đúng CN; hội viên → Lịch sử → Ra vào | Hiện lượt vừa quét từ DB |
| 11 | Quản lý → Danh mục → Chi nhánh → Chi tiết/Sửa → Cửa kiểm soát | Thêm cửa được; không xóa cửa đã có lịch sử |
| 12 | Quản lý → Danh mục → Gói dịch vụ; mua gói ở quầy và thanh toán | Gói chỉ được cấp sau thanh toán; gia hạn thời hạn không chồng lấn |

Các hồ sơ demo, hóa đơn mô phỏng và gói trên được lưu để test. Script không xóa lịch sử quét hoặc cấp lại vé Spa đã dùng. Module 02 kiểm tra thời gian thực của SQL Server, không nhận thời gian tùy ý từ trình duyệt. Hệ thống đang dùng đổi vai demo, chưa có xác thực/phân quyền tài khoản thực tế.
