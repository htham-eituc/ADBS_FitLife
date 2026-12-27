# TV1: Check-in (S1, S3, S6, S10)

Phần này tối ưu bảng `CHECKIN` cho bốn kịch bản. Kết quả đo và giải thích nằm trong [report.md](report.md), phần cài đặt nằm trong [003_optimized_schema.sql, phần 3](../../migrations/003_optimized_schema.sql).

| Mã | Nội dung | Script | Ảnh |
|---|---|---|---|
| S1 | Quét thẻ vào cửa | [checkin](scripts/checkin/) | [Xem](evidence/checkin/screenshots/) |
| S3 | Tỷ lệ lấp đầy theo giờ | [occupancy](scripts/occupancy/) | [Xem](evidence/occupancy/screenshots/) |
| S6 | Danh sách check-in, lịch sử hội viên | [history](scripts/history/) | [Xem](evidence/history/screenshots/) |
| S10 | Hội viên lâu chưa quay lại | [inactive](scripts/inactive/) | [Xem](evidence/inactive/screenshots/) |
| | So kết quả cũ và mới | [compare-results.sql](scripts/compare-results.sql) | [Xem](evidence/compare/screenshots/) |
| | Số dòng trong từng partition | [partition-rows.sql](scripts/partition-rows.sql) | [Xem](evidence/partition/screenshots/) |

## Cài đặt

Cài mới: chạy 001_create_schema.sql, 002_finalize_schema.sql rồi 003_optimized_schema.sql. Để đo riêng TV1 trên database thử nghiệm, chỉ áp dụng phần 3 của 003 trên bản sau; giữ phần 1 và 2 giống nhau ở cả hai bản. Migration này xếp lại cả bảng `CHECKIN` (khoảng 33 giây với 2,16 triệu dòng), nên cài lúc không ai dùng ứng dụng.

Mỗi đêm sau 0 giờ chạy lệnh dưới đây để tổng hợp thêm ngày vừa xong. Quên chạy thì báo cáo vẫn đúng, chỉ chậm hơn.

```sql
EXEC dbo.usp_RefreshCheckinHourlyStat;
```

Nếu sửa hoặc nạp thêm check-in của những ngày cũ thì tính lại từ đầu:

```sql
TRUNCATE TABLE dbo.CHECKIN_HOURLY_STAT;
EXEC dbo.usp_RefreshCheckinHourlyStat;
```

## Chạy lại phép đo

1. Tạo một database trống, chạy 001_create_schema.sql và 002_finalize_schema.sql rồi `01_seed_parent_tables.sql` và `02_seed_large_tables.sql` trong [thư mục benchmark](../README.md). Backup rồi restore ra tên thứ hai để có hai bản giống nhau.
2. Chạy phần 3 (CHECKIN) của 003_optimized_schema.sql trên bản "sau". Phép đo mới dùng schema chức năng đã gộp; không ghi đè bằng chứng lịch sử của migration 017.
3. Xem từng câu trong SSMS: chọn đúng database, bật Include Actual Execution Plan (Ctrl+M), chạy file `before` trên bản "trước" và file `after` trên bản "sau". S1 dùng chung `measure.sql` cho cả hai bản.
4. Đo cả bảng bằng PowerShell:

   ```powershell
   .\scripts\measure.ps1 -Before FitLifeShort_Before -After FitLifeShort_After
   ```

5. Chạy `compare-results.sql` trên bản "sau". Cột `sai_khac` phải bằng 0.

Các script có ghi thử đều `ROLLBACK` nên dữ liệu không đổi. S1 chỉ chạy được trong giờ mở cửa của chi nhánh (06:00-22:00). S10 tính theo ngày hiện tại nên chạy ngày khác sẽ ra số người khác.

## Phạm vi

Số đo là của ngày 26/12/2026, đo từng câu một, chưa thử nhiều người dùng cùng lúc. Tra gói tập và gói sắp hết hạn thuộc TV3, doanh thu thuộc TV4.
