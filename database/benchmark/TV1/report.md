# TV1: Tối ưu check-in (S1, S3, S6, S10)

> Submission mapping: historical migration numbers below refer to the original
> measured runs. Functional changes now live in `002_finalize_schema.sql`;
> former 008 indexes are in `003_optimized_schema.sql` section 1, former
> 015 package index in section 2, and former 017 CHECKIN optimization in
> section 3. Captured results have not been rerun or relabelled.

Đo ngày 26/12/2026 trên SQL Server 2022, với hai database có dữ liệu giống hệt nhau, dựng từ migration 001 đến 014 và bộ seed chung của nhóm. `FitLifeShort_Before` giữ nguyên, `FitLifeShort_After` cài thêm migration 017. Mỗi bên có 60.000 hội viên, 12 chi nhánh và 2.160.000 lượt check-in từ tháng 6 đến tháng 11.

## 1. Kịch bản

| Mã | Công việc | Loại | Tần suất |
|:---|:-----------------------------|:-------|:-----------------------------|
| S1 | Quét thẻ vào cửa | Đọc và ghi | 360.000 lượt/tháng, cao điểm 3.500 lượt/giờ (17-20 giờ) |
| S3 | Tỷ lệ lấp đầy theo giờ | Đọc | 360 lần/tháng |
| S6 | Danh sách check-in theo khung giờ | Đọc | 360 lần/tháng |
| S6 | Lịch sử tập của một hội viên | Đọc | 600 lần/tháng |
| S10 | Hội viên lâu chưa quay lại | Đọc | 360 lần/tháng |

Tần suất lấy từ chương 3 của báo cáo nhóm (QT06, QT11).

## 2. Ma trận tham chiếu

I là thêm, R là đọc.

| Bảng | S1 | S3 | S6 | S10 |
|:------------------------------|:----:|:----:|:----:|:----:|
| CHECKIN | I, R | R | R | R |
| MEMBER | R | | R | R |
| BRANCH | R | R | R | |
| ACCESS_GATE | R | | | |
| MEMBER_PLAN và các bảng gói | R | | | |

Cả bốn kịch bản đều đọc `CHECKIN`, và đây cũng là bảng lớn nhất: mỗi tháng thêm khoảng 306.000 dòng, nhiều nhất là 360.000. Vì vậy phần này chỉ tối ưu `CHECKIN`. Bảng bị ghi liên tục nên không thêm nhiều index. `MEMBER_PLAN` thuộc phần của TV3.

## 3. Phân tích truy vấn

Chọn câu chạy nhiều nhất (S1) và câu chậm nhất (S3).

| Mục | S1: quét thẻ vào | S3: lấp đầy theo giờ |
|:----------------|:-----------------------------------|:-----------------------------------|
| Tần suất | Trung bình 750 lần/giờ, cao điểm 3.500 lần/giờ | 360 lần/tháng |
| Điều kiện trên `CHECKIN` | `branch_id = ?` và chưa có giờ ra; `member_id = ?` và chưa có giờ ra | `branch_id = ?`, vào trước cuối giờ đang xét, chưa ra hoặc ra sau đầu giờ đó |
| Kết | Cửa với chi nhánh, gói đã mua với loại gói | Chi nhánh với 24 giờ |
| Gom nhóm, hàm | `COUNT(*)` người đang ở trong | `COUNT(*)` theo chi nhánh và giờ |
| Cập nhật | Thêm 1 dòng `CHECKIN` | Không |
| Trước tối ưu | Đọc cả bảng để đếm 12 người đang ở trong | Đếm riêng cho từng giờ của từng chi nhánh, tổng cộng 576 lần |

S1 chậm vì thiếu index, cần 12 dòng mà phải đọc 2.160.000 dòng, cao điểm lặp lại 3.500 lần mỗi giờ. S3 chậm vì cách viết câu lệnh. Thêm index rồi chạy câu cũ vẫn mất 5,4 giây, nên phải viết lại để đọc bảng một lần. Số của ngày đã qua không đổi nữa nên có thể tính sẵn rồi lưu lại.

## 4. Giải pháp

Tất cả nằm trong [migration 017](../../migrations/003_optimized_schema.sql).

| Giải pháp | Dùng cho | Lý do |
|:------------------------------|:------|:--------------------------------------|
| Chia `CHECKIN` theo tháng, 20 partition | S6, bảo trì từng tháng | Xem ngày nào chỉ đọc tháng đó |
| Clustered index `(branch_id, check_in_time, checkin_id)` | S3, S6 | Dòng cùng chi nhánh nằm cạnh nhau, theo thứ tự giờ |
| Index `(branch_id)`, chỉ giữ lượt chưa ra | S1 | Đếm sức chứa mà không đọc lượt cũ |
| Index `(member_id, check_in_time DESC)` | S6, S10 | Lấy ngay lịch sử và lần tập gần nhất |
| Bảng tổng hợp `CHECKIN_HOURLY_STAT` | S3 | Mỗi giờ của mỗi chi nhánh một dòng, xem báo cáo thì đọc ra luôn |
| 3 thủ tục đọc | S3, S6, S10 | Viết lại câu lệnh, ứng dụng gọi trực tiếp |

Bảng tổng hợp lưu số lượt vào và số người đang ở trong lúc đầu giờ, chỉ cho những ngày đã qua. Thủ tục `usp_RefreshCheckinHourlyStat` chạy mỗi đêm để tính thêm ngày vừa xong. Khi xem một ngày, thủ tục S3 tìm trong bảng tổng hợp trước, ngày nào chưa có (như hôm nay) thì tính từ `CHECKIN`. Lưu được như vậy vì lúc quét ra hệ thống luôn ghi giờ hiện tại, không ai ghi lùi về ngày cũ.

Khóa chính vẫn là `checkin_id`, chỉ đổi từ clustered sang nonclustered. Thủ tục check-in `usp_GateCheckIn` không phải sửa. View `vw_AccessGateSummary` được thêm gợi ý `FORCESEEK`, vì với cách xếp dòng mới SQL Server chọn nhầm cách quét bảng (297 ms, có gợi ý còn 2,6 ms, lúc chưa tối ưu là 23 ms).

## 5. Kết quả

| Câu | Trước (ms) | Sau (ms) | Trang đọc trước | Trang đọc sau |
|:-----------------------------|-------:|-------:|----------:|----------:|
| S1 Quét thẻ vào | 17,0 | 1,1 | 11.296 | 153 |
| S3 Lấp đầy, 1 chi nhánh | 8.982 | 0,6 | 12.997.028 | 9 |
| S3 Lấp đầy, 12 chi nhánh | 15.732 | 0,7 | 13.253.666 | 9 |
| S3 như trên, ngày chưa tổng hợp | 15.732 | 135 | 13.253.666 | 11.099 |
| S6 Danh sách 17-20 giờ | 24,8 | 8,8 | 13.334 | 1.118 |
| S6 Lịch sử một hội viên | 15,1 | 3,0 | 11.264 | 259 |
| S10 Chưa quay lại 30 ngày | 3.879 | 44,0 | 8.223.471 | 192.779 |

Thời gian là trung vị của 21 lần chạy, riêng S3 và S10 trước tối ưu chạy 3 lần. Trang đọc tính mọi bảng, kể cả bảng tạm. Ảnh chụp là từng lần chạy riêng trong SSMS nên thời gian có thể lệch với bảng.

Đã so 14 trường hợp giữa câu cũ và thủ tục mới, có cả lượt qua đêm và lượt quên quét ra, không lệch dòng nào. Riêng S3 so cả lúc tính từ `CHECKIN` lẫn lúc đọc từ bảng tổng hợp.

![So kết quả câu cũ với thủ tục mới](evidence/compare/screenshots/TV1-compare-results.png)

### S1: Quét thẻ vào cửa

Bước chậm là đếm số người đang ở trong để biết chi nhánh còn chỗ không. Trước đây bước này quét cả bảng (11.165 trang), giờ chỉ còn 3 trang. Đề yêu cầu check-in dưới 50 ms, cả lượt quét hiện mất khoảng 1,1 ms.

Các chi nhánh cũng ít phải chờ nhau hơn. Khi chi nhánh 2 đang ghi dở một lượt, cho 100 hội viên quét ở chi nhánh 1 thì trước tối ưu cả 100 lượt đều phải chờ, vì bước đếm đọc qua dòng đang bị khóa. Sau tối ưu còn 18 hoặc 82 lượt phải chờ, tùy mã hội viên mà chi nhánh 2 đang quét. Phần chờ còn lại là do bước kiểm tra hội viên có lượt đang mở, bước này khóa theo khoảng mã hội viên để một người không vào được hai nơi. Chạy lại bằng `two-branches-a.sql` và `two-branches-members.sql` trong `scripts/checkin`.

![S1 trước tối ưu, Messages](evidence/checkin/screenshots/TV1-S1-before-messages.png)

![S1 sau tối ưu, Messages](evidence/checkin/screenshots/TV1-S1-after-messages.png)

![S1 trước tối ưu: Clustered Index Scan](evidence/checkin/screenshots/TV1-S1-before-plan.png)

![S1 sau tối ưu: Index Seek](evidence/checkin/screenshots/TV1-S1-after-plan.png)

### S3: Tỷ lệ lấp đầy theo giờ

Câu cũ đếm lại từ đầu cho từng giờ, nên bảng tạm bị đọc 576 lần, hơn 13 triệu trang. Giờ xem một ngày đã qua chỉ cần lấy 288 dòng có sẵn trong bảng tổng hợp, đọc 9 trang.

Hôm nay chưa có trong bảng tổng hợp nên vẫn phải tính, nhưng theo cách mới: lấy các lượt có mặt trong ngày một lần rồi mới chia ra 24 giờ. Cả 12 chi nhánh mất 135 ms.

![S3 trước tối ưu, Messages](evidence/occupancy/screenshots/TV1-S3-before-messages.png)

![S3 sau tối ưu, Messages](evidence/occupancy/screenshots/TV1-S3-after-messages.png)

![S3 trước tối ưu, execution plan](evidence/occupancy/screenshots/TV1-S3-before-plan.png)

![S3 sau tối ưu, execution plan](evidence/occupancy/screenshots/TV1-S3-after-plan.png)

### S6: Danh sách check-in và lịch sử hội viên

Câu cũ đổi giờ vào thành ngày và giờ rồi mới lọc, nên không dùng index được. Thủ tục mới lọc thẳng trên `check_in_time`: danh sách 17-20 giờ chỉ đọc 7 trang của `CHECKIN` thay vì 11.165. Phần thời gian còn lại chủ yếu là ghép tên hội viên.

![S6 danh sách, trước tối ưu](evidence/history/screenshots/TV1-S6-list-before-plan.png)

![S6 danh sách, sau tối ưu](evidence/history/screenshots/TV1-S6-list-after-plan.png)

Trong ảnh dưới, `Actual Partitions Accessed` là 7, tức là chỉ đọc tháng 11.

![S6 chỉ đọc một partition](evidence/history/screenshots/TV1-S6-list-after-partition.png)

Dữ liệu chia đều theo tháng, mỗi partition khoảng 360.000 dòng. Tháng 12 mới có 120 lượt vì bộ seed dừng ở cuối tháng 11.

![Số dòng trong từng partition](evidence/partition/screenshots/TV1-partition-rows.png)

Lịch sử một hội viên tìm theo index mới, không quét cả bảng nữa.

![S6 lịch sử, trước tối ưu](evidence/history/screenshots/TV1-S6-member-before-plan.png)

![S6 lịch sử, sau tối ưu](evidence/history/screenshots/TV1-S6-member-after-plan.png)

### S10: Hội viên lâu chưa quay lại

Trước đây trang web tải cả 60.000 hội viên rồi tự lọc. Lúc đó SQL Server còn phải tự dựng một index tạm trên 2.160.000 dòng (Index Spool, khoảng 3,5 giây). Thủ tục mới lấy lần tập gần nhất của từng người bằng index và chỉ trả về đúng người cần gọi: 34.236 người với mốc 30 ngày. Số này thay đổi theo ngày chạy.

![S10 trước tối ưu, đoạn Index Spool](evidence/inactive/screenshots/TV1-S10-before-plan.png)

![S10 sau tối ưu](evidence/inactive/screenshots/TV1-S10-after-plan.png)

## 6. Chạy trên ứng dụng

Ứng dụng gọi ba thủ tục mới thay cho câu lệnh cũ. Với cùng tham số, API của S3 và S6 trả về dữ liệu giống hệt bản cũ. Hai ảnh dưới chụp đúng 3 giây sau khi chọn ngày 16/11: bản cũ còn đang tải (cần 16,6 giây), bản mới đã có số (0,03 giây).

![Web S3 trước tối ưu, sau 3 giây](evidence/occupancy/screenshots/TV1-S3-before-web.png)

![Web S3 sau tối ưu, sau 3 giây](evidence/occupancy/screenshots/TV1-S3-after-web.png)

## 7. Đánh đổi và giới hạn

- `CHECKIN` và các index tăng từ 86 MB lên 179 MB, bảng tổng hợp thêm 3 MB cho gần 7 tháng.
- Mỗi lượt vào ghi log 820 byte (trước là 440), quét ra mất 0,26 ms (trước là 0,18 ms).
- Bảng tổng hợp phải chạy cập nhật mỗi đêm, khoảng 0,06 giây. Ứng dụng chưa có chỗ hẹn giờ nên cần tạo job trong SQL Server Agent. Quên một đêm thì báo cáo ngày đó chậm hơn nhưng số vẫn đúng, lần sau tự tính bù. Nếu sửa lượt check-in cũ thì phải xóa số tổng hợp từ ngày đó rồi chạy lại.
- Thử cùng index mà không chia partition thì thời gian gần như nhau. Partition có ích khi bảo trì: nén riêng tháng 6 mất 0,2 giây, nén cả bảng mất 1,2 giây.
- Chưa xóa nhanh được một tháng cũ. `TRUNCATE TABLE ... WITH (PARTITIONS)` yêu cầu mọi index chia theo tháng, mà index chặn một hội viên có hai lượt đang mở phải phủ cả bảng. Muốn dọn thì tạm bỏ các index đó hoặc xóa dần từng đợt.
- Partition chia sẵn đến hết năm 2027, sau đó phải thêm mốc tháng mới.
- S3 xem hôm nay vẫn phải đọc các tháng trước để không sót lượt qua đêm, nên sẽ chậm dần khi dữ liệu nhiều lên.
- Trang chăm sóc hội viên chưa phân trang, trình duyệt vẽ hơn 34.000 dòng khá lâu. Phần "sắp hết hạn" trên trang này vẫn lấy danh sách toàn bộ hội viên, thuộc phần của TV3.
- Trang báo cáo còn tải hết 94.500 giao dịch thanh toán nên xem tất cả báo cáo thì vẫn chậm. Phần này không thuộc check-in.
- Mới đo từng câu trên một máy, chưa thử nhiều người dùng cùng lúc.
