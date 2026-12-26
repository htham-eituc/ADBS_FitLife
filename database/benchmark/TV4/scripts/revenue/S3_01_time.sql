-- TV4 / S3_01_time. Cùng tham số cho cả hai lần đo trên bộ dữ liệu tháng 06–11/2026.
SET NOCOUNT ON;
IF DB_NAME() <> N'FitLife_Benchmark_TV4' THROW 51000, 'Select FitLife_Benchmark_TV4 in SSMS.', 1;
DECLARE @from date='20260601', @until date='20261201';
SET STATISTICS IO, TIME ON;
-- Trừ giảm giá đúng một lần cho mỗi hóa đơn.
SELECT CASE GROUPING_ID(YEAR(i.paid_at), DATEPART(quarter,i.paid_at), MONTH(i.paid_at), CAST(i.paid_at AS date))
           WHEN 0 THEN 'day' WHEN 1 THEN 'month' WHEN 3 THEN 'quarter' ELSE 'year' END AS grain,
       YEAR(i.paid_at) AS yr, DATEPART(quarter,i.paid_at) AS qtr,
       MONTH(i.paid_at) AS mon, CAST(i.paid_at AS date) AS paid_day,
       COUNT_BIG(*) AS invoices, SUM(x.subtotal-i.discount) AS net_revenue
FROM dbo.INVOICE i
CROSS APPLY (SELECT SUM(CONVERT(decimal(19,2),quantity)*unit_price) AS subtotal
             FROM dbo.INVOICE_LINE WHERE invoice_id=i.invoice_id) x
WHERE i.status=N'Đã thanh toán' AND i.paid_at>=@from AND i.paid_at<@until
GROUP BY ROLLUP(YEAR(i.paid_at), DATEPART(quarter,i.paid_at), MONTH(i.paid_at), CAST(i.paid_at AS date))
HAVING GROUPING(YEAR(i.paid_at))=0
ORDER BY yr,qtr,mon,paid_day OPTION (MAXDOP 1);
SET STATISTICS IO, TIME OFF;
