-- S1 | Bước đếm người đang ở trong chi nhánh, nằm trong usp_GateCheckIn. Tách riêng để xem execution plan.
SET STATISTICS IO, TIME ON;
SELECT COUNT(*) AS inside FROM dbo.CHECKIN WHERE branch_id = 1 AND check_out_time IS NULL;
