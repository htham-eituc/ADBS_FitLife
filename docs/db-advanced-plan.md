# Kế hoạch thiết kế vật lý nâng cao và bằng chứng đánh giá

> Tài liệu kế hoạch ghi lại baseline và các đề xuất trước thực nghiệm. Bản nộp
> hiện có CHECKIN partition/index/hourly summary tại 003_optimized_schema.sql
> phần 3; định nghĩa chức năng cuối cùng nằm trong 002_finalize_schema.sql.
> Các đoạn “chưa có” bên dưới mô tả baseline, không phải trạng thái sau cài 003.

Tài liệu này đối chiếu 5 vấn đề và các truy vấn gợi ý trong `2627-CSDLNC-DA.CLC.pdf` với migration và repository hiện có. Bộ kích thước kiểm thử được ghi tại [schema-generate-size.md](schema-generate-size.md). Đề yêu cầu xây dựng 8–10 kịch bản có tần suất, kiểm thử dữ liệu lớn cho một số bảng và chụp bằng chứng có/không áp dụng giải pháp.

## Phần nhóm đã có trong mã nguồn

| Hạng mục | Phần đã làm | Trạng thái cần lưu ý |
|---|---|---|
| 1. Nghẽn check-in | `002_finalize_schema.sql`: `usp_GateCheckIn`, `usp_GateCheckOut`, `vw_CheckinHistory`, `vw_BranchOccupancy`; xác thực cổng, chi nhánh, gói hợp lệ, sức chứa và lượt đang mở. `001_create_schema.sql` có `UX_CHECKIN_open_member`. | Chưa có chỉ mục truy vấn lịch sử theo thời gian/chi nhánh và chưa có phân vùng `CHECKIN`. View occupancy đếm trực tiếp từ log. Check-in khóa tuần tự theo chi nhánh bằng `sp_getapplock`. |
| 2. Xung đột đặt PT | `001_create_schema.sql` có `UX_PT_APPOINTMENT_trainer_slot`; `002_finalize_schema.sql` có `UX_PT_APPOINTMENT_member_slot`, `usp_CreatePtAppointment` và các thủ tục hủy/hoàn tất. | Hai unique filtered index là hàng rào cuối chống trùng lịch. Khóa ứng dụng trong procedure theo khóa hội viên; xung đột cùng HLV giữa hai hội viên khác nhau được chặn bởi unique index. |
| 3. Log và báo cáo | `003_optimized_schema.sql` tạo `IX_INVOICE_report_paid`, `IX_INVOICE_member_history`, `IX_POINT_TRANSACTION_history`. `reportRepository.js` có doanh thu theo thời gian/chi nhánh và gói bán chạy 6 tháng. | Không tạo index trùng. Chưa có phân vùng `CHECKIN` hoặc bảng tổng hợp occupancy/doanh thu; occupancy hiện đếm trực tiếp từ log. |
| 4. Hội viên thân thiết | `MEMBER_YEAR_STAT` lưu điểm/chi tiêu theo `(member_id, year)`; `POINT_TRANSACTION` lưu điểm từng hóa đơn. `invoiceRepository.js` tăng thống kê năm trong transaction. | Cơ chế cập nhật tăng dần đã có; cần đối chiếu quy tắc năm dương lịch với yêu cầu 12 tháng và kiểm tra giao dịch đồng thời. |
| 5. Lịch sử nhân sự | `WORK_ASSIGNMENT` có PK `(staff_id, start_date)`, `UX_WORK_ASSIGNMENT_active`; `usp_TransferStaff` đóng phân công cũ và thêm phân công mới. `usp_CreatePtAppointment` kiểm tra phân công tại ngày hẹn. | PK hiện tại hỗ trợ tra cứu nhân viên theo thời điểm. Ghi trực tiếp ngoài procedure vẫn có thể tạo khoảng ngày chồng lấn. |

## 5 vấn đề hệ thống theo thứ tự đề bài

### 1. Nghẽn check-in giờ cao điểm

**Truy vấn cần đo.** Một lần gọi `usp_GateCheckIn`: tra `MEMBER.card_code`; xác thực gói qua `vw_MemberPlanStatus`/`MEMBER_PLAN`; kiểm tra dịch vụ tại chi nhánh; đếm check-in chưa checkout theo chi nhánh; tìm lượt đang mở theo hội viên; cuối cùng ghi `CHECKIN`. Đo thời gian hoàn tất của đúng một lượt check-in và đối chiếu mục tiêu dưới 50 ms trong đề. Không chạy stress test cho S1. Lượt 10.500/ngày là khối lượng ở khung 17:00–20:00, không phải số request đồng thời.

**Nhóm đã làm.** `MEMBER.card_code` có unique constraint; `UX_CHECKIN_open_member` phục vụ tra lượt mở và bảo đảm tối đa một lượt mở/hội viên. Thủ tục kiểm tra nghiệp vụ và khóa theo chi nhánh để đếm sức chứa an toàn. Tuy nhiên `MEMBER_PLAN` hiện chỉ có PK trên `member_plan_id`, và các truy vấn check-in theo chi nhánh/thời gian chưa có chỉ mục phụ phù hợp.

**Đề xuất kiểm thử.** Với bộ dữ liệu ở `schema-generate-size.md`, so sánh kế hoạch thực thi trước/sau các chỉ mục phụ dưới đây; chỉ giữ chỉ mục có cải thiện đọc/độ trễ mà không làm tăng ghi quá mức:

```sql
CREATE INDEX IX_MEMBER_PLAN_member_start
ON dbo.MEMBER_PLAN(member_id, start_date)
INCLUDE(plan_code, status, remaining_sessions);

CREATE INDEX IX_CHECKIN_open_branch
ON dbo.CHECKIN(branch_id)
INCLUDE(member_id)
WHERE check_out_time IS NULL;

CREATE INDEX IX_CHECKIN_branch_time
ON dbo.CHECKIN(branch_id, check_in_time)
INCLUDE(member_id, check_out_time, entry_gate_no, exit_gate_no);

CREATE INDEX IX_CHECKIN_member_time
ON dbo.CHECKIN(member_id, check_in_time DESC)
INCLUDE(branch_id, entry_gate_no, exit_gate_no, check_out_time);
```

Phân vùng `CHECKIN` theo tháng của `check_in_time` là lựa chọn cho log lớn, lọc lịch sử và lưu trữ/loại bỏ dữ liệu theo thời gian. Phân vùng không tự làm truy vấn tra thẻ nhanh hơn khi truy vấn không lọc theo ngày; giữ chỉ mục lượt mở toàn cục để hỗ trợ xác thực hội viên. Cần thiết kế PK/clustered index và filtered index theo cách SQL Server cho phép với partition key, rồi đo partition elimination trước khi chốt. `vw_BranchOccupancy` hiện đếm trực tiếp trên log; nếu truy vấn occupancy theo giờ/chi nhánh vẫn chậm, thử bảng tổng hợp theo `(branch_id, bucket_start)` cho lượt vào và số người hiện diện từng giờ, cập nhật theo batch sau giờ đã đóng. Đối chiếu tổng hợp với log gốc và ghi rõ độ trễ dữ liệu.

Nếu thời gian của lượt check-in đơn vượt 50 ms, xem actual plan và thời gian từng bước để xác định phần chậm, bao gồm `sp_getapplock`. Partition không giúp tra thẻ hay bỏ khóa tuần tự trong luồng check-in.

**Bằng chứng trước/sau.** Với S1, lưu actual execution plan, `SET STATISTICS IO, TIME ON`, elapsed time của một lần gọi và kết quả check-in; chụp thời gian trước/sau và đối chiếu ngưỡng 50 ms. Không yêu cầu p50/p95/p99 hoặc stress test. Với truy vấn occupancy/history, chụp plan, IO, CPU và elapsed time; với partition, chụp partition được đọc cho truy vấn theo tháng và số dòng từng partition. Kết quả phải giữ nguyên về nghiệp vụ.

### 2. Xung đột đặt lịch HLV

**Truy vấn cần đo.** Use case 2 session cùng insert một `(trainer_id, appt_date, start_time)`; thêm trường hợp cùng `member_plan_id`, ngày, giờ. Đo truy vấn kiểm tra lịch trong `usp_CreatePtAppointment` và thao tác insert.

**Nhóm đã làm.** `UX_PT_APPOINTMENT_trainer_slot` unique filtered theo `(trainer_id, appt_date, start_time)` với `status <> N'Hủy'`; `UX_PT_APPOINTMENT_member_slot` unique filtered theo `(member_plan_id, appt_date, start_time)` với trạng thái chưa hủy. Procedure kiểm tra gói PT, lịch công tác, giờ chi nhánh và xung đột. Unique index là đảm bảo cuối cùng khi hai session chạy đua; không cần tạo index tương tự lần nữa.

**Bằng chứng trước/sau.** Dùng database thử nghiệm riêng: lưu định nghĩa hai filtered unique index từ `sys.indexes`/`sys.index_columns`; mở hai session và gửi cùng slot đồng thời. Chụp kết quả cho thấy tối đa một lịch không hủy được ghi, session còn lại nhận lỗi conflict; kiểm tra không có cặp trùng sau transaction. So sánh với bản baseline chỉ trong database thử nghiệm không có ràng buộc để minh họa nguy cơ overbooking. Ghi độ trễ insert và lock wait; ưu tiên chứng minh tính đúng đắn, không kỳ vọng unique index làm nhanh mọi truy vấn lịch.

### 3. Log tăng nhanh, báo cáo occupancy/doanh thu chậm

**Truy vấn cần đo.** Đếm lượt vào và số người hiện diện theo giờ/chi nhánh; lọc hóa đơn đã thanh toán theo `paid_at` rồi tổng hợp doanh thu; lọc 6 tháng gần nhất, nối `INVOICE`–`INVOICE_LINE`–`PLAN_LINE` và nhóm theo gói.

**Nhóm đã làm.** `003_optimized_schema.sql` đã có `IX_INVOICE_report_paid(status, paid_at, branch_id) INCLUDE(invoice_id, discount)` và `IX_INVOICE_member_history(member_id, created_at) INCLUDE(branch_id, status)`. PK `(invoice_id, line_no)` của `INVOICE_LINE` phục vụ lấy dòng hóa đơn theo hóa đơn. Đây là các index cần giữ và benchmark, không nhân bản. Hiện chưa có partition hoặc bảng tổng hợp. Câu báo cáo finance đã dùng điều kiện ngày dạng nửa mở (`>= @from`, `< DATEADD(day,1,@to)`), thuận lợi hơn việc bọc cột ngày trong hàm.

**Đề xuất.** Phân vùng tháng cho `CHECKIN` như vấn đề 1. Dùng bảng tổng hợp occupancy theo chi nhánh/giờ nếu truy vấn raw log chưa đạt mục tiêu; chỉ tổng hợp các bucket đã kết thúc hoặc chấp nhận độ trễ rõ ràng. Với doanh thu, trước tiên đo index `IX_INVOICE_report_paid` hiện có trên bộ benchmark 90.000 hóa đơn (15.000/tháng × 6 tháng). Nếu báo cáo tổng hợp toàn kỳ vẫn đọc quá nhiều dòng, thử bảng `BRANCH_DAILY_REVENUE` được làm mới theo batch/đối soát từ invoice đã thanh toán; mức ngày hỗ trợ cộng gộp thành tháng/quý/năm. Không thêm partition cho `INVOICE` khi chưa có bằng chứng về lợi ích lọc thời gian/quản trị lưu trữ; partition không thay thế index hay tổng hợp.

**Bằng chứng trước/sau.** Chạy cùng truy vấn occupancy, doanh thu và top gói với cùng khoảng ngày, chi nhánh, dữ liệu và tham số; lưu actual plan, IO, CPU và thời gian. Chụp index được dùng và partition elimination của truy vấn theo tháng. Nếu dùng bảng tổng hợp, kèm truy vấn đối chiếu số hóa đơn/tổng doanh thu hoặc occupancy với nguồn, sai số phải bằng 0 cho bucket đã đóng; ghi cả độ trễ cập nhật và thời gian cập nhật.

### 4. Tính lại hạng và điểm làm chậm thanh toán

**Truy vấn cần đo.** Khi xác nhận thanh toán: lấy chi tiêu năm hiện tại, tạo giao dịch thanh toán/điểm, cập nhật thống kê năm và trả hạng trước/sau; truy vấn thống kê năm, lịch sử điểm và phân bổ tier.

**Nhóm đã làm.** Luồng `confirmPayment` trong `server/src/repositories/invoiceRepository.js` lấy dòng `MEMBER_YEAR_STAT` hiện tại, sau đó `recordPayment` tăng `points` và `spending` trong cùng transaction với `INVOICE` và `POINT_TRANSACTION`; nó không tính lại SUM hóa đơn 12 tháng. `MEMBER_YEAR_STAT` có PK `(member_id, year)`, hỗ trợ đọc/cập nhật đúng hội viên-năm. `POINT_TRANSACTION.invoice_id` unique ngăn ghi điểm lặp cho một hóa đơn. `IX_POINT_TRANSACTION_history` đã có trong 003_optimized_schema.sql phần 1.

**Quy tắc thời gian cần chốt.** Repository đang dùng `YEAR(GETDATE())`, tức năm dương lịch. Nếu yêu cầu nghiệp vụ là rolling 12 tháng tính từ ngày thanh toán, tổng của năm dương lịch không tương đương ở thời điểm đầu/cuối năm; cần đổi cách khóa/tổng hợp trước khi chốt báo cáo hạng.

**Đề xuất.** Giữ cập nhật tăng dần và khóa hàng hiện tại; đo độ trễ thanh toán, không thêm index vào `TIER` (3 dòng) hoặc tạo bản sao index cho `MEMBER_YEAR_STAT`. Kiểm tra transaction rollback không để lại điểm khi thanh toán thất bại và hai thanh toán đồng thời của một hội viên không làm mất cập nhật. Chỉ xem xét thêm cấu trúc tổng hợp nếu truy vấn phân bổ hạng đo trên 60.000 hội viên vẫn chậm.

**Bằng chứng trước/sau.** Trên cùng bộ dữ liệu, so sánh baseline tính tổng hóa đơn 12 tháng với luồng cập nhật tăng dần hiện có. Chụp actual plan/IO/time và thời gian hoàn tất thanh toán; dùng một hội viên có nhiều hóa đơn để đối chiếu `MEMBER_YEAR_STAT` với `SUM` từ hóa đơn thanh toán và kiểm tra điểm theo quy tắc 1 điểm/100.000 VNĐ. Chạy hai thanh toán đồng thời cho cùng hội viên, lưu tổng chi tiêu/điểm trước-sau và đảm bảo không mất cập nhật hoặc ghi trùng giao dịch điểm.

### 5. Lịch sử điều chuyển, lương và hoa hồng HLV

**Truy vấn cần đo.** Với mỗi buổi đã hoàn thành, nối lịch hẹn với nhân viên và tìm phân công có `staff_id` trùng, `start_date <= appt_date` và `end_date IS NULL OR end_date >= appt_date`; tính tổng buổi/hoa hồng theo chi nhánh và tháng. Đo thêm lấy mức lương có `effective_date` mới nhất nhưng không sau ngày tính lương.

**Nhóm đã làm.** `WORK_ASSIGNMENT` lưu ngày bắt đầu/kết thúc, chi nhánh và chức vụ; PK `(staff_id, start_date)` hỗ trợ seek theo nhân viên và thời điểm. `UX_WORK_ASSIGNMENT_active` chỉ cho một phân công đang hoạt động/nhân viên. `usp_TransferStaff` quản lý chuyển công tác; `usp_CreatePtAppointment` kiểm tra chi nhánh công tác tại ngày hẹn. `SALARY_HISTORY` có PK `(staff_id, effective_date)` để tra mức lương theo thời điểm. Lịch hẹn cũng lưu `branch_id` tại lúc đặt và chỉ được tạo khi HLV được phân công tới chi nhánh đó.

**Đề xuất.** Không thêm index phụ vào `WORK_ASSIGNMENT` hay `SALARY_HISTORY` ở quy mô vài nghìn dòng; khóa chính hiện tại đã khớp truy vấn lịch sử theo một nhân viên. Benchmark 6 tháng tạo khoảng 18.000 lịch PT, nên chưa mặc định thêm index báo cáo; chỉ thử chỉ mục có lọc dưới đây khi actual plan và số liệu lớn hơn chứng minh cần thiết:

**Cài đặt S5.** 002_finalize_schema.sql bao gồm `usp_GetPtCommissions` dùng chung cho API
`GET /api/pt/commissions` và script TV2 `02-measure.sql`: tháng theo `appt_date`,
chi nhánh theo phân công HLV có hiệu lực, chỉ tính buổi hoàn thành, nhân mức
hoa hồng mỗi buổi của tháng tương ứng. Thiếu/trùng phân công hoặc thiếu mức
hoa hồng thì báo lỗi, không trả tổng thiếu. Phải áp dụng 016 trước khi dùng app
đã cập nhật. Xem `database/benchmark/TV2/evidence/s2_s5.md` và script kiểm tra
`06-s5-correctness-tests.sql` để tái lập bằng chứng đúng đắn.

```sql
CREATE INDEX IX_PT_APPOINTMENT_completed_branch_date
ON dbo.PT_APPOINTMENT(branch_id, appt_date, trainer_id)
INCLUDE(appointment_id, member_plan_id)
WHERE status = N'Đã hoàn thành';
```

Procedure là đường ghi bắt buộc để bảo đảm lịch sử liền mạch; rà soát các lệnh ghi trực tiếp có thể tạo khoảng ngày chồng lấn. Nếu báo cáo cần phân loại theo chi nhánh tại thời điểm buổi tập, đối chiếu `PT_APPOINTMENT.branch_id` với phân công hiệu lực ngày đó và nêu rõ quy tắc xử lý khi dữ liệu lệch.

**Bằng chứng trước/sau.** Tạo một HLV có ít nhất hai giai đoạn phân công ở hai chi nhánh; lưu kết quả truy vấn as-of trước và sau ngày điều chuyển, lịch hẹn hoàn thành và tổng buổi/hoa hồng theo từng chi nhánh. Chụp plan/IO/time trước và sau index báo cáo nếu có cài; chứng minh `WORK_ASSIGNMENT` dùng seek theo PK. Thử truy vấn không có phân công hiệu lực và dữ liệu khoảng ngày chồng lấn để kiểm tra quy tắc toàn vẹn.

## Phạm vi TV2 sau đo sơ bộ

TV2 kiểm tra tính đúng cho S2 (đặt lịch đồng thời, không trùng slot),
S5 (hoa hồng theo phân công có hiệu lực), S6 và S9; đo hiệu năng riêng S6/S9.
Giữ unique index hiện có; không yêu cầu ảnh thời gian/plan cho từng truy vấn
kiểm tra slot; S5 chỉ kiểm tra tính đúng, không triển khai tối ưu hiệu năng.

S6 — lịch sử PT của hội viên — là một trong hai hướng khảo sát hiệu năng. Lần đo
ban đầu có elapsed 117 ms, CPU hiển thị 0 ms và 145 logical reads trên
`PT_APPOINTMENT`; một lần đo chưa đủ kết luận có nghẽn. Đo lại riêng S6 với cùng
hội viên/dữ liệu, xem actual plan rồi mới thử index theo `member_plan_id` nếu
có cơ sở. Chỉ giữ khi kết quả không đổi và lợi ích đọc hợp lý so với chi phí
lưu trữ/ghi.

S9 đo riêng truy vấn số buổi hoàn thành/điểm đánh giá theo chi nhánh tổ chức.
Lần đo bổ sung có elapsed 125 ms, CPU hiển thị 0 ms và có physical/read-ahead
reads; cần warm-up và đo lại cùng chi nhánh/khoảng ngày, xem actual plan trước
khi đề xuất index hay sửa truy vấn. Chụp kết quả, IO/TIME và plan cho S6/S9;
giữ nguyên kết quả nghiệp vụ khi so sánh. Xem `database/benchmark/TV2/README.md`.

## 10 kịch bản sử dụng

Các kịch bản dưới đây được gom từ 5 vấn đề bắt buộc và các truy vấn thống kê trong đề. Mã S được dùng để liên kết truy vấn với bằng chứng.

| ID | Kịch bản | Vấn đề liên quan | Phương án dùng chung | Phụ trách | Nhịp chạy minh họa |
|---|---|---|---|---|---|
| S1 | Một hội viên check-in bằng thẻ/QR; đo thời gian xử lý của một lần gọi. | 1. Nghẽn check-in | A1 | TV1 (toàn luồng); TV3 (tra gói) | Một lần đo trước và sau tối ưu; không stress test. |
| S2 | Hai session đặt cùng một HLV/khung giờ; xác minh không overbooking và HLV đủ điều kiện công tác tại chi nhánh. | 2. Trùng lịch; 5. Kiểm tra HLV đang thuộc chi nhánh nào | A3 (slot), A8 (phân công) | TV2 (slot), TV3 (phân công) | Hai request đồng thời cho cùng slot. |
| S3 | Occupancy theo giờ/chi nhánh và doanh thu theo ngày/tháng/quý/năm, ở chi nhánh hoặc toàn hệ thống. | 3. Log tăng nhanh, báo cáo chậm | A2 (occupancy), A4 (doanh thu) | TV1 (occupancy), TV4 (doanh thu) | Tra cứu vận hành hằng ngày; tổng hợp doanh thu cuối tháng. |
| S4 | Thanh toán cập nhật điểm/chi tiêu; xem lịch sử điểm và phân bổ hạng. | 4. Tính hạng và điểm | A5 | TV4 | Mỗi thanh toán thành công; báo cáo hạng hằng ngày hoặc cuối kỳ. |
| S5 | Điều chuyển nhân viên và tính hoa hồng theo chi nhánh hiệu lực tại ngày làm việc. | 5. Lịch sử điều chuyển/lương/hoa hồng | A8 (lịch sử), A6 (truy vấn hoa hồng) | TV3 (lịch sử); TV2 (truy vấn hoa hồng) | Khi điều chuyển; đối soát hoa hồng/lương hằng tháng. |
| S6 | Danh sách check-in theo giờ/ngày, lịch sử tập và lịch hẹn PT của một hội viên. | Truy vấn gợi ý cấp chi nhánh; liên quan 1 và 3 | A2 (check-in), A6 (lịch PT) | TV1 (check-in), TV2 (lịch PT) | Tra cứu theo yêu cầu. |
| S7 | Gói/sản phẩm bán chạy theo chi nhánh và gói dịch vụ doanh thu cao nhất 6 tháng. | Truy vấn gợi ý cấp chi nhánh/công ty; liên quan 3 | A4 | TV4 | Tra cứu hằng ngày; tổng hợp cấp công ty cuối tháng. |
| S8 | Báo cáo tồn kho sản phẩm tại chi nhánh. | Truy vấn gợi ý cấp chi nhánh | A7 | TV3 | Tra cứu hằng ngày, đối soát định kỳ. |
| S9 | Hiệu suất HLV: số buổi hoàn thành và điểm đánh giá. | Truy vấn gợi ý cấp chi nhánh; dùng chung lịch PT với S5 | A6 | TV2 | Đối soát theo kỳ lương/hoa hồng hằng tháng. |
| S10 | Hội viên sắp hết hạn gói hoặc lâu ngày chưa quay lại. | Truy vấn gợi ý cấp chi nhánh; dùng chung đường tra cứu với 1 | A1, A2 | TV1 (lâu ngày chưa quay lại); TV3 (gói sắp hết hạn) | Danh sách nhắc việc hằng ngày. |

### Phương án được nhiều kịch bản dùng chung

Các phương án dưới đây chỉ cài/đánh giá một lần cho mỗi đối tượng; các kịch bản liên quan dùng lại cùng index, procedure hoặc đường truy vấn.

| Mã | Phương án và đối tượng | Kịch bản dùng chung | Trạng thái |
|---|---|---|---|
| A1 | Xác thực hội viên/gói và lượt đang mở: unique `MEMBER.card_code`, `IX_MEMBER_PLAN_member_start`, `UX_CHECKIN_open_member`, chỉ mục filtered `IX_CHECKIN_open_branch`. | S1, S10 | Unique card và `UX_CHECKIN_open_member` đã có; hai index còn lại là đề xuất cần đo. TV1 sở hữu đường check-in; TV3 sở hữu tra cứu gói/hạn gói. |
| A2 | Log check-in: `IX_CHECKIN_branch_time`, `IX_CHECKIN_member_time`; phân vùng tháng và bảng tổng hợp giờ chỉ phục vụ truy vấn lịch sử/báo cáo có lọc thời gian. | S3, S6, S10 | Chưa cài index thời gian, partition hoặc bảng tổng hợp. S10 dùng đường tra cứu hội viên gần nhất; S1 không được tính là lợi ích của partition. |
| A3 | Chặn trùng lịch: unique filtered indexes theo HLV-slot/hội viên-slot và phần kiểm tra slot trong `usp_CreatePtAppointment`. | S2 | Hai index và procedure đã có; không tạo lại index duy nhất. TV2 sở hữu phần này. |
| A4 | Báo cáo hóa đơn: `IX_INVOICE_report_paid` và PK `(invoice_id, line_no)` để lọc hóa đơn rồi lấy dòng hàng. | S3, S7 | Index hiện có trong 003_optimized_schema.sql phần 1; đo trước khi cân nhắc index khác. |
| A5 | Loyalty: PK `MEMBER_YEAR_STAT(member_id, year)`, `POINT_TRANSACTION` và cập nhật tăng dần trong transaction thanh toán. | S4 | Đã có trong schema và repository; kiểm tra tính đúng và thời gian cập nhật. |
| A6 | Lịch sử/báo cáo PT và hoa hồng: `PT_APPOINTMENT`, nối `TRAINER_REVIEW` cho điểm đánh giá và `WORK_ASSIGNMENT` để xác định chi nhánh theo ngày tập. Đường đọc lịch sử theo hội viên khác đường tổng hợp theo chi nhánh/ngày. | S5, S6, S9 | PK `TRAINER_REVIEW(appointment_id)` đã có; index PT riêng cho từng đường truy vấn chỉ thử khi plan/row count chứng minh cần. TV2 sở hữu truy vấn; TV3 cung cấp lịch sử phân công. |
| A7 | Tồn kho theo chi nhánh/sản phẩm bằng PK `STOCK(branch_id, product_id)`. | S8 | Đã có; không thêm index phụ cho bảng nhỏ nếu chưa có bằng chứng. TV3 sở hữu báo cáo tồn kho. |
| A8 | Lịch sử công tác/lương: `WORK_ASSIGNMENT`, `SALARY_HISTORY`, `COMMISSION_RATE`; xác định phân công hiệu lực theo ngày tập và kiểm tra phân công khi đặt lịch. | S2, S5 | PK, filtered index hiện có và `usp_TransferStaff`; không thêm index cho bảng lịch sử nhỏ nếu chưa có bằng chứng. TV3 sở hữu dữ liệu/phân công hiệu lực. |

## Đối chiếu danh sách truy vấn/thống kê gợi ý trong đề (không cần quan tâm, note ra xem đủ chưa thôi)

PDF đặt nhóm truy vấn này dưới mục **gợi ý**, nên không bắt buộc triển khai toàn bộ. Bảng dưới đây chỉ đối chiếu từng gợi ý với các use case S1–S10 nhóm đang chọn; nhóm có thể bỏ hoặc thay truy vấn ngoài phạm vi thực tế. Yêu cầu bắt buộc là mô tả 8–10 kịch bản sử dụng có liên quan và tần suất truy vấn tương ứng; danh sách này là nguồn để chọn truy vấn.

### Cấp chi nhánh

| Thứ tự/yêu cầu trong đề | Kịch bản | Phụ trách | Truy vấn/đối tượng | Thiết kế và bằng chứng |
|---|---|---|---|---|
| 1. Doanh thu theo ngày/tháng/quý/năm | S3 | TV4 | `reportRepository.finance`; lọc hóa đơn đã thanh toán theo khoảng `paid_at`, nhóm theo thời gian/chi nhánh. | Dùng `IX_INVOICE_report_paid` đã có; so sánh plan, IO, CPU và elapsed time cho từng khoảng ngày. |
| 2. Hội viên check-in trong ngày theo khung giờ | S6 | TV1 | `vw_CheckinHistory`/`CHECKIN`, lọc chi nhánh và khoảng `check_in_time`. | Đo `IX_CHECKIN_branch_time`; giữ điều kiện ngày dạng khoảng nửa mở để hỗ trợ seek/partition elimination. |
| 3. Gói tập/sản phẩm bán chạy nhất | S7 | TV4 | `INVOICE`, `INVOICE_LINE`, `PLAN_LINE`, `PRODUCT_LINE`; nhóm số lượng/doanh thu theo chi nhánh. | Bắt đầu với index hóa đơn hiện có và PK dòng hóa đơn; chỉ thêm index nếu actual plan trên dữ liệu lớn chứng minh cần. |
| 4. Tồn kho thực phẩm/phụ kiện | S8 | TV3 | `STOCK` theo `branch_id`, nối `PRODUCT`. | PK `(branch_id, product_id)` đã phù hợp; không thêm index phụ đại trà cho bảng nhỏ. |
| 5. Lịch sử tập/lịch hẹn PT của hội viên | S6 | TV1 (check-in), TV2 (lịch PT) | Check-in theo `member_id`; lịch PT nối qua các gói hội viên. | TV1 đo `IX_CHECKIN_member_time`; TV2 dùng tập dữ liệu hiện có và chỉ thêm index PT nếu plan chứng minh cần. |
| 6. Hiệu suất HLV: buổi dạy và điểm đánh giá | S9 | TV2 | `PT_APPOINTMENT` đã hoàn thành nối `TRAINER_REVIEW`, nhóm theo chi nhánh/HLV. | PK review theo `appointment_id`; chỉ thử index filtered theo chi nhánh/ngày khi actual plan và quy mô thực tế biện minh. |
| 7. Gói sắp hết hạn/hội viên lâu ngày chưa quay lại | S10 | TV3 (gói hết hạn), TV1 (lâu ngày chưa quay lại) | `vw_MemberPlanStatus`, `vw_MemberSummary` và check-in gần nhất. | TV3 đo `IX_MEMBER_PLAN_member_start`; TV1 đo `IX_CHECKIN_member_time`; kiểm tra đủ cả hai nhóm kết quả. |

### Cấp công ty/Ban giám đốc

| Thứ tự/yêu cầu trong đề | Kịch bản | Phụ trách | Truy vấn/đối tượng | Thiết kế và bằng chứng |
|---|---|---|---|---|
| 1. Doanh thu toàn hệ thống và so sánh chi nhánh | S3 | TV4 | Cùng truy vấn doanh thu cấp chi nhánh, bỏ bộ lọc một chi nhánh và nhóm/xếp hạng toàn hệ thống. | Dùng `IX_INVOICE_report_paid`; so sánh cùng khoảng thời gian và tổng đối chiếu từ hóa đơn đã thanh toán. |
| 2. Gói dịch vụ doanh thu cao nhất trong 6 tháng gần nhất | S7 | TV4 | Join hóa đơn đã thanh toán với các dòng gói, nhóm theo `plan_code`. | Dùng index hóa đơn và PK dòng hóa đơn hiện có; chụp actual plan/IO/time, chỉ thêm index theo kết quả đo. |
| 3. Tỷ lệ phân bổ Silver/Gold/Platinum | S4 | TV4 | `MEMBER` nối `MEMBER_YEAR_STAT` theo hội viên/năm và `TIER`. | PK `(member_id, year)` đã hỗ trợ lookup; không thêm index vào `TIER` ba dòng. Đối chiếu tổng số hội viên giữa các hạng. |
| 4. Điều chuyển, cập nhật lương và tính hoa hồng | S5 | TV3 (điều chuyển/lương), TV2 (truy vấn hoa hồng) | `WORK_ASSIGNMENT`, `SALARY_HISTORY`, lịch PT hoàn thành và `COMMISSION_RATE`. | TV3 kiểm tra lịch sử hiệu lực; TV2 tính tổng theo chi nhánh tại ngày tập. Không thêm index cho bảng lịch sử nhỏ nếu chưa có bằng chứng. |

## Phân công cho nhóm 4 thành viên

Thay nhãn TV1–TV4 bằng tên thành viên. Mỗi thành viên là người chịu trách nhiệm tối ưu phần được giao, tự chạy các kịch bản trong phần đó và chụp đủ kết quả trước/sau tương ứng.

| Thành viên | Phần tối ưu và vấn đề | Kịch bản phụ trách | Bằng chứng người đó phải chụp |
|---|---|---|---|
| TV1 | A1 (check-in)/A2: xác thực cổng, truy vấn log check-in, phân vùng/tổng hợp occupancy. Vấn đề 1 và phần occupancy/log của vấn đề 3. | S1 toàn luồng; S3 occupancy; S6 check-in; S10 phần lâu ngày chưa quay lại. | S1: một lần check-in, thời gian hoàn tất trước/sau và so với 50 ms. S3/S6/S10: actual plan, IO/TIME, elapsed time và kết quả trước/sau cho index/partition/bảng tổng hợp nếu có. |
| TV2 | A3/A6: unique slot PT, lịch sử/lịch hẹn PT, hiệu suất HLV và truy vấn hoa hồng theo buổi. Vấn đề 2 và phần tính hoa hồng của vấn đề 5. | S2 phần chống trùng; S5 phần truy vấn hoa hồng; S6 phần lịch PT; S9. | S2: hai session cùng slot, một thành công và một bị chặn. S5/S6/S9: hoa hồng theo chi nhánh/ngày tập, lịch sử/buổi PT, điểm đánh giá và actual plan/IO/TIME. |
| TV3 | A1 (tra gói)/A7/A8: thời hạn gói, lịch sử phân công/lương và tồn kho. Vấn đề 5, phần xác thực phân công của vấn đề 2 và truy vấn gói hết hạn. | S1 phần tra gói; S2 phần phân công hiệu lực; S5 phần điều chuyển/lương; S8; S10 phần gói sắp hết hạn. | S1/S10: kết quả tra gói/hạn gói và thời gian bước tra cứu. S2/S5: lịch sử as-of trước/sau điều chuyển. S8: chụp plan dùng PK tồn kho và ghi rõ không thêm index phụ nếu bảng nhỏ không cần. |
| TV4 | A4/A5: báo cáo hóa đơn, loyalty và phân bổ tier. Phần doanh thu của vấn đề 3 và vấn đề 4. | S3 phần doanh thu; S4; S7. | S3/S7: doanh thu khớp và actual plan/IO/TIME trước/sau index hoặc tổng hợp. S4: đối chiếu điểm/chi tiêu/tier với nguồn hóa đơn. |

Với use case chia sẻ như S3 và S6, mỗi thành viên chỉ chịu trách nhiệm cho nhánh truy vấn ghi trong bảng phân công. Dùng cùng bộ dữ liệu benchmark và cùng tham số; lưu ảnh theo mã kịch bản, phần truy vấn, người chụp và trạng thái `before`/`after` để ghép vào báo cáo nhóm.

## Quy trình chụp và so sánh bằng chứng

1. Dùng database benchmark riêng, cùng phiên bản schema, cùng tham số và bộ dữ liệu theo `schema-generate-size.md`. Chạy warm-up như nhau; lưu số dòng và thời điểm dữ liệu để kết quả có thể tái lập.
2. Trước mỗi giải pháp, lưu câu SQL/kịch bản, actual execution plan, `SET STATISTICS IO, TIME ON`, thời gian hoàn thành và kết quả truy vấn. Với S1, ghi elapsed time của đúng một lần check-in; với S2, lưu kết quả của hai session và việc không tạo lịch trùng. Không cần stress test hoặc thống kê p50/p95/p99 cho S1.
3. Cài giải pháp trên bản benchmark tương đương, chạy lại đúng workload và lưu cùng các ảnh/chỉ số. So sánh cả độ đúng của kết quả lẫn logical reads, CPU, latency và thông lượng; không chỉ chụp execution plan.
4. Với index/ràng buộc đảm bảo toàn vẹn, dùng bản sao database để minh họa baseline không có index. Không bỏ ràng buộc trên database dùng chung chỉ để lấy ảnh trước/sau.
5. Mỗi ảnh nên có tên kịch bản, cấu hình (row count/index/partition), câu truy vấn hoặc session, và đơn vị thời gian. Lưu một bảng tổng hợp chỉ số trước/sau vào báo cáo để người đọc thấy mức cải thiện định lượng.

## Chỉ mục không áp dụng đại trà

`BRANCH`, `SERVICE`, `TIER`, `ACCESS_GATE`, `BRANCH_PHONE`, `BRANCH_SERVICE`, `BRANCH_AMENITY`, `TERM_PLAN`, `PT_PLAN`, `SPA_TICKET` và các bảng danh mục/quan hệ nhỏ được tra bằng khóa chính hiện tại không cần index phụ chỉ để đủ bộ cài đặt. Giữ các unique/filtered index đang bảo vệ nghiệp vụ; chỉ thêm index hiệu năng trên bảng lớn khi truy vấn đo được có lợi và chi phí ghi vẫn chấp nhận được.
