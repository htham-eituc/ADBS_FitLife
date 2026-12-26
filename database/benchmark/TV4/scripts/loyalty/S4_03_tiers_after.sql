-- TV4 / S4_03_tiers_after. Cùng tham số cho cả hai lần đo trên bộ dữ liệu tháng 06–11/2026.
SET NOCOUNT ON;
IF DB_NAME() <> N'FitLife_Benchmark_TV4' THROW 51000, 'Select FitLife_Benchmark_TV4 in SSMS.', 1;
-- Năm dương lịch theo recordPayment. Chỉ đo phần đọc.
DECLARE @yr int=2026;
SET STATISTICS IO, TIME ON;
;WITH totals AS (
    SELECT member_id,spending,points FROM dbo.MEMBER_YEAR_STAT
    WHERE [year]=@yr
), assigned AS (
    SELECT m.member_id,chosen.tier_id
    FROM dbo.MEMBER m LEFT JOIN totals v ON v.member_id=m.member_id
    OUTER APPLY (SELECT TOP (1) tier_id FROM dbo.TIER
                 WHERE min_annual_spend<=COALESCE(v.spending,0)
                 ORDER BY min_annual_spend DESC,tier_id) chosen
)
SELECT t.tier_id,t.tier_name,COUNT(a.member_id) AS members
FROM dbo.TIER t LEFT JOIN assigned a ON a.tier_id=t.tier_id
GROUP BY t.tier_id,t.tier_name ORDER BY t.tier_id OPTION (MAXDOP 1);
SET STATISTICS IO, TIME OFF;
