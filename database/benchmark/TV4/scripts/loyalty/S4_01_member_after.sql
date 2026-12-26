-- TV4 / S4_01_member_after. Cùng tham số cho cả hai lần đo trên bộ dữ liệu tháng 06–11/2026.
SET NOCOUNT ON;
IF DB_NAME() <> N'FitLife_Benchmark_TV4' THROW 51000, 'Select FitLife_Benchmark_TV4 in SSMS.', 1;
-- Năm dương lịch theo recordPayment. Chỉ đo phần đọc.
DECLARE @yr int=2026, @member int=60001;
SET STATISTICS IO, TIME ON;
;WITH totals AS (
    SELECT member_id,spending,points FROM dbo.MEMBER_YEAR_STAT
    WHERE [year]=@yr AND member_id=@member
)
SELECT @member AS member_id, COALESCE(MAX(spending),0) AS spending, COALESCE(MAX(points),0) AS points
FROM totals OPTION (MAXDOP 1);
SET STATISTICS IO, TIME OFF;
