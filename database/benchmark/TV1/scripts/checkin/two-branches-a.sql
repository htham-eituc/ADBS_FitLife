-- S1 | Phiên A: chi nhánh 2 quét thẻ, giữ giao dịch 20 giây chưa commit.
-- Chạy file này trước, rồi chạy ngay two-branches-members.sql ở cửa sổ khác, cùng database.
-- Đổi @member thành 42500 để thử hội viên nằm ở khoảng mã khác.
SET NOCOUNT ON;
DECLARE @member INT = 50000;
BEGIN TRANSACTION;
EXEC dbo.usp_GateCheckIn @branch_id = 2, @gate_no = 1, @member_id = @member;
RAISERROR(N'Chi nhánh 2 đang ghi dở, giữ 20 giây.', 0, 1) WITH NOWAIT;
WAITFOR DELAY '00:00:20';
ROLLBACK;  -- trả dữ liệu như cũ
