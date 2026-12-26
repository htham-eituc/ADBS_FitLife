-- S6 | Danh sách check-in 17-20 giờ ngày 16/11/2026, chi nhánh 1 | TRƯỚC: câu lệnh đang có trong checkinRepository.js
SET STATISTICS IO, TIME ON;
SELECT TOP (500) * FROM dbo.vw_CheckinHistory
WHERE branch_id = 1 AND visit_date = '2026-11-16'
  AND DATEPART(hour, check_in_time) >= 17 AND DATEPART(hour, check_in_time) < 20
ORDER BY check_in_time DESC, checkin_id DESC;
