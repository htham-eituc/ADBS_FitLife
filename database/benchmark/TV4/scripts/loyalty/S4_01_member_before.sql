-- TV4 / S4_01_member_before. Cùng tham số cho cả hai lần đo trên bộ dữ liệu tháng 06–11/2026.
SET NOCOUNT ON;
IF DB_NAME() <> N'FitLife_Benchmark_TV4' THROW 51000, 'Select FitLife_Benchmark_TV4 in SSMS.', 1;
-- Năm dương lịch theo recordPayment. Chỉ đo phần đọc.
DECLARE @yr int=2026, @member int=60001;
SET STATISTICS IO, TIME ON;
;WITH totals AS (
    SELECT i.member_id, SUM(x.amount-i.discount) AS spending,
           SUM(CONVERT(bigint,FLOOR((x.amount-i.discount)/100000))) AS points
    FROM dbo.INVOICE i
    CROSS APPLY (SELECT SUM(CONVERT(decimal(19,2),quantity)*unit_price) AS amount
                 FROM dbo.INVOICE_LINE WHERE invoice_id=i.invoice_id) x
    WHERE i.status=N'Đã thanh toán' AND i.paid_at>=DATEFROMPARTS(@yr,1,1)
      AND i.paid_at<DATEFROMPARTS(@yr+1,1,1) AND i.member_id=@member
    GROUP BY i.member_id
)
SELECT @member AS member_id, COALESCE(MAX(spending),0) AS spending, COALESCE(MAX(points),0) AS points
FROM totals OPTION (MAXDOP 1);
SET STATISTICS IO, TIME OFF;
