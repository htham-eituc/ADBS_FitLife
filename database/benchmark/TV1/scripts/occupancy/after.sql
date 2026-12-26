-- S3 | Tỷ lệ lấp đầy theo giờ, ngày 16/11/2026 | SAU: gọi thủ tục mới, đọc từ bảng tổng hợp
SET STATISTICS IO, TIME ON;
DECLARE @branch INT = NULL;  -- NULL = cả 12 chi nhánh
EXEC dbo.usp_GetOccupancyByHour @date = '2026-11-16', @branch_id = @branch;
