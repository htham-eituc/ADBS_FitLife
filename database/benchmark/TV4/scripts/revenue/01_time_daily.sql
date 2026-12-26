SET NOCOUNT ON;
IF DB_NAME() <> N'FitLife_Benchmark_TV4' THROW 51000, 'Select FitLife_Benchmark_TV4 in SSMS.', 1;
DECLARE @from date='20260601', @until date='20261201';
SET STATISTICS IO, TIME ON;
-- Tách các khóa thời gian trước ROLLUP để giữ nhãn năm, quý, tháng ở dòng tổng.
;WITH periods AS (
    SELECT YEAR(paid_day) AS yr, DATEPART(quarter,paid_day) AS qtr,
           MONTH(paid_day) AS mon, paid_day, invoices, net_revenue
    FROM dbo.BRANCH_DAILY_REVENUE
    WHERE paid_day>=@from AND paid_day<@until
)
SELECT CASE GROUPING_ID(yr, qtr, mon, paid_day)
           WHEN 0 THEN 'day' WHEN 1 THEN 'month' WHEN 3 THEN 'quarter' ELSE 'year' END AS grain,
       yr, qtr, mon, paid_day,
       SUM(invoices) AS invoices, SUM(net_revenue) AS net_revenue
FROM periods
GROUP BY ROLLUP(yr, qtr, mon, paid_day)
HAVING GROUPING(yr)=0
ORDER BY yr,qtr,mon,paid_day OPTION (MAXDOP 1);
SET STATISTICS IO, TIME OFF;
