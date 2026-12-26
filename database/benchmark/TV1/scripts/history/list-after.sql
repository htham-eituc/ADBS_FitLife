-- S6 | Danh sách check-in 17-20 giờ ngày 16/11/2026, chi nhánh 1 | SAU: gọi thủ tục mới
SET STATISTICS IO, TIME ON;
EXEC dbo.usp_GetCheckins @branch_id = 1, @visit_date = '2026-11-16', @from_hour = 17, @to_hour = 20, @limit = 500;
