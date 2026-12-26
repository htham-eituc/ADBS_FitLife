-- TV4 / S4_03_tiers_before. Cùng tham số cho cả hai lần đo trên bộ dữ liệu tháng 06–11/2026.
SET NOCOUNT ON;
IF DB_NAME() <> N'FitLife_Benchmark_TV4' THROW 51000, 'Select FitLife_Benchmark_TV4 in SSMS.', 1;
-- Năm dương lịch theo recordPayment. Chỉ đo phần đọc.
DECLARE @yr int=2026;
SET STATISTICS IO, TIME ON;
;WITH totals AS (
    SELECT i.member_id, SUM(x.amount-i.discount) AS spending,
           SUM(CONVERT(bigint,FLOOR((x.amount-i.discount)/100000))) AS points
    FROM dbo.INVOICE i
    CROSS APPLY (SELECT SUM(CONVERT(decimal(19,2),quantity)*unit_price) AS amount
                 FROM dbo.INVOICE_LINE WHERE invoice_id=i.invoice_id) x
    WHERE i.status=N'Đã thanh toán' AND i.paid_at>=DATEFROMPARTS(@yr,1,1)
      AND i.paid_at<DATEFROMPARTS(@yr+1,1,1)
    GROUP BY i.member_id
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
