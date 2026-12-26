-- TV4 / S7_01_plan. Cùng tham số cho cả hai lần đo trên bộ dữ liệu tháng 06–11/2026.
SET NOCOUNT ON;
IF DB_NAME() <> N'FitLife_Benchmark_TV4' THROW 51000, 'Select FitLife_Benchmark_TV4 in SSMS.', 1;
DECLARE @from date='20260601', @until date='20261201', @branch int=25;
SET STATISTICS IO, TIME ON;
SELECT TOP (10) d.plan_code, SUM(CONVERT(bigint,l.quantity)) AS units,
       SUM(CONVERT(decimal(19,2),l.quantity)*l.unit_price) AS gross_revenue
FROM dbo.INVOICE i
JOIN dbo.INVOICE_LINE l ON l.invoice_id=i.invoice_id
JOIN dbo.PLAN_LINE d ON d.invoice_id=l.invoice_id AND d.line_no=l.line_no
WHERE i.status=N'Đã thanh toán' AND i.paid_at>=@from AND i.paid_at<@until AND i.branch_id=@branch
GROUP BY d.plan_code
ORDER BY units DESC, gross_revenue DESC, d.plan_code OPTION (MAXDOP 1);
SET STATISTICS IO, TIME OFF;
