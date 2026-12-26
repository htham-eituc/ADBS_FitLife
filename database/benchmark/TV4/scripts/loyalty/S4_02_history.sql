-- TV4 / S4_02_history. Cùng tham số cho cả hai lần đo trên bộ dữ liệu tháng 06–11/2026.
SET NOCOUNT ON;
IF DB_NAME() <> N'FitLife_Benchmark_TV4' THROW 51000, 'Select FitLife_Benchmark_TV4 in SSMS.', 1;
DECLARE @member int=60001;
SET STATISTICS IO, TIME ON;
SELECT p.txn_id,p.invoice_id,p.points,p.created_at
FROM dbo.INVOICE i JOIN dbo.POINT_TRANSACTION p ON p.invoice_id=i.invoice_id
WHERE i.member_id=@member
ORDER BY p.created_at DESC,p.txn_id DESC OPTION (MAXDOP 1);
SET STATISTICS IO, TIME OFF;
