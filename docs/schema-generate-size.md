# Ước lượng quy mô dữ liệu để kiểm thử

Đây là **số dòng mục tiêu sau khi tạo dữ liệu**, không phải số dòng cần thêm vào seed hiện có. Mục đích là tạo workload đủ lớn để kiểm tra các truy vấn và đề xuất thiết kế vật lý trong [db-advanced-plan.md](db-advanced-plan.md). Bộ benchmark chính dùng cửa sổ 6 tháng để khớp truy vấn doanh thu 6 tháng và tạo đủ dòng hóa đơn cho benchmark index.

## Cơ sở ước lượng

- Theo bảng thông số nhóm cung cấp, dùng 12 chi nhánh, 60.000 hội viên hiện có, 1.500 hội viên đăng ký mới/tháng, 15.000 hóa đơn/tháng và 360.000 lượt check-in/tháng. Bảng nêu thêm 72.000 khách hàng tổng cộng; schema hiện không có bảng khách chưa đăng ký, nên không sinh nhóm khách này vào `MEMBER`.
- Sinh workload 6 tháng: `MEMBER` có 60.000 dòng cuối kỳ (có thể tạo 51.000 hội viên ban đầu rồi thêm 1.500 hội viên/tháng); `INVOICE` có 90.000 dòng; `CHECKIN` có 2,16 triệu dòng. Hơn 70.000 dòng là yêu cầu cho **một số bảng benchmark**, không phải mọi bảng.
- Các số chưa có trong bảng ảnh (số dòng hóa đơn, line/hóa đơn, tỷ lệ thanh toán thành công, số gói/hội viên) là giả định cho dữ liệu kiểm thử và được ghi tại ghi chú từng bảng.
- 10.500 lượt/ngày trong bảng ảnh chỉ tính lượt quét ở khung giờ cao điểm 17:00–20:00, không phải tổng lượt của cả ngày. Vì vậy con số này không mâu thuẫn với 360.000 lượt/tháng (bình quân 12.000 lượt/ngày); dùng 360.000/tháng để sinh `CHECKIN` và 10.500/ngày làm bối cảnh cho truy vấn một lượt check-in giờ cao điểm.
- Bảng ảnh nêu 390.000 dòng/tháng cho tổng log check-in và lịch sử tập luyện. Schema hiện có `CHECKIN` và `PT_APPOINTMENT`, nhưng chưa có bảng riêng cho lịch sử tập luyện ngoài lịch PT; 360.000 check-in + 3.000 yêu cầu PT/tháng chỉ là khoảng 363.000 dòng/tháng. Cần xác nhận 27.000 dòng/tháng còn lại thuộc bảng/loại sự kiện nào trước khi dùng 390.000 làm tổng sinh dữ liệu.
- Nếu dùng `001_simple_sample_data.sql`, hãy xem số lượng dưới đây là **tổng cuối cùng**; seed đó hiện chỉ tạo 10 chi nhánh và dữ liệu minh họa ít. Dùng cơ sở dữ liệu benchmark riêng, tạo đủ dữ liệu dimension trước rồi mới sinh dữ liệu có khóa ngoại. Seed sản phẩm/gói cho UI không thay thế bộ dữ liệu benchmark.

## Số dòng mục tiêu theo bảng

| Bảng | Mục tiêu | Ghi chú |
|---|---:|---|
| `BRANCH` | 12 | Theo mô tả hệ thống trong đề. |
| `SERVICE` | 5 | Miền dịch vụ nhỏ, cố định. |
| `AMENITY` | 24 | Danh mục tiện ích mẫu. |
| `BRANCH_PHONE` | 24 | Khoảng 2 số điện thoại/chi nhánh. |
| `BRANCH_SERVICE` | 60 | Mỗi chi nhánh có trung bình 5 dịch vụ. |
| `BRANCH_AMENITY` | 120 | Khoảng 10 tiện ích/chi nhánh. |
| `ACCESS_GATE` | 36 | Khoảng 3 cổng/chi nhánh. |
| `SERVICE_PLAN` | 60 | Khoảng 24 gói thời hạn, 24 gói PT và 12 vé Spa. |
| `TERM_PLAN` | 24 | Khớp nhóm gói thời hạn trong `SERVICE_PLAN`. |
| `PT_PLAN` | 24 | Khớp nhóm gói PT trong `SERVICE_PLAN`. |
| `SPA_TICKET` | 12 | Khớp nhóm vé Spa trong `SERVICE_PLAN`. |
| `MEMBER` | 60.000 | Khớp số hội viên hiện có; mô phỏng 1.500 đăng ký mới/tháng trong cửa sổ 6 tháng. |
| `MEMBER_PLAN` | 120.000 | Giả định trung bình 2 gói lịch sử/hội viên; cấp đủ gói PT và gói hợp lệ cho check-in. |
| `TIER` | 3 | Silver, Gold, Platinum; không cần phình dữ liệu miền nhỏ. |
| `MEMBER_YEAR_STAT` | 180.000 | 3 năm thống kê × 60.000 hội viên; hỗ trợ kiểm tra tra cứu theo `(member_id, year)`. |
| `STAFF` | 1.200 | Trung bình 100 nhân viên/chi nhánh. |
| `TRAINER` | 360 | Khoảng 30 HLV/chi nhánh. |
| `WORK_ASSIGNMENT` | 2.400 | Trung bình 2 giai đoạn công tác/nhân viên. |
| `SALARY_HISTORY` | 3.600 | Trung bình 3 mốc lương/nhân viên. |
| `COMMISSION_RATE` | 60 | 5 năm × 12 tháng. |
| `PRODUCT` | 500 | Danh mục sản phẩm bán lẻ; chưa cần 70.000 dòng. |
| `STOCK` | 6.000 | 12 chi nhánh × 500 sản phẩm. |
| `INVOICE` | 90.000 | 15.000 hóa đơn/tháng × 6 tháng; phù hợp 12.000 khách giao dịch/tháng × 1,25 hóa đơn. |
| `PAYMENT_TXN` | 94.500 | Giả định trung bình 1,05 lần thanh toán/hóa đơn để có một phần thất bại/thử lại. |
| `INVOICE_LINE` | 180.000 | Giả định trung bình 2 dòng/hóa đơn. |
| `PLAN_LINE` | 108.000 | Giả định 60% dòng hóa đơn là gói dịch vụ. |
| `PRODUCT_LINE` | 72.000 | Giả định 40% dòng hóa đơn là sản phẩm; tổng hai subtype bằng `INVOICE_LINE`. |
| `POINT_TRANSACTION` | 85.500 | Giả định 95% hóa đơn thanh toán thành công, một giao dịch điểm/hóa đơn thành công. |
| `STOCK_RECEIPT` | 6.000 | Giả định 500 phiếu nhập/chi nhánh trong cửa sổ 6 tháng. |
| `STOCK_RECEIPT_LINE` | 18.000 | Trung bình 3 dòng/phiếu nhập. |
| `CHECKIN` | 2.160.000 | 360.000 lượt/tháng × 6 tháng; bảng trọng tâm cho lịch sử, báo cáo và phân vùng. |
| `SPA_USAGE` | 15.000 | Giả định lượt dùng vé Spa; mỗi `member_plan_id` tối đa một dòng theo khóa chính hiện tại. |
| `PT_APPOINTMENT` | 18.000 | 3.000 yêu cầu đặt lịch/tháng × 6 tháng; khoảng 2.400 buổi hoàn thành/tháng. |
| `TRAINER_REVIEW` | 10.800 | Giả định 75% × 2.400 buổi hoàn thành/tháng × 6 tháng có đánh giá. |

## Lưu ý khi sinh dữ liệu

- Giữ đúng quan hệ khóa ngoại và quy tắc nghiệp vụ: `PLAN_LINE`/`PRODUCT_LINE` phải khớp loại của `INVOICE_LINE`; giao dịch điểm phải thuộc hóa đơn đã thanh toán; check-in dùng cổng và gói phù hợp chi nhánh; lịch PT phải nằm trong thời gian HLV được phân công.
- Chia `CHECKIN` đều theo tháng, theo chi nhánh và theo giờ; giữ một tỷ lệ nhỏ lượt chưa checkout để kiểm tra truy vấn người đang ở trong chi nhánh. Không để một hội viên có nhiều lượt check-in còn mở vì `UX_CHECKIN_open_member` đang áp dụng.
- Phân bố hóa đơn theo ngày và trạng thái; có dữ liệu thanh toán thành công, thất bại, nhiều dòng hóa đơn và nhiều chi nhánh để báo cáo theo tháng/chi nhánh không chỉ đọc một nhóm dữ liệu. Hình mẫu cho 1,25 hóa đơn/khách/tháng; giả định 2 mặt hàng/hóa đơn là riêng biệt.
- Các bảng dimension nhỏ như `BRANCH`, `SERVICE`, `TIER`, `ACCESS_GATE` và `PRODUCT` giữ kích thước nhỏ. Dùng khóa chính/khóa duy nhất đang có; chỉ thêm chỉ mục phụ nếu truy vấn đo được chứng minh cần chúng.
- Các bảng từ 70.000 dòng trở lên là lựa chọn cho benchmark chỉ mục. Không cần ép `WORK_ASSIGNMENT`, `STOCK`, `COMMISSION_RATE` hay các bảng danh mục lên ngưỡng đó.
