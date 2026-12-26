SET NOCOUNT ON;
IF DB_NAME() <> N'FitLife_Benchmark_TV4' THROW 51000, 'Select FitLife_Benchmark_TV4 in SSMS.', 1;
DECLARE @from date='20261101', @until date='20261201';
SET STATISTICS IO, TIME ON;
SELECT branch_id,SUM(invoices) AS invoices,SUM(net_revenue) AS net_revenue
FROM dbo.BRANCH_DAILY_REVENUE
WHERE paid_day>=@from AND paid_day<@until
GROUP BY branch_id
ORDER BY branch_id OPTION (MAXDOP 1);
SET STATISTICS IO, TIME OFF;
