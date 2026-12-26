-- TV4 / S3_02_branch. Cùng tham số cho cả hai lần đo trên bộ dữ liệu tháng 06–11/2026.
SET NOCOUNT ON;
IF DB_NAME() <> N'FitLife_Benchmark_TV4' THROW 51000, 'Select FitLife_Benchmark_TV4 in SSMS.', 1;
DECLARE @from date='20261101', @until date='20261201';
SET STATISTICS IO, TIME ON;
-- Trừ giảm giá đúng một lần cho mỗi hóa đơn.
SELECT i.branch_id,
       COUNT_BIG(*) AS invoices, SUM(x.subtotal-i.discount) AS net_revenue
FROM dbo.INVOICE i
CROSS APPLY (SELECT SUM(CONVERT(decimal(19,2),quantity)*unit_price) AS subtotal
             FROM dbo.INVOICE_LINE WHERE invoice_id=i.invoice_id) x
WHERE i.status=N'Đã thanh toán' AND i.paid_at>=@from AND i.paid_at<@until
GROUP BY i.branch_id
ORDER BY i.branch_id OPTION (MAXDOP 1);
SET STATISTICS IO, TIME OFF;
