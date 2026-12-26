-- S3 | Tỷ lệ lấp đầy theo giờ, ngày 16/11/2026 | SAU, khi ngày chưa có trong bảng tổng hợp (giống lúc xem hôm nay)
SET STATISTICS IO, TIME ON;
DECLARE @branch INT = NULL;  -- NULL = cả 12 chi nhánh
BEGIN TRANSACTION;
DELETE dbo.CHECKIN_HOURLY_STAT WHERE hour_start = '2026-11-16';  -- tạm bỏ để thủ tục phải tính từ CHECKIN
EXEC dbo.usp_GetOccupancyByHour @date = '2026-11-16', @branch_id = @branch;
ROLLBACK;
