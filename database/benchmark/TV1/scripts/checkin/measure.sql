-- S1 | Quét thẻ vào cửa. Chạy cùng file này trên database trước và sau tối ưu.
SET STATISTICS IO ON;
DECLARE @start DATETIME2 = SYSDATETIME();
BEGIN TRANSACTION;
EXEC dbo.usp_GateCheckIn @branch_id = 1, @gate_no = 1, @card_code = 'BENCH-CARD-45000';
PRINT CONCAT(N'Thời gian quét thẻ: ', DATEDIFF(MICROSECOND, @start, SYSDATETIME()) / 1000.0, N' ms');
ROLLBACK;  -- trả dữ liệu như cũ để đo lại được
