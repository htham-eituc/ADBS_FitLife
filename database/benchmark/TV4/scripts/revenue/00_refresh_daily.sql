SET NOCOUNT ON;
IF DB_NAME() <> N'FitLife_Benchmark_TV4' THROW 51000, 'Select FitLife_Benchmark_TV4 in SSMS.', 1;
SET XACT_ABORT ON;
-- Tạo một lần, sau đó tính lại toàn bộ từ nguồn trên bản benchmark tĩnh.
IF OBJECT_ID(N'dbo.BRANCH_DAILY_REVENUE', N'U') IS NULL
BEGIN
    CREATE TABLE dbo.BRANCH_DAILY_REVENUE (
        paid_day date NOT NULL,
        branch_id int NOT NULL,
        invoices bigint NOT NULL,
        net_revenue decimal(38,4) NOT NULL,
        CONSTRAINT PK_BRANCH_DAILY_REVENUE PRIMARY KEY CLUSTERED (paid_day, branch_id)
    );
END;
IF NOT EXISTS (SELECT 1 FROM sys.key_constraints
               WHERE parent_object_id=OBJECT_ID('dbo.BRANCH_DAILY_REVENUE')
                 AND name=N'PK_BRANCH_DAILY_REVENUE')
    THROW 51001, 'Unexpected summary schema.', 1;

DECLARE @start datetime2(7)=SYSDATETIME();
BEGIN TRY
    BEGIN TRAN;
    -- Chỉ thay dữ liệu tổng hợp. Mỗi hóa đơn trừ giảm giá đúng một lần.
    DELETE FROM dbo.BRANCH_DAILY_REVENUE WITH (TABLOCKX);
    INSERT dbo.BRANCH_DAILY_REVENUE (paid_day,branch_id,invoices,net_revenue)
    SELECT CONVERT(date,i.paid_at), i.branch_id, COUNT_BIG(*), SUM(x.subtotal-i.discount)
    FROM dbo.INVOICE i
    CROSS APPLY (SELECT SUM(CONVERT(decimal(19,2),quantity)*unit_price) AS subtotal
                 FROM dbo.INVOICE_LINE WHERE invoice_id=i.invoice_id) x
    WHERE i.status=N'Đã thanh toán' AND i.paid_at IS NOT NULL
    GROUP BY CONVERT(date,i.paid_at), i.branch_id
    OPTION (MAXDOP 1);
    IF NOT EXISTS (SELECT 1 FROM dbo.BRANCH_DAILY_REVENUE)
        THROW 51002, 'Empty summary.', 1;
    COMMIT;
END TRY
BEGIN CATCH
    IF XACT_STATE()<>0 ROLLBACK;
    THROW;
END CATCH;
DECLARE @ms bigint=DATEDIFF_BIG(millisecond,@start,SYSDATETIME());
SELECT @ms AS refresh_ms, COUNT_BIG(*) AS summary_rows, SUM(invoices) AS invoices,
       SUM(net_revenue) AS revenue FROM dbo.BRANCH_DAILY_REVENUE;
