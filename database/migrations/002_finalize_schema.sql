/* FitLife Hub submission: final functional schema.
   Run ONCE after unchanged 001_create_schema.sql (and optional fixed-ID seed 001).
   Replaces the former incremental migrations 002-016, excluding performance indexes.
   Fresh installation only: do not replay on an already migrated database.
   Run with sqlcmd -b, or stop at the first error in SSMS. Preserve GO boundaries. */
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET ANSI_NULLS ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET ARITHABORT ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET QUOTED_IDENTIFIER ON;
SET NUMERIC_ROUNDABORT OFF;
IF OBJECT_ID(N'dbo.BRANCH',N'U') IS NULL
    THROW 50002, 'Apply 001_create_schema.sql first.', 1;
IF OBJECT_ID(N'dbo.ProductIdSequence',N'SO') IS NOT NULL
    THROW 50002, '002_finalize_schema.sql is a one-time fresh-install migration, not an upgrade.', 1;
GO

/* 1. Catalog images, generated IDs, stock-pair backfill and payment rules */
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET ANSI_NULLS ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET ARITHABORT ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET QUOTED_IDENTIFIER ON;
SET NUMERIC_ROUNDABORT OFF;

BEGIN TRY
    BEGIN TRANSACTION;

    IF OBJECT_ID(N'dbo.PRODUCT', N'U') IS NULL
       OR OBJECT_ID(N'dbo.SERVICE', N'U') IS NULL
       OR OBJECT_ID(N'dbo.AMENITY', N'U') IS NULL
       OR OBJECT_ID(N'dbo.SERVICE_PLAN', N'U') IS NULL
        THROW 50002, 'Migration 002 requires migration 001.', 1;

    DECLARE @next BIGINT, @statement NVARCHAR(MAX);

    -- Lock while selecting the next key so no concurrent insert races the setup.
    SELECT @next = COALESCE(MAX(CONVERT(BIGINT, product_id)), 0) + 1
    FROM dbo.PRODUCT WITH (TABLOCKX, HOLDLOCK);
    IF @next > 2147483647
        THROW 50003, 'PRODUCT has exhausted its INT primary key range.', 1;
    SET @statement = N'CREATE SEQUENCE dbo.ProductIdSequence AS INT START WITH '
        + CONVERT(NVARCHAR(20), @next) + N' INCREMENT BY 1 MINVALUE 1 NO CYCLE;';
    EXEC sys.sp_executesql @statement;
    ALTER TABLE dbo.PRODUCT ADD CONSTRAINT DF_PRODUCT_product_id
        DEFAULT (NEXT VALUE FOR dbo.ProductIdSequence) FOR product_id;

    -- Lock while selecting the next key so no concurrent insert races the setup.
    SELECT @next = COALESCE(MAX(CONVERT(BIGINT, service_id)), 0) + 1
    FROM dbo.SERVICE WITH (TABLOCKX, HOLDLOCK);
    IF @next > 2147483647
        THROW 50003, 'SERVICE has exhausted its INT primary key range.', 1;
    SET @statement = N'CREATE SEQUENCE dbo.ServiceIdSequence AS INT START WITH '
        + CONVERT(NVARCHAR(20), @next) + N' INCREMENT BY 1 MINVALUE 1 NO CYCLE;';
    EXEC sys.sp_executesql @statement;
    ALTER TABLE dbo.SERVICE ADD CONSTRAINT DF_SERVICE_service_id
        DEFAULT (NEXT VALUE FOR dbo.ServiceIdSequence) FOR service_id;

    -- Lock while selecting the next key so no concurrent insert races the setup.
    SELECT @next = COALESCE(MAX(CONVERT(BIGINT, amenity_id)), 0) + 1
    FROM dbo.AMENITY WITH (TABLOCKX, HOLDLOCK);
    IF @next > 2147483647
        THROW 50003, 'AMENITY has exhausted its INT primary key range.', 1;
    SET @statement = N'CREATE SEQUENCE dbo.AmenityIdSequence AS INT START WITH '
        + CONVERT(NVARCHAR(20), @next) + N' INCREMENT BY 1 MINVALUE 1 NO CYCLE;';
    EXEC sys.sp_executesql @statement;
    ALTER TABLE dbo.AMENITY ADD CONSTRAINT DF_AMENITY_amenity_id
        DEFAULT (NEXT VALUE FOR dbo.AmenityIdSequence) FOR amenity_id;

    -- Existing business codes remain valid. New omitted codes use PLAN-<number>.
    SELECT @next = COALESCE(MAX(TRY_CONVERT(BIGINT, SUBSTRING(plan_code, 6, 25))), 0) + CONVERT(BIGINT, 1)
    FROM dbo.SERVICE_PLAN WITH (TABLOCKX, HOLDLOCK)
    WHERE plan_code LIKE 'PLAN-%';
    SET @statement = N'CREATE SEQUENCE dbo.ServicePlanCodeSequence AS BIGINT START WITH '
        + CONVERT(NVARCHAR(20), @next) + N' INCREMENT BY 1 MINVALUE 1 NO CYCLE;';
    EXEC sys.sp_executesql @statement;
    ALTER TABLE dbo.SERVICE_PLAN ADD CONSTRAINT DF_SERVICE_PLAN_plan_code
        DEFAULT ('PLAN-' + CONVERT(VARCHAR(20), NEXT VALUE FOR dbo.ServicePlanCodeSequence)) FOR plan_code;

    -- Stock receipts also omit their primary key in the application.
    SELECT @next = COALESCE(MAX(CONVERT(BIGINT, receipt_id)), 0) + 1
    FROM dbo.STOCK_RECEIPT WITH (TABLOCKX, HOLDLOCK);
    IF @next > 2147483647
        THROW 50003, 'STOCK_RECEIPT has exhausted its INT primary key range.', 1;
    SET @statement = N'CREATE SEQUENCE dbo.StockReceiptIdSequence AS INT START WITH '
        + CONVERT(NVARCHAR(20), @next) + N' INCREMENT BY 1 MINVALUE 1 NO CYCLE;';
    EXEC sys.sp_executesql @statement;
    ALTER TABLE dbo.STOCK_RECEIPT ADD CONSTRAINT DF_STOCK_RECEIPT_id
        DEFAULT (NEXT VALUE FOR dbo.StockReceiptIdSequence) FOR receipt_id;

    ALTER TABLE dbo.PRODUCT ADD image_url NVARCHAR(2048) NULL;
    ALTER TABLE dbo.SERVICE ADD image_url NVARCHAR(2048) NULL;
    ALTER TABLE dbo.SERVICE_PLAN ADD image_url NVARCHAR(2048) NULL;

    ALTER TABLE dbo.PRODUCT ADD CONSTRAINT CK_PRODUCT_name_nonblank
        CHECK (LEN(LTRIM(RTRIM(name))) > 0);
    ALTER TABLE dbo.PRODUCT ADD CONSTRAINT CK_PRODUCT_category_nonblank
        CHECK (LEN(LTRIM(RTRIM(category))) > 0);
    ALTER TABLE dbo.AMENITY ADD CONSTRAINT CK_AMENITY_name_nonblank
        CHECK (LEN(LTRIM(RTRIM(name))) > 0);
    ALTER TABLE dbo.SERVICE_PLAN ADD CONSTRAINT CK_SERVICE_PLAN_name_nonblank
        CHECK (LEN(LTRIM(RTRIM(name))) > 0);

    -- Compile after adding image_url in this transaction.
    EXEC sys.sp_executesql N'ALTER TABLE dbo.PRODUCT ADD CONSTRAINT CK_PRODUCT_image_url
        CHECK (image_url IS NULL OR (
            image_url NOT LIKE N''% %''
            AND CHARINDEX(NCHAR(9), image_url) = 0
            AND CHARINDEX(NCHAR(10), image_url) = 0
            AND CHARINDEX(NCHAR(13), image_url) = 0
            AND (image_url LIKE N''https://_%'' OR image_url LIKE N''http://_%''
                 OR (image_url LIKE N''/_%'' AND image_url NOT LIKE N''//%''))
        ));';

    -- Compile after adding image_url in this transaction.
    EXEC sys.sp_executesql N'ALTER TABLE dbo.SERVICE ADD CONSTRAINT CK_SERVICE_image_url
        CHECK (image_url IS NULL OR (
            image_url NOT LIKE N''% %''
            AND CHARINDEX(NCHAR(9), image_url) = 0
            AND CHARINDEX(NCHAR(10), image_url) = 0
            AND CHARINDEX(NCHAR(13), image_url) = 0
            AND (image_url LIKE N''https://_%'' OR image_url LIKE N''http://_%''
                 OR (image_url LIKE N''/_%'' AND image_url NOT LIKE N''//%''))
        ));';

    -- Compile after adding image_url in this transaction.
    EXEC sys.sp_executesql N'ALTER TABLE dbo.SERVICE_PLAN ADD CONSTRAINT CK_SERVICE_PLAN_image_url
        CHECK (image_url IS NULL OR (
            image_url NOT LIKE N''% %''
            AND CHARINDEX(NCHAR(9), image_url) = 0
            AND CHARINDEX(NCHAR(10), image_url) = 0
            AND CHARINDEX(NCHAR(13), image_url) = 0
            AND (image_url LIKE N''https://_%'' OR image_url LIKE N''http://_%''
                 OR (image_url LIKE N''/_%'' AND image_url NOT LIKE N''//%''))
        ));';

    -- QT01/QT05: every branch-product pair exists, initially with zero stock.
    INSERT INTO dbo.STOCK (branch_id, product_id, quantity)
    SELECT b.branch_id, p.product_id, 0
    FROM dbo.BRANCH b CROSS JOIN dbo.PRODUCT p
    WHERE NOT EXISTS (
        SELECT 1 FROM dbo.STOCK s WITH (UPDLOCK, HOLDLOCK)
        WHERE s.branch_id = b.branch_id AND s.product_id = p.product_id
    );

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO

-- Generated payment, invoice, loyalty and purchased-plan IDs.
SET XACT_ABORT ON;
BEGIN TRY
    BEGIN TRANSACTION;
    DECLARE @invoiceNext BIGINT, @invoiceSql NVARCHAR(MAX);
    DECLARE @invoiceTable SYSNAME, @invoiceKey SYSNAME, @invoiceSequence SYSNAME;
    DECLARE cash_invoice_ids CURSOR LOCAL FAST_FORWARD FOR
        SELECT * FROM (VALUES
            (N'INVOICE',N'invoice_id',N'InvoiceIdSequence'),
            (N'PAYMENT_TXN',N'txn_id',N'PaymentTxnIdSequence'),
            (N'POINT_TRANSACTION',N'txn_id',N'PointTransactionIdSequence'),
            (N'MEMBER_PLAN',N'member_plan_id',N'MemberPlanIdSequence')
        ) ids(table_name,key_name,sequence_name);
    OPEN cash_invoice_ids;
    FETCH NEXT FROM cash_invoice_ids INTO @invoiceTable,@invoiceKey,@invoiceSequence;
    WHILE @@FETCH_STATUS=0
    BEGIN
        IF NOT EXISTS (SELECT 1 FROM sys.columns WHERE object_id=OBJECT_ID(N'dbo.'+@invoiceTable)
                       AND name=@invoiceKey AND (default_object_id<>0 OR is_identity=1))
        BEGIN
            SET @invoiceSql=N'SELECT @value=COALESCE(MAX(CONVERT(BIGINT,'+QUOTENAME(@invoiceKey)
                +N')),0)+1 FROM dbo.'+QUOTENAME(@invoiceTable)+N' WITH (TABLOCKX,HOLDLOCK);';
            EXEC sys.sp_executesql @invoiceSql,N'@value BIGINT OUTPUT',@value=@invoiceNext OUTPUT;
            SET @invoiceSql=N'CREATE SEQUENCE dbo.'+QUOTENAME(@invoiceSequence)+N' AS INT START WITH '
                +CONVERT(NVARCHAR(20),@invoiceNext)+N' INCREMENT BY 1 MINVALUE 1 NO CYCLE;';
            EXEC sys.sp_executesql @invoiceSql;
            SET @invoiceSql=N'ALTER TABLE dbo.'+QUOTENAME(@invoiceTable)+N' ADD CONSTRAINT '
                +QUOTENAME(N'DF_'+@invoiceTable+N'_'+@invoiceKey)+N' DEFAULT (NEXT VALUE FOR dbo.'
                +QUOTENAME(@invoiceSequence)+N') FOR '+QUOTENAME(@invoiceKey)+N';';
            EXEC sys.sp_executesql @invoiceSql;
        END;
        FETCH NEXT FROM cash_invoice_ids INTO @invoiceTable,@invoiceKey,@invoiceSequence;
    END;
    CLOSE cash_invoice_ids;
    DEALLOCATE cash_invoice_ids;
    -- Preserve existing simulated-payment fixtures; new UI offers cash/transfer only.
    ALTER TABLE dbo.INVOICE DROP CONSTRAINT CK_INVOICE_payment;
    ALTER TABLE dbo.INVOICE WITH CHECK ADD CONSTRAINT CK_INVOICE_payment CHECK (
        (status=N'Chờ thanh toán' AND payment_method IS NULL AND paid_at IS NULL)
        OR (status=N'Đã thanh toán' AND payment_method IS NOT NULL
            AND payment_method IN (N'Tiền mặt',N'Chuyển khoản',N'Mô phỏng')
            AND paid_at IS NOT NULL AND paid_at>=created_at)
    );
    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO

/* 2. Member IDs, final plan status and member workflows */
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET ANSI_NULLS ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET ARITHABORT ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET QUOTED_IDENTIFIER ON;
SET NUMERIC_ROUNDABORT OFF;

BEGIN TRY
    BEGIN TRANSACTION;

    IF OBJECT_ID(N'dbo.MEMBER', N'U') IS NULL
       OR OBJECT_ID(N'dbo.MEMBER_PLAN', N'U') IS NULL
        THROW 50002, 'Member setup requires 001_create_schema.sql.', 1;

    IF OBJECT_ID(N'dbo.MemberIdSequence', N'SO') IS NULL
    BEGIN
        DECLARE @next BIGINT, @statement NVARCHAR(MAX);

        -- Lock while selecting the next key so no concurrent insert races the setup.
        SELECT @next = COALESCE(MAX(CONVERT(BIGINT, member_id)), 0) + 1
        FROM dbo.MEMBER WITH (TABLOCKX, HOLDLOCK);
        IF @next > 2147483647
            THROW 50003, 'MEMBER has exhausted its INT primary key range.', 1;

        SET @statement = N'CREATE SEQUENCE dbo.MemberIdSequence AS INT START WITH '
            + CONVERT(NVARCHAR(20), @next) + N' INCREMENT BY 1 MINVALUE 1 NO CYCLE;';
        EXEC sys.sp_executesql @statement;
        ALTER TABLE dbo.MEMBER ADD CONSTRAINT DF_MEMBER_member_id
            DEFAULT (NEXT VALUE FOR dbo.MemberIdSequence) FOR member_id;
    END;

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO

CREATE OR ALTER VIEW dbo.vw_MemberPlanStatus
AS
SELECT
    mp.member_plan_id,
    mp.member_id,
    mp.plan_code,
    sp.name AS plan_name,
    s.name AS service_name,
    CASE
        WHEN tp.plan_code IS NOT NULL THEN N'Gói thời hạn'
        WHEN pt.plan_code IS NOT NULL THEN N'Gói PT'
        WHEN st.plan_code IS NOT NULL THEN N'Vé Spa'
        ELSE N'Khác'
    END AS plan_type,
    mp.start_date,
    d.duration_months,
    DATEADD(day, -1, DATEADD(month, d.duration_months, mp.start_date)) AS end_date,
    mp.remaining_sessions,
    mp.status AS stored_status,
    CASE
        WHEN mp.status <> N'Còn hiệu lực' THEN mp.status
        WHEN mp.start_date > CAST(GETDATE() AS DATE) THEN N'Chưa bắt đầu'
        WHEN mp.remaining_sessions = 0 THEN N'Đã dùng hết'
        WHEN st.plan_code IS NOT NULL AND EXISTS (
            SELECT 1 FROM dbo.SPA_USAGE u WHERE u.member_plan_id = mp.member_plan_id
        ) THEN N'Đã dùng hết'
        WHEN d.duration_months IS NOT NULL
             AND CAST(GETDATE() AS DATE) >= DATEADD(month, d.duration_months, mp.start_date)
            THEN N'Hết hạn'
        ELSE N'Còn hiệu lực'
    END AS status
FROM dbo.MEMBER_PLAN mp
JOIN dbo.SERVICE_PLAN sp ON sp.plan_code = mp.plan_code
JOIN dbo.SERVICE s ON s.service_id = sp.service_id
LEFT JOIN dbo.TERM_PLAN tp ON tp.plan_code = mp.plan_code
LEFT JOIN dbo.PT_PLAN pt ON pt.plan_code = mp.plan_code
LEFT JOIN dbo.SPA_TICKET st ON st.plan_code = mp.plan_code
CROSS APPLY (SELECT COALESCE(tp.duration_months, pt.duration_months) AS duration_months) d;
GO

CREATE OR ALTER VIEW dbo.vw_MemberSummary
AS
SELECT
    m.member_id,
    m.full_name,
    m.phone,
    m.email,
    m.national_id,
    m.gender,
    CONVERT(CHAR(10), m.dob, 23) AS dob,
    CONVERT(CHAR(10), m.reg_date, 23) AS reg_date,
    m.card_code,
    t.tier_name,
    t.discount_pct,
    COALESCE(ys.spending, 0) AS year_spending,
    COALESCE(ys.points, 0) AS year_points,
    COALESCE(p.plan_count, 0) AS plan_count,
    COALESCE(p.active_plan_count, 0) AS active_plan_count,
    p.active_plan_names,
    CONVERT(CHAR(10), p.next_end_date, 23) AS next_end_date,
    CONVERT(CHAR(19), c.last_check_in, 126) AS last_check_in,
    CASE
        WHEN COALESCE(p.active_plan_count, 0) = 0 AND COALESCE(p.future_plan_count, 0) > 0 THEN N'Chưa bắt đầu'
        WHEN COALESCE(p.active_plan_count, 0) = 0 AND COALESCE(p.plan_count, 0) > 0 THEN N'Hết hạn'
        WHEN COALESCE(p.active_plan_count, 0) = 0 THEN N'Chưa có gói'
        WHEN p.next_end_date < DATEADD(day, 14, CAST(GETDATE() AS DATE)) THEN N'Sắp hết hạn'
        ELSE N'Còn hiệu lực'
    END AS status
FROM dbo.MEMBER m
OUTER APPLY (
    SELECT spending, points
    FROM dbo.MEMBER_YEAR_STAT
    WHERE member_id = m.member_id AND [year] = YEAR(GETDATE())
) ys
CROSS APPLY (
    SELECT TOP (1) tier_name, discount_pct
    FROM dbo.TIER
    WHERE min_annual_spend <= COALESCE(ys.spending, 0)
    ORDER BY min_annual_spend DESC
) t
OUTER APPLY (
    SELECT
        COUNT(*) AS plan_count,
        SUM(CASE WHEN v.status = N'Còn hiệu lực' THEN 1 ELSE 0 END) AS active_plan_count,
        SUM(CASE WHEN v.status = N'Chưa bắt đầu' THEN 1 ELSE 0 END) AS future_plan_count,
        STRING_AGG(CASE WHEN v.status = N'Còn hiệu lực' THEN v.plan_name END, N', ') AS active_plan_names,
        MIN(CASE WHEN v.status = N'Còn hiệu lực' THEN v.end_date END) AS next_end_date
    FROM dbo.vw_MemberPlanStatus v
    WHERE v.member_id = m.member_id
) p
OUTER APPLY (
    SELECT MAX(check_in_time) AS last_check_in
    FROM dbo.CHECKIN
    WHERE member_id = m.member_id
) c;
GO

CREATE OR ALTER PROCEDURE dbo.usp_RefreshMemberPlanStatus
    @member_id INT = NULL
AS
BEGIN
    SET NOCOUNT ON;

    UPDATE mp
    SET status = v.status
    FROM dbo.MEMBER_PLAN mp
    JOIN dbo.vw_MemberPlanStatus v ON v.member_plan_id = mp.member_plan_id
    WHERE mp.status = N'Còn hiệu lực'
      AND v.status IN (N'Hết hạn',N'Đã dùng hết')
      AND (@member_id IS NULL OR mp.member_id = @member_id);
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_CreateMember
    @full_name NVARCHAR(150),
    @phone VARCHAR(20),
    @email VARCHAR(254),
    @national_id VARCHAR(30),
    @gender NVARCHAR(10),
    @dob DATE
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @today DATE = CAST(GETDATE() AS DATE);
    DECLARE @member_id INT;

    SELECT
        @full_name = NULLIF(LTRIM(RTRIM(@full_name)), N''),
        @phone = NULLIF(LTRIM(RTRIM(@phone)), ''),
        @email = NULLIF(LOWER(LTRIM(RTRIM(@email))), ''),
        @national_id = NULLIF(LTRIM(RTRIM(@national_id)), '');

    IF @full_name IS NULL OR @phone IS NULL OR @email IS NULL OR @national_id IS NULL
       OR @gender IS NULL OR @dob IS NULL
        THROW 50001, N'Vui lòng nhập đủ họ tên, số điện thoại, email, CCCD, giới tính và ngày sinh.', 1;
    IF @gender NOT IN (N'Nam', N'Nữ', N'Khác')
        THROW 50001, N'Giới tính phải là Nam, Nữ hoặc Khác.', 1;
    IF @dob > DATEADD(year, -16, @today)
        THROW 50001, N'Hội viên phải đủ 16 tuổi.', 1;

    BEGIN TRY
        BEGIN TRANSACTION;

        IF EXISTS (SELECT 1 FROM dbo.MEMBER WITH (UPDLOCK, HOLDLOCK) WHERE phone = @phone)
            THROW 50002, N'Số điện thoại đã được dùng cho hội viên khác.', 1;
        IF EXISTS (SELECT 1 FROM dbo.MEMBER WITH (UPDLOCK, HOLDLOCK) WHERE email = @email)
            THROW 50002, N'Email đã được dùng cho hội viên khác.', 1;
        IF EXISTS (SELECT 1 FROM dbo.MEMBER WITH (UPDLOCK, HOLDLOCK) WHERE national_id = @national_id)
            THROW 50002, N'CCCD đã được dùng cho hội viên khác.', 1;

        SET @member_id = NEXT VALUE FOR dbo.MemberIdSequence;

        INSERT INTO dbo.MEMBER (member_id, full_name, phone, email, national_id, gender, dob, reg_date, card_code)
        VALUES (
            @member_id, @full_name, @phone, @email, @national_id, @gender, @dob, @today,
            CONCAT('CARD', RIGHT(CONCAT('000', @member_id),
                CASE WHEN @member_id < 1000 THEN 3 ELSE LEN(@member_id) END))
        );

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;

    SELECT * FROM dbo.vw_MemberSummary WHERE member_id = @member_id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_UpdateMember
    @member_id INT,
    @full_name NVARCHAR(150),
    @phone VARCHAR(20),
    @email VARCHAR(254),
    @national_id VARCHAR(30),
    @gender NVARCHAR(10),
    @dob DATE
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @reg_date DATE;

    SELECT
        @full_name = NULLIF(LTRIM(RTRIM(@full_name)), N''),
        @phone = NULLIF(LTRIM(RTRIM(@phone)), ''),
        @email = NULLIF(LOWER(LTRIM(RTRIM(@email))), ''),
        @national_id = NULLIF(LTRIM(RTRIM(@national_id)), '');

    IF @full_name IS NULL OR @phone IS NULL OR @email IS NULL OR @national_id IS NULL
       OR @gender IS NULL OR @dob IS NULL
        THROW 50001, N'Vui lòng nhập đủ họ tên, số điện thoại, email, CCCD, giới tính và ngày sinh.', 1;
    IF @gender NOT IN (N'Nam', N'Nữ', N'Khác')
        THROW 50001, N'Giới tính phải là Nam, Nữ hoặc Khác.', 1;

    BEGIN TRY
        BEGIN TRANSACTION;

        SELECT @reg_date = reg_date
        FROM dbo.MEMBER WITH (UPDLOCK, HOLDLOCK)
        WHERE member_id = @member_id;

        IF @reg_date IS NULL
            THROW 50004, N'Không tìm thấy hội viên.', 1;
        IF @dob > DATEADD(year, -16, @reg_date)
            THROW 50001, N'Hội viên phải đủ 16 tuổi tại ngày đăng ký.', 1;
        IF EXISTS (SELECT 1 FROM dbo.MEMBER WITH (UPDLOCK, HOLDLOCK)
                   WHERE phone = @phone AND member_id <> @member_id)
            THROW 50002, N'Số điện thoại đã được dùng cho hội viên khác.', 1;
        IF EXISTS (SELECT 1 FROM dbo.MEMBER WITH (UPDLOCK, HOLDLOCK)
                   WHERE email = @email AND member_id <> @member_id)
            THROW 50002, N'Email đã được dùng cho hội viên khác.', 1;
        IF EXISTS (SELECT 1 FROM dbo.MEMBER WITH (UPDLOCK, HOLDLOCK)
                   WHERE national_id = @national_id AND member_id <> @member_id)
            THROW 50002, N'CCCD đã được dùng cho hội viên khác.', 1;

        UPDATE dbo.MEMBER
        SET full_name = @full_name,
            phone = @phone,
            email = @email,
            national_id = @national_id,
            gender = @gender,
            dob = @dob
        WHERE member_id = @member_id;

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;

    SELECT * FROM dbo.vw_MemberSummary WHERE member_id = @member_id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_DeleteMember
    @member_id INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    BEGIN TRY
        BEGIN TRANSACTION;

        IF NOT EXISTS (SELECT 1 FROM dbo.MEMBER WITH (UPDLOCK, HOLDLOCK) WHERE member_id = @member_id)
            THROW 50004, N'Không tìm thấy hội viên.', 1;
        IF EXISTS (SELECT 1 FROM dbo.MEMBER_PLAN WHERE member_id = @member_id)
           OR EXISTS (SELECT 1 FROM dbo.INVOICE WHERE member_id = @member_id)
           OR EXISTS (SELECT 1 FROM dbo.CHECKIN WHERE member_id = @member_id)
           OR EXISTS (SELECT 1 FROM dbo.MEMBER_YEAR_STAT WHERE member_id = @member_id)
            THROW 50002, N'Hội viên đã có gói tập, hóa đơn hoặc lịch sử ra vào nên không thể xóa.', 1;

        DELETE FROM dbo.MEMBER WHERE member_id = @member_id;

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
GO

/* 3. Staff and PT workflows; unique indexes enforce assignment/booking integrity */
SET XACT_ABORT ON;
GO

CREATE SEQUENCE dbo.StaffIdSequence AS INT START WITH 1000 INCREMENT BY 1;
GO

DECLARE @next INT = (
    SELECT ISNULL(MAX(staff_id), 0) + 1
    FROM dbo.STAFF
);

IF @next > 1000
BEGIN
    DECLARE @statement NVARCHAR(200) =
        N'ALTER SEQUENCE dbo.StaffIdSequence RESTART WITH ' + CONVERT(NVARCHAR(20), @next);
    EXEC sp_executesql @statement;
END;
GO

ALTER TABLE dbo.STAFF
ADD CONSTRAINT DF_STAFF_id
    DEFAULT (NEXT VALUE FOR dbo.StaffIdSequence) FOR staff_id;
GO

CREATE SEQUENCE dbo.PtAppointmentIdSequence AS INT START WITH 1000 INCREMENT BY 1;
GO

DECLARE @next INT = (
    SELECT ISNULL(MAX(appointment_id), 0) + 1
    FROM dbo.PT_APPOINTMENT
);

IF @next > 1000
BEGIN
    DECLARE @statement NVARCHAR(200) =
        N'ALTER SEQUENCE dbo.PtAppointmentIdSequence RESTART WITH ' + CONVERT(NVARCHAR(20), @next);
    EXEC sp_executesql @statement;
END;
GO

ALTER TABLE dbo.PT_APPOINTMENT
ADD CONSTRAINT DF_PT_APPOINTMENT_id
    DEFAULT (NEXT VALUE FOR dbo.PtAppointmentIdSequence) FOR appointment_id;
GO

CREATE UNIQUE INDEX UX_WORK_ASSIGNMENT_active
    ON dbo.WORK_ASSIGNMENT(staff_id)
    WHERE end_date IS NULL;
GO

CREATE UNIQUE INDEX UX_PT_APPOINTMENT_member_slot
    ON dbo.PT_APPOINTMENT(member_plan_id, appt_date, start_time)
    WHERE status <> N'Hủy';
GO

CREATE OR ALTER PROCEDURE dbo.usp_CreateStaff
    @full_name NVARCHAR(150),
    @phone VARCHAR(20),
    @branch_id INT,
    @position NVARCHAR(30),
    @start_date DATE,
    @base_salary DECIMAL(19, 2)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRAN;

    IF @start_date > CONVERT(DATE, SYSDATETIME()) OR @base_salary <= 0
        THROW 50001, N'Ngày bắt đầu hoặc lương không hợp lệ.', 1;

    IF @position = N'Quản lý chi nhánh' AND EXISTS (
        SELECT 1
        FROM dbo.WORK_ASSIGNMENT WITH (UPDLOCK, HOLDLOCK)
        WHERE branch_id = @branch_id
          AND position = @position
          AND end_date IS NULL
    )
        THROW 50002, N'Chi nhánh đã có quản lý.', 1;

    DECLARE @created TABLE (staff_id INT);

    INSERT dbo.STAFF (full_name, phone)
        OUTPUT inserted.staff_id INTO @created
        VALUES (TRIM(@full_name), TRIM(@phone));

    DECLARE @id INT = (SELECT staff_id FROM @created);

    INSERT dbo.WORK_ASSIGNMENT (staff_id, start_date, branch_id, position)
        VALUES (@id, @start_date, @branch_id, @position);

    INSERT dbo.SALARY_HISTORY (staff_id, effective_date, base_salary)
        VALUES (@id, @start_date, @base_salary);

    IF @position = N'HLV'
        INSERT dbo.TRAINER (staff_id) VALUES (@id);

    COMMIT;
    SELECT @id AS staff_id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_UpdateStaff
    @staff_id INT,
    @full_name NVARCHAR(150),
    @phone VARCHAR(20),
    @base_salary DECIMAL(19, 2) = NULL,
    @effective_date DATE = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRAN;

    IF NOT EXISTS (SELECT 1 FROM dbo.STAFF WITH (UPDLOCK) WHERE staff_id = @staff_id)
        THROW 50004, N'Không tìm thấy nhân viên.', 1;

    IF @base_salary IS NOT NULL AND (@base_salary <= 0 OR @effective_date IS NULL)
        THROW 50001, N'Lương hoặc ngày hiệu lực không hợp lệ.', 1;

    UPDATE dbo.STAFF
    SET full_name = TRIM(@full_name), phone = TRIM(@phone)
    WHERE staff_id = @staff_id;

    IF @base_salary IS NOT NULL
        INSERT dbo.SALARY_HISTORY (staff_id, effective_date, base_salary)
            VALUES (@staff_id, @effective_date, @base_salary);

    COMMIT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_TransferStaff
    @staff_id INT,
    @branch_id INT,
    @position NVARCHAR(30),
    @start_date DATE
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
        DECLARE @old_start DATE, @old_position NVARCHAR(30), @today DATE=CONVERT(DATE,SYSDATETIME());
        SELECT @old_start=start_date, @old_position=position
        FROM dbo.WORK_ASSIGNMENT WITH (UPDLOCK, HOLDLOCK)
        WHERE staff_id=@staff_id AND end_date IS NULL;

        IF @old_start IS NULL
            THROW 50004, N'Nhân viên không có phân công hiện tại.', 1;
        IF @start_date IS NULL OR @start_date<=@old_start OR @start_date>@today
            THROW 50001, N'Ngày điều chuyển không hợp lệ.', 1;
        IF @start_date < DATEFROMPARTS(YEAR(@today),MONTH(@today),1)
            THROW 50002, N'Không được điều chuyển hồi tố vào tháng đã qua.', 1;

        IF @position=N'Quản lý chi nhánh' AND EXISTS (
            SELECT 1 FROM dbo.WORK_ASSIGNMENT WITH (UPDLOCK,HOLDLOCK)
            WHERE branch_id=@branch_id AND position=@position AND end_date IS NULL AND staff_id<>@staff_id
        )
            THROW 50002, N'Chi nhánh đã có quản lý.', 1;

        IF @old_position=N'HLV' AND EXISTS (
            SELECT 1 FROM dbo.PT_APPOINTMENT WITH (UPDLOCK,HOLDLOCK)
            WHERE trainer_id=@staff_id AND status=N'Đã hoàn thành' AND appt_date>=@start_date
        )
            THROW 50002, N'Không thể điều chuyển: có buổi PT đã hoàn thành từ ngày điều chuyển.', 1;

        IF @old_position=N'HLV' AND @position<>N'HLV' AND EXISTS (
            SELECT 1 FROM dbo.PT_APPOINTMENT WITH (UPDLOCK,HOLDLOCK)
            WHERE trainer_id=@staff_id AND status=N'Đã đặt' AND appt_date>=@start_date
        )
            THROW 50002, N'HLV còn lịch đã đặt từ ngày điều chuyển; hãy xử lý lịch trước khi đổi chức vụ.', 1;

        UPDATE dbo.WORK_ASSIGNMENT SET end_date=DATEADD(day,-1,@start_date)
        WHERE staff_id=@staff_id AND end_date IS NULL;
        INSERT dbo.WORK_ASSIGNMENT(staff_id,start_date,branch_id,position)
        VALUES (@staff_id,@start_date,@branch_id,@position);
        IF @position=N'HLV' AND NOT EXISTS (SELECT 1 FROM dbo.TRAINER WHERE staff_id=@staff_id)
            INSERT dbo.TRAINER(staff_id) VALUES (@staff_id);
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_EndStaffAssignment
    @staff_id INT,
    @end_date DATE
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRAN;

    DECLARE @start DATE;

    SELECT @start = start_date
    FROM dbo.WORK_ASSIGNMENT WITH (UPDLOCK, HOLDLOCK)
    WHERE staff_id = @staff_id AND end_date IS NULL;

    IF @start IS NULL
        THROW 50004, N'Nhân viên không có phân công hiện tại.', 1;

    IF @end_date < @start OR @end_date > CONVERT(DATE, SYSDATETIME())
        THROW 50001, N'Ngày nghỉ không hợp lệ.', 1;

    IF EXISTS (
        SELECT 1
        FROM dbo.PT_APPOINTMENT
        WHERE trainer_id = @staff_id
          AND status = N'Đã đặt'
          AND appt_date > @end_date
    )
        THROW 50002, N'HLV còn lịch hẹn sau ngày nghỉ; hãy xử lý lịch trước.', 1;

    UPDATE dbo.WORK_ASSIGNMENT
    SET end_date = @end_date
    WHERE staff_id = @staff_id AND end_date IS NULL;

    COMMIT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_DeleteStaff
    @staff_id INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRAN;

    IF NOT EXISTS (SELECT 1 FROM dbo.STAFF WITH (UPDLOCK) WHERE staff_id = @staff_id)
        THROW 50004, N'Không tìm thấy nhân viên.', 1;

    IF EXISTS (SELECT 1 FROM dbo.INVOICE WHERE staff_id = @staff_id)
       OR EXISTS (SELECT 1 FROM dbo.STOCK_RECEIPT WHERE staff_id = @staff_id)
       OR EXISTS (SELECT 1 FROM dbo.PT_APPOINTMENT WHERE trainer_id = @staff_id)
        THROW 50002, N'Nhân viên đã có giao dịch hoặc lịch hẹn; hãy ghi nhận nghỉ việc.', 1;

    DELETE dbo.TRAINER WHERE staff_id = @staff_id;
    DELETE dbo.SALARY_HISTORY WHERE staff_id = @staff_id;
    DELETE dbo.WORK_ASSIGNMENT WHERE staff_id = @staff_id;
    DELETE dbo.STAFF WHERE staff_id = @staff_id;

    COMMIT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_CreatePtAppointment
    @member_plan_id INT,
    @trainer_id INT,
    @branch_id INT,
    @appt_date DATE,
    @start_time TIME(0)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRAN;

    DECLARE @member_id INT, @remaining INT, @plan_start DATE, @duration INT;

    SELECT @member_id = mp.member_id,
           @remaining = mp.remaining_sessions,
           @plan_start = mp.start_date,
           @duration = p.duration_months
    FROM dbo.MEMBER_PLAN mp WITH (UPDLOCK, HOLDLOCK)
    JOIN dbo.PT_PLAN p ON p.plan_code = mp.plan_code
    WHERE mp.member_plan_id = @member_plan_id;

    IF @member_id IS NULL
       OR @remaining <= 0
       OR @appt_date < @plan_start
       OR @appt_date >= DATEADD(month, @duration, @plan_start)
        THROW 50001, N'Gói PT không hợp lệ hoặc đã hết hiệu lực.', 1;

    IF @appt_date < CONVERT(DATE, SYSDATETIME())
       OR (@appt_date = CONVERT(DATE, SYSDATETIME())
           AND @start_time <= CONVERT(TIME(0), SYSDATETIME()))
        THROW 50001, N'Giờ hẹn phải ở tương lai.', 1;

    DECLARE @open TIME(0), @close TIME(0);

    SELECT @open = b.open_time, @close = b.close_time
    FROM dbo.BRANCH b
    WHERE b.branch_id = @branch_id AND b.status = N'Mở cửa';

    IF @open IS NULL
       OR @start_time < @open
       OR @start_time >= @close
       OR DATEPART(hour, @start_time) = 23
       OR DATEADD(hour, 1, @start_time) > @close
       OR DATEPART(minute, @start_time) <> 0
        THROW 50001, N'Giờ hẹn ngoài giờ hoạt động của chi nhánh.', 1;

    IF NOT EXISTS (
        SELECT 1
        FROM dbo.TRAINER t
        JOIN dbo.WORK_ASSIGNMENT w WITH (UPDLOCK, HOLDLOCK) ON w.staff_id = t.staff_id
        WHERE t.staff_id = @trainer_id
          AND w.position = N'HLV'
          AND w.start_date <= @appt_date
          AND (w.end_date IS NULL OR w.end_date >= @appt_date)
    )
        THROW 50001, N'HLV không có phân công HLV có hiệu lực vào ngày này.', 1;

    -- The hosting branch must offer PT, even when the trainer works elsewhere.
    IF NOT EXISTS (
        SELECT 1 FROM dbo.BRANCH_SERVICE bs
        JOIN dbo.SERVICE s ON s.service_id = bs.service_id
        WHERE bs.branch_id = @branch_id AND s.name = N'PT'
    )
        THROW 50001, N'Chi nhánh tổ chức không cung cấp dịch vụ PT.', 1;

    DECLARE @lock_result INT;
    DECLARE @lock_name NVARCHAR(255) = CONCAT(
        N'pt-member-', @member_id, N'-',
        CONVERT(char(10), @appt_date, 23), N'-',
        CONVERT(char(5), @start_time, 108)
    );

    EXEC @lock_result = sp_getapplock
        @Resource = @lock_name,
        @LockMode = 'Exclusive',
        @LockOwner = 'Transaction';

    IF @lock_result < 0
        THROW 50002, N'Không thể giữ giờ hẹn; vui lòng thử lại.', 1;

    IF EXISTS (
        SELECT 1
        FROM dbo.PT_APPOINTMENT WITH (UPDLOCK, HOLDLOCK)
        WHERE trainer_id = @trainer_id
          AND appt_date = @appt_date
          AND start_time = @start_time
          AND status <> N'Hủy'
    )
        THROW 50002, N'HLV đã có lịch ở giờ này.', 1;

    IF EXISTS (
        SELECT 1
        FROM dbo.PT_APPOINTMENT a WITH (UPDLOCK, HOLDLOCK)
        JOIN dbo.MEMBER_PLAN mp ON mp.member_plan_id = a.member_plan_id
        WHERE mp.member_id = @member_id
          AND a.appt_date = @appt_date
          AND a.start_time = @start_time
          AND a.status <> N'Hủy'
    )
        THROW 50002, N'Hội viên đã có lịch ở giờ này.', 1;

    IF (
        SELECT COUNT(*)
        FROM dbo.PT_APPOINTMENT
        WHERE member_plan_id = @member_plan_id AND status = N'Đã đặt'
    ) >= @remaining
        THROW 50002, N'Số buổi chưa hoàn thành đã đạt số buổi còn lại.', 1;

    DECLARE @created TABLE (appointment_id INT);

    INSERT dbo.PT_APPOINTMENT (
        member_plan_id, trainer_id, branch_id, appt_date, start_time, status
    )
        OUTPUT inserted.appointment_id INTO @created
        VALUES (
            @member_plan_id, @trainer_id, @branch_id,
            @appt_date, @start_time, N'Đã đặt'
        );

    COMMIT;
    SELECT appointment_id FROM @created;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_CancelPtAppointment
    @appointment_id INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRAN;

    UPDATE dbo.PT_APPOINTMENT
    SET status = N'Hủy'
    WHERE appointment_id = @appointment_id
      AND status = N'Đã đặt'
      AND DATEADD(
          hour, DATEPART(hour, start_time), CONVERT(DATETIME2(0), appt_date)
      ) > SYSDATETIME();

    IF @@ROWCOUNT = 0
        THROW 50002, N'Lịch hẹn không còn có thể hủy.', 1;

    COMMIT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_CompletePtAppointment
    @appointment_id INT,
    @trainer_id INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRAN;

    DECLARE @plan_id INT;

    SELECT @plan_id = member_plan_id
    FROM dbo.PT_APPOINTMENT WITH (UPDLOCK, HOLDLOCK)
    WHERE appointment_id = @appointment_id
      AND trainer_id = @trainer_id
      AND status = N'Đã đặt'
      AND DATEADD(
          hour, DATEPART(hour, start_time) + 1, CONVERT(DATETIME2(0), appt_date)
      ) <= SYSDATETIME();

    IF @plan_id IS NULL
        THROW 50002, N'Lịch hẹn không thể hoàn thành hoặc không thuộc HLV này.', 1;

    UPDATE dbo.MEMBER_PLAN
    SET remaining_sessions = remaining_sessions - 1
    WHERE member_plan_id = @plan_id AND remaining_sessions > 0;

    IF @@ROWCOUNT = 0
        THROW 50002, N'Gói PT không còn buổi.', 1;

    UPDATE dbo.PT_APPOINTMENT
    SET status = N'Đã hoàn thành', completed_at = SYSDATETIME()
    WHERE appointment_id = @appointment_id;

    COMMIT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_ReviewTrainer
    @appointment_id INT,
    @member_id INT,
    @rating TINYINT,
    @comment NVARCHAR(2000) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRAN;

    DECLARE @trainer_id INT;

    SELECT @trainer_id = a.trainer_id
    FROM dbo.PT_APPOINTMENT a
    JOIN dbo.MEMBER_PLAN mp ON mp.member_plan_id = a.member_plan_id
    WHERE a.appointment_id = @appointment_id
      AND mp.member_id = @member_id
      AND a.status = N'Đã hoàn thành';

    IF @trainer_id IS NULL OR @rating NOT BETWEEN 1 AND 5
        THROW 50001, N'Chỉ hội viên của buổi đã hoàn thành mới được đánh giá.', 1;

    IF EXISTS (SELECT 1 FROM dbo.TRAINER_REVIEW WHERE appointment_id = @appointment_id)
        THROW 50002, N'Buổi tập đã được đánh giá.', 1;

    INSERT dbo.TRAINER_REVIEW (appointment_id, rating, comment, reviewed_at)
        VALUES (@appointment_id, @rating, NULLIF(TRIM(@comment), N''), SYSDATETIME());

    UPDATE dbo.TRAINER
    SET avg_rating = (
        SELECT AVG(CONVERT(DECIMAL(4, 2), r.rating))
        FROM dbo.TRAINER_REVIEW r
        JOIN dbo.PT_APPOINTMENT a ON a.appointment_id = r.appointment_id
        WHERE a.trainer_id = @trainer_id
    )
    WHERE staff_id = @trainer_id;

    COMMIT;
END;
GO

/* 4. Branch configuration and dedicated manager/sales staff */
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
GO

BEGIN TRY
    BEGIN TRANSACTION;
    IF OBJECT_ID('dbo.vw_MemberPlanStatus', 'V') IS NULL
        THROW 50001, 'Branch setup requires the member views in section 2.', 1;
    IF COL_LENGTH('dbo.BRANCH_AMENITY', 'quantity') IS NULL
    BEGIN
        -- An existing assignment represents at least one amenity. The old schema
        -- did not record counts; review these initial quantities in the catalog.
        ALTER TABLE dbo.BRANCH_AMENITY ADD quantity INT NOT NULL
            CONSTRAINT DF_BRANCH_AMENITY_quantity_upgrade DEFAULT (1) WITH VALUES;
        -- Match fresh migration 001: future inserts must supply their quantity.
        ALTER TABLE dbo.BRANCH_AMENITY DROP CONSTRAINT DF_BRANCH_AMENITY_quantity_upgrade;
    END;
    IF OBJECT_ID('dbo.BranchIdSequence', 'SO') IS NULL
    BEGIN
        DECLARE @next BIGINT, @statement NVARCHAR(MAX);
        SELECT @next = COALESCE(MAX(CONVERT(BIGINT, branch_id)), 0) + 1
        FROM dbo.BRANCH WITH (TABLOCKX, HOLDLOCK);
        IF @next > 2147483647 THROW 50001, 'Branch IDs exhausted.', 1;
        SET @statement = N'CREATE SEQUENCE dbo.BranchIdSequence AS INT START WITH ' + CONVERT(NVARCHAR(20), @next) + N' INCREMENT BY 1 NO CYCLE;';
        EXEC sys.sp_executesql @statement;
        ALTER TABLE dbo.BRANCH ADD CONSTRAINT DF_BRANCH_branch_id DEFAULT (NEXT VALUE FOR dbo.BranchIdSequence) FOR branch_id;
    END;
    COMMIT;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK;
    THROW;
END CATCH;
GO

CREATE OR ALTER PROCEDURE dbo.usp_SetBranchServices
    @branch_id INT,
    @service_ids NVARCHAR(MAX),
    @confirm_removal BIT = 0
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF @service_ids IS NULL OR ISJSON(@service_ids) <> 1 OR LEFT(LTRIM(@service_ids), 1) <> '['
        THROW 50001, N'Danh sách dịch vụ không hợp lệ.', 1;
    DECLARE @ids TABLE (id INT PRIMARY KEY);
    IF EXISTS (SELECT 1 FROM OPENJSON(@service_ids) WHERE [type] <> 2 OR TRY_CONVERT(INT, value) IS NULL OR TRY_CONVERT(INT, value) <= 0)
        THROW 50001, N'Mã dịch vụ không hợp lệ.', 1;
    IF EXISTS (SELECT value FROM OPENJSON(@service_ids) GROUP BY value HAVING COUNT(*) > 1)
        THROW 50001, N'Dịch vụ không được lặp lại.', 1;
    INSERT INTO @ids SELECT CONVERT(INT, value) FROM OPENJSON(@service_ids);
    BEGIN TRY
        BEGIN TRANSACTION;
        DECLARE @status NVARCHAR(20);
        SELECT @status = status FROM dbo.BRANCH WITH (UPDLOCK, HOLDLOCK) WHERE branch_id = @branch_id;
        IF @status IS NULL THROW 50004, N'Không tìm thấy chi nhánh.', 1;
        IF EXISTS (SELECT 1 FROM @ids i WHERE NOT EXISTS (SELECT 1 FROM dbo.SERVICE s WITH (HOLDLOCK) WHERE s.service_id=i.id))
            THROW 50001, N'Dịch vụ không tồn tại.', 1;
        DECLARE @removed TABLE (id INT PRIMARY KEY);
        INSERT INTO @removed SELECT service_id FROM dbo.BRANCH_SERVICE WITH (UPDLOCK, HOLDLOCK)
        WHERE branch_id=@branch_id AND service_id NOT IN (SELECT id FROM @ids);
        IF @confirm_removal=0 AND EXISTS (
            SELECT 1 FROM dbo.vw_MemberPlanStatus v
            JOIN dbo.SERVICE_PLAN p ON p.plan_code=v.plan_code
            JOIN @removed r ON r.id=p.service_id WHERE v.status=N'Còn hiệu lực'
        )
            THROW 50006, N'Dịch vụ đang có hội viên sở hữu gói còn hiệu lực. Đọc cảnh báo và xác nhận gỡ dịch vụ trước khi lưu.', 1;
        DELETE bs FROM dbo.BRANCH_SERVICE bs WHERE branch_id=@branch_id AND service_id IN (SELECT id FROM @removed);
        INSERT INTO dbo.BRANCH_SERVICE (branch_id,service_id)
        SELECT @branch_id,i.id FROM @ids i WHERE NOT EXISTS (
            SELECT 1 FROM dbo.BRANCH_SERVICE bs WHERE bs.branch_id=@branch_id AND bs.service_id=i.id
        );
        COMMIT;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK;
        THROW;
    END CATCH;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_AssignBranchManager @branch_id INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF @@TRANCOUNT=0 THROW 50001, N'Gán quản lý phải nằm trong giao dịch tạo chi nhánh.', 1;
    DECLARE @today DATE=CAST(GETDATE() AS DATE), @branch_name NVARCHAR(150), @manager INT;
    SELECT @branch_name=name FROM dbo.BRANCH WITH (UPDLOCK,HOLDLOCK) WHERE branch_id=@branch_id;
    IF @branch_name IS NULL THROW 50004, N'Không tìm thấy chi nhánh.', 1;
    IF EXISTS (SELECT 1 FROM dbo.WORK_ASSIGNMENT WITH (UPDLOCK,HOLDLOCK)
        WHERE branch_id=@branch_id AND position=N'Quản lý chi nhánh'
          AND start_date<=@today AND (end_date IS NULL OR end_date>=@today)) RETURN;

    DECLARE @max_staff BIGINT;
    SELECT @max_staff=COALESCE(MAX(CONVERT(BIGINT,staff_id)),0) FROM dbo.STAFF WITH (TABLOCKX,HOLDLOCK);
    IF @max_staff>=2147483647 THROW 50001, N'Không còn mã nhân viên để tạo quản lý.', 1;
    SET @manager=CONVERT(INT,@max_staff+1);
    DECLARE @phone VARCHAR(20)='000'+RIGHT('0000000000'+CONVERT(VARCHAR(10),@manager),10);
    INSERT dbo.STAFF(staff_id,full_name,phone)
    VALUES(@manager,LEFT(N'Quản lý CN'+CONVERT(NVARCHAR(10),@branch_id)+N' - '+@branch_name,150),@phone);
    INSERT dbo.WORK_ASSIGNMENT(staff_id,start_date,branch_id,end_date,position)
    VALUES(@manager,@today,@branch_id,NULL,N'Quản lý chi nhánh');
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_EnsureBranchSalesStaff @branch_id INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    -- Called within usp_SaveBranch so STAFF and assignment cannot survive a failed save.
    IF @@TRANCOUNT=0 THROW 50001, N'Tạo nhân viên phải nằm trong giao dịch cập nhật chi nhánh.', 1;
    DECLARE @today DATE=CAST(GETDATE() AS DATE), @branch_name NVARCHAR(150), @manager INT;
    SELECT @branch_name=name FROM dbo.BRANCH WITH (UPDLOCK,HOLDLOCK) WHERE branch_id=@branch_id;
    IF @branch_name IS NULL THROW 50004, N'Không tìm thấy chi nhánh.', 1;
    IF EXISTS (SELECT 1 FROM dbo.WORK_ASSIGNMENT WITH (UPDLOCK,HOLDLOCK)
        WHERE branch_id=@branch_id AND position=N'Nhân viên bán hàng'
          AND start_date<=@today AND (end_date IS NULL OR end_date>=@today)) RETURN;

    -- Create a dedicated sales employee when this branch has none. Existing STAFF rows and their
    -- assignments are never selected, moved or reused.
    DECLARE @max_staff BIGINT;
    SELECT @max_staff=COALESCE(MAX(CONVERT(BIGINT,staff_id)),0) FROM dbo.STAFF WITH (TABLOCKX,HOLDLOCK);
    IF @max_staff>=2147483647 THROW 50001, N'Không còn mã nhân viên để tạo nhân viên bán hàng.', 1;
    SET @manager=CONVERT(INT,@max_staff+1);
    -- 000 prefix denotes a placeholder contact, not a real personal phone.
    DECLARE @phone VARCHAR(20)='000'+RIGHT('0000000000'+CONVERT(VARCHAR(10),@manager),10);
    INSERT dbo.STAFF(staff_id,full_name,phone)
    VALUES(@manager,LEFT(N'Nhân viên bán hàng CN'+CONVERT(NVARCHAR(10),@branch_id)+N' - '+@branch_name,150),@phone);
    INSERT dbo.WORK_ASSIGNMENT(staff_id,start_date,branch_id,end_date,position)
    VALUES(@manager,@today,@branch_id,NULL,N'Nhân viên bán hàng');
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_SaveBranch
    @payload NVARCHAR(MAX),
    @branch_id INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF ISJSON(@payload)<>1 THROW 50001,N'Dữ liệu chi nhánh không hợp lệ.',1;
    DECLARE @name NVARCHAR(150)=NULLIF(TRIM(JSON_VALUE(@payload,'$.name')),N''),
        @street NVARCHAR(200)=NULLIF(TRIM(JSON_VALUE(@payload,'$.street')),N''),
        @ward NVARCHAR(100)=NULLIF(TRIM(JSON_VALUE(@payload,'$.ward')),N''),
        @city NVARCHAR(100)=NULLIF(TRIM(JSON_VALUE(@payload,'$.city')),N''),
        @open TIME(0)=TRY_CONVERT(TIME(0),JSON_VALUE(@payload,'$.open_time')),
        @close TIME(0)=TRY_CONVERT(TIME(0),JSON_VALUE(@payload,'$.close_time')),
        @capacity INT=TRY_CONVERT(INT,JSON_VALUE(@payload,'$.capacity')),
        @status NVARCHAR(20)=JSON_VALUE(@payload,'$.status'),
        @services NVARCHAR(MAX)=JSON_QUERY(@payload,'$.service_ids'),
        @phones NVARCHAR(MAX)=JSON_QUERY(@payload,'$.phones'),
        @amenities NVARCHAR(MAX)=JSON_QUERY(@payload,'$.amenities'),
        @confirm BIT=CASE WHEN JSON_VALUE(@payload,'$.confirm_service_removal')='true' THEN 1 ELSE 0 END;
    IF @name IS NULL OR @street IS NULL OR @ward IS NULL OR @city IS NULL
       OR @open IS NULL OR @close IS NULL OR @open>=@close OR @capacity IS NULL OR @capacity<=0
       OR @status IS NULL OR @status NOT IN (N'Mở cửa',N'Tạm đóng')
        THROW 50001,N'Thông tin chi nhánh không hợp lệ: kiểm tra địa chỉ, giờ hoạt động, sức chứa và trạng thái.',1;
    IF @services IS NULL OR @phones IS NULL OR @amenities IS NULL
       OR LEFT(LTRIM(@services),1)<>'[' OR LEFT(LTRIM(@phones),1)<>'[' OR LEFT(LTRIM(@amenities),1)<>'['
        THROW 50001,N'Danh sách điện thoại, dịch vụ, tiện ích phải là mảng.',1;
    IF EXISTS (SELECT 1 FROM OPENJSON(@phones) WHERE [type]<>1 OR LEN(value) NOT BETWEEN 9 AND 16 OR value LIKE '%[^+0-9]%')
        THROW 50001,N'Số điện thoại chi nhánh không hợp lệ.',1;
    IF EXISTS (SELECT value FROM OPENJSON(@phones) GROUP BY value HAVING COUNT(*)>1)
        THROW 50001,N'Số điện thoại chi nhánh bị trùng.',1;
    DECLARE @items TABLE (amenity_id INT PRIMARY KEY,quantity INT NOT NULL);
    IF EXISTS (SELECT 1 FROM OPENJSON(@amenities) WITH (amenity_id INT,quantity INT) WHERE amenity_id IS NULL OR amenity_id<=0 OR quantity IS NULL OR quantity<=0)
        THROW 50001,N'Tiện ích và số lượng phải là số nguyên dương.',1;
    INSERT INTO @items SELECT amenity_id,quantity FROM OPENJSON(@amenities) WITH (amenity_id INT,quantity INT);
    BEGIN TRY
        BEGIN TRANSACTION;
        DECLARE @new BIT=CASE WHEN @branch_id IS NULL THEN 1 ELSE 0 END;
        -- Product creation reads BRANCH under SERIALIZABLE; hold a product range
        -- while inserting the branch and its zero-stock pairs. Deadlocks roll back.
        IF @new=1
        BEGIN
            DECLARE @product_count INT;
            SELECT @product_count=COUNT(*) FROM dbo.PRODUCT WITH (TABLOCKX,HOLDLOCK);
            DECLARE @created TABLE (branch_id INT);
            INSERT INTO dbo.BRANCH(name,street,ward,city,open_time,close_time,capacity,status)
            OUTPUT INSERTED.branch_id INTO @created
            VALUES(@name,@street,@ward,@city,@open,@close,@capacity,@status);
            SELECT @branch_id=branch_id FROM @created;
        END
        ELSE
        BEGIN
            IF NOT EXISTS (SELECT 1 FROM dbo.BRANCH WITH (UPDLOCK,HOLDLOCK) WHERE branch_id=@branch_id)
                THROW 50004,N'Không tìm thấy chi nhánh.',1;
        END;
        IF EXISTS (SELECT 1 FROM @items i WHERE NOT EXISTS (SELECT 1 FROM dbo.AMENITY a WITH (HOLDLOCK) WHERE a.amenity_id=i.amenity_id))
            THROW 50001,N'Tiện ích không tồn tại.',1;
        EXEC dbo.usp_SetBranchServices @branch_id,@services,@confirm;
        UPDATE dbo.BRANCH SET name=@name,street=@street,ward=@ward,city=@city,
            open_time=@open,close_time=@close,capacity=@capacity,status=@status WHERE branch_id=@branch_id;
        DELETE FROM dbo.BRANCH_PHONE WHERE branch_id=@branch_id;
        INSERT INTO dbo.BRANCH_PHONE(branch_id,phone) SELECT @branch_id,value FROM OPENJSON(@phones);
        DELETE FROM dbo.BRANCH_AMENITY WHERE branch_id=@branch_id;
        INSERT INTO dbo.BRANCH_AMENITY(branch_id,amenity_id,quantity) SELECT @branch_id,amenity_id,quantity FROM @items;
        IF @new=1
        BEGIN
            INSERT INTO dbo.STOCK(branch_id,product_id,quantity) SELECT @branch_id,product_id,0 FROM dbo.PRODUCT;
            EXEC dbo.usp_AssignBranchManager @branch_id=@branch_id;
            EXEC dbo.usp_EnsureBranchSalesStaff @branch_id=@branch_id;
        END;
        COMMIT;
        SELECT @branch_id AS branch_id;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK;
        THROW;
    END CATCH;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_DeleteBranch @branch_id INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
        DECLARE @status NVARCHAR(20);
        SELECT @status=status FROM dbo.BRANCH WITH (UPDLOCK,HOLDLOCK) WHERE branch_id=@branch_id;
        IF @status IS NULL THROW 50004,N'Không tìm thấy chi nhánh.',1;
        IF @status<>N'Tạm đóng' THROW 50002,N'Chỉ xóa chi nhánh Tạm đóng chưa phát sinh nghiệp vụ.',1;
        IF EXISTS (SELECT 1 FROM dbo.INVOICE WITH (UPDLOCK,HOLDLOCK) WHERE branch_id=@branch_id)
           OR EXISTS (SELECT 1 FROM dbo.CHECKIN WITH (UPDLOCK,HOLDLOCK) WHERE branch_id=@branch_id)
           OR EXISTS (SELECT 1 FROM dbo.WORK_ASSIGNMENT WITH (UPDLOCK,HOLDLOCK) WHERE branch_id=@branch_id)
           OR EXISTS (SELECT 1 FROM dbo.PT_APPOINTMENT WITH (UPDLOCK,HOLDLOCK) WHERE branch_id=@branch_id)
           OR EXISTS (SELECT 1 FROM dbo.STOCK_RECEIPT WITH (UPDLOCK,HOLDLOCK) WHERE branch_id=@branch_id)
           OR EXISTS (SELECT 1 FROM dbo.ACCESS_GATE WITH (UPDLOCK,HOLDLOCK) WHERE branch_id=@branch_id)
           OR EXISTS (SELECT 1 FROM dbo.STOCK WITH (UPDLOCK,HOLDLOCK) WHERE branch_id=@branch_id AND quantity<>0)
            THROW 50002,N'Chi nhánh đã có lịch sử, nhân sự, cửa hoặc hàng tồn. Giữ dữ liệu và dùng Tạm đóng; không xóa.',1;
        DELETE FROM dbo.BRANCH_PHONE WHERE branch_id=@branch_id;
        DELETE FROM dbo.BRANCH_SERVICE WHERE branch_id=@branch_id;
        DELETE FROM dbo.BRANCH_AMENITY WHERE branch_id=@branch_id;
        DELETE FROM dbo.STOCK WHERE branch_id=@branch_id;
        DELETE FROM dbo.BRANCH WHERE branch_id=@branch_id;
        COMMIT;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK;
        THROW;
    END CATCH;
END;
GO

-- Backfill only missing current roles, including temporarily closed branches.
-- Lock branch creation while collecting the set so reruns cannot duplicate staff.
SET XACT_ABORT ON;
BEGIN TRY
    BEGIN TRANSACTION;
    DECLARE @branch_id INT, @today DATE=CAST(GETDATE() AS DATE), @branch_count INT;
    SELECT @branch_count=COUNT(*) FROM dbo.BRANCH WITH (TABLOCKX,HOLDLOCK);
    DECLARE @staff_before INT=(SELECT COUNT(*) FROM dbo.STAFF);
    DECLARE @ids TABLE(branch_id INT PRIMARY KEY);
    INSERT @ids SELECT branch_id FROM dbo.BRANCH;
    WHILE EXISTS(SELECT 1 FROM @ids)
    BEGIN
        SELECT TOP (1) @branch_id=branch_id FROM @ids ORDER BY branch_id;
        EXEC dbo.usp_AssignBranchManager @branch_id=@branch_id;
        EXEC dbo.usp_EnsureBranchSalesStaff @branch_id=@branch_id;
        DELETE FROM @ids WHERE branch_id=@branch_id;
    END;
    DECLARE @created INT=(SELECT COUNT(*) FROM dbo.STAFF)-@staff_before;
    COMMIT;
    SELECT @created AS created_staff_count;
END TRY
BEGIN CATCH
    IF XACT_STATE()<>0 ROLLBACK;
    THROW;
END CATCH;
GO

/* 5. Preserve catalog image/description defaults and existing custom content */
SET NOCOUNT ON;
SET XACT_ABORT ON;
IF COL_LENGTH('dbo.SERVICE','image_url') IS NULL
    THROW 50001, 'Apply migration 002 before service image defaults.', 1;
GO

BEGIN TRY
    BEGIN TRANSACTION;
    UPDATE s SET image_url=d.image_url
    FROM dbo.SERVICE s
    JOIN (VALUES
        (N'Gym',N'/images/packages/gym.jpg'),
        (N'Yoga',N'/images/packages/yoga1.jpg'),
        (N'GroupX',N'/images/packages/groupx.jpg'),
        (N'PT',N'/images/packages/pt.jpg'),
        (N'Spa',N'/images/packages/spaticket.jpg')
    ) d(name,image_url) ON d.name=s.name
    WHERE s.image_url IS NULL OR LEN(LTRIM(RTRIM(s.image_url)))=0;
    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO

SET NOCOUNT ON;
SET XACT_ABORT ON;
-- Compile the updates in a separate batch after upgrading older schemas.
BEGIN TRY
    BEGIN TRANSACTION;
    IF COL_LENGTH('dbo.SERVICE', 'description') IS NULL
        ALTER TABLE dbo.SERVICE ADD description NVARCHAR(300) NULL;
    IF COL_LENGTH('dbo.AMENITY', 'description') IS NULL
        ALTER TABLE dbo.AMENITY ADD description NVARCHAR(300) NULL;
    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO

BEGIN TRY
    BEGIN TRANSACTION;
    UPDATE s SET description=d.description
    FROM dbo.SERVICE s
    JOIN (VALUES
        (N'Gym', N'Dịch vụ tập luyện thể hình', N'Không gian tập luyện thể hình dành cho các bài tập sức mạnh và sức bền. Hội viên có thể lựa chọn chi nhánh có dịch vụ Gym để duy trì lịch tập phù hợp với nhu cầu cá nhân.', N'Tập luyện sức mạnh và sức bền.'),
        (N'Yoga', N'Lớp tập yoga', N'Dịch vụ tập yoga kết hợp các tư thế vận động, nhịp thở và sự linh hoạt. Khám phá chi nhánh có Yoga để lựa chọn hình thức tập luyện phù hợp với bản thân.', N'Luyện tư thế, nhịp thở và sự linh hoạt.'),
        (N'GroupX', N'Lớp tập nhóm', N'Dịch vụ tập luyện theo nhóm trong không khí năng động, kết hợp nhiều hình thức vận động. Phù hợp với hội viên yêu thích trải nghiệm tập luyện và giao lưu cùng những người có chung sở thích.', N'Tập luyện theo nhóm trong không khí năng động.'),
        (N'PT', N'Dịch vụ huấn luyện cá nhân', N'Huấn luyện cá nhân 1-1 cùng huấn luyện viên. Hội viên có gói PT còn hiệu lực và còn buổi có thể đặt lịch tại chi nhánh cung cấp PT, chọn huấn luyện viên và khung giờ phù hợp.', N'Huấn luyện cá nhân 1-1 cùng huấn luyện viên.'),
        (N'Spa', N'Dịch vụ chăm sóc và thư giãn', N'Dịch vụ chăm sóc và thư giãn tại chi nhánh có cung cấp Spa. Vé Spa lẻ sử dụng một lượt; hội viên xác nhận đã sử dụng vé trên ứng dụng để ghi nhận lượt dùng.', N'Chăm sóc và thư giãn sau buổi tập.')
    ) d(name,original_description,previous_description,description) ON d.name=s.name
    WHERE (s.description IS NULL OR LEN(LTRIM(RTRIM(s.description)))=0
       OR s.description=d.original_description OR s.description=d.previous_description)
      AND ISNULL(s.description,N'')<>d.description;

    UPDATE a SET description=d.description
    FROM dbo.AMENITY a
    JOIN (VALUES
        (1, N'Tủ đồ cá nhân', N'Cất giữ tư trang trong thời gian tập luyện.', N'Cất giữ tư trang khi tập.'),
        (2, N'Phòng thay đồ', N'Không gian thay trang phục trước và sau buổi tập.', N'Thay trang phục trước và sau buổi tập.'),
        (3, N'Phòng tắm', N'Khu vực tắm rửa sau khi tập luyện.', N'Tắm rửa sau khi tập.'),
        (4, N'Bãi giữ xe', N'Khu vực đỗ xe dành cho hội viên.', N'Khu vực đỗ xe cho hội viên.'),
        (5, N'Wi-Fi', N'Kết nối Internet tại chi nhánh.', N'Kết nối Internet tại chi nhánh.'),
        (6, N'Khăn tập', N'Khăn sử dụng trong buổi tập.', N'Khăn dùng trong buổi tập.'),
        (7, N'Nước uống', N'Nước uống phục vụ trong thời gian tập luyện.', N'Nước uống tại chi nhánh.'),
        (8, N'Phòng xông hơi', N'Không gian xông hơi và thư giãn.', N'Xông hơi và thư giãn.'),
        (9, N'Khu nghỉ ngơi', N'Khu vực nghỉ giữa các buổi tập.', N'Nghỉ ngơi giữa các bài tập.'),
        (10, N'Cân đo cơ thể', N'Thiết bị theo dõi cân nặng.', N'Theo dõi cân nặng.')
    ) d(amenity_id,name,previous_description,description)
      ON d.amenity_id=a.amenity_id
     AND (a.name=d.name OR a.name=CONCAT(N'Tiện ích ',d.amenity_id))
    WHERE (a.description IS NULL OR LEN(LTRIM(RTRIM(a.description)))=0
       OR a.description=CONCAT(N'Mô tả mẫu cho tiện ích ',d.amenity_id)
       OR a.description=d.previous_description)
      AND ISNULL(a.description,N'')<>d.description;
    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO

/* 6. Gates, check-in/out and history; final cross-branch entry policy */
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET ANSI_NULLS ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET ARITHABORT ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET QUOTED_IDENTIFIER ON;
SET NUMERIC_ROUNDABORT OFF;

BEGIN TRY
    BEGIN TRANSACTION;

    IF OBJECT_ID(N'dbo.CHECKIN', N'U') IS NULL
       OR OBJECT_ID(N'dbo.ACCESS_GATE', N'U') IS NULL
        THROW 50002, 'Gate setup requires 001_create_schema.sql.', 1;
    IF OBJECT_ID(N'dbo.vw_MemberPlanStatus', N'V') IS NULL
        THROW 50002, 'Gate setup requires the member plan view in section 2.', 1;

    IF OBJECT_ID(N'dbo.CheckinIdSequence', N'SO') IS NULL
    BEGIN
        DECLARE @next BIGINT, @statement NVARCHAR(MAX);

        -- Lock while selecting the next key so no concurrent insert races the setup.
        SELECT @next = COALESCE(MAX(CONVERT(BIGINT, checkin_id)), 0) + 1
        FROM dbo.CHECKIN WITH (TABLOCKX, HOLDLOCK);
        IF @next > 2147483647
            THROW 50003, 'CHECKIN has exhausted its INT primary key range.', 1;

        SET @statement = N'CREATE SEQUENCE dbo.CheckinIdSequence AS INT START WITH '
            + CONVERT(NVARCHAR(20), @next) + N' INCREMENT BY 1 MINVALUE 1 NO CYCLE;';
        EXEC sys.sp_executesql @statement;
        ALTER TABLE dbo.CHECKIN ADD CONSTRAINT DF_CHECKIN_checkin_id
            DEFAULT (NEXT VALUE FOR dbo.CheckinIdSequence) FOR checkin_id;
    END;

    -- Existing gates become active.
    IF COL_LENGTH(N'dbo.ACCESS_GATE', N'status') IS NULL
        EXEC sys.sp_executesql N'ALTER TABLE dbo.ACCESS_GATE ADD status NVARCHAR(20) NOT NULL
            CONSTRAINT DF_ACCESS_GATE_status DEFAULT N''Hoạt động''
            CONSTRAINT CK_ACCESS_GATE_status CHECK (status IN (N''Hoạt động'', N''Tạm ngưng''));';
    IF COL_LENGTH(N'dbo.ACCESS_GATE', N'description') IS NULL
        ALTER TABLE dbo.ACCESS_GATE ADD description NVARCHAR(100) NULL;

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
GO

CREATE OR ALTER VIEW dbo.vw_CheckinHistory
AS
SELECT
    c.checkin_id,
    c.member_id,
    m.full_name,
    m.card_code,
    c.branch_id,
    b.name AS branch_name,
    c.entry_gate_no,
    c.exit_gate_no,
    CONVERT(CHAR(10), c.check_in_time, 23) AS visit_date,
    CONVERT(CHAR(19), c.check_in_time, 126) AS check_in_time,
    CONVERT(CHAR(19), c.check_out_time, 126) AS check_out_time,
    DATEDIFF(minute, c.check_in_time, COALESCE(c.check_out_time, SYSDATETIME())) AS minutes,
    CASE WHEN c.check_out_time IS NULL THEN N'Đang trong chi nhánh' ELSE N'Đã check-out' END AS status
FROM dbo.CHECKIN AS c
JOIN dbo.MEMBER AS m ON m.member_id = c.member_id
JOIN dbo.BRANCH AS b ON b.branch_id = c.branch_id;
GO

CREATE OR ALTER VIEW dbo.vw_AccessGateSummary
AS
SELECT
    g.branch_id,
    b.name AS branch_name,
    g.gate_no,
    g.status,
    g.description,
    (SELECT COUNT(*) FROM dbo.CHECKIN AS c
     WHERE c.branch_id = g.branch_id AND c.entry_gate_no = g.gate_no
       AND CAST(c.check_in_time AS DATE) = CAST(GETDATE() AS DATE)) AS entries_today,
    CAST(CASE WHEN EXISTS (
        SELECT 1 FROM dbo.CHECKIN AS c
        WHERE c.branch_id = g.branch_id
          AND (c.entry_gate_no = g.gate_no OR c.exit_gate_no = g.gate_no)
    ) THEN 1 ELSE 0 END AS BIT) AS has_visits
FROM dbo.ACCESS_GATE AS g
JOIN dbo.BRANCH AS b ON b.branch_id = g.branch_id;
GO

CREATE OR ALTER VIEW dbo.vw_BranchOccupancy
AS
SELECT
    b.branch_id,
    b.name AS branch_name,
    b.status AS branch_status,
    CONVERT(CHAR(5), b.open_time, 108) AS open_time,
    CONVERT(CHAR(5), b.close_time, 108) AS close_time,
    b.capacity,
    (SELECT COUNT(*) FROM dbo.CHECKIN AS c
     WHERE c.branch_id = b.branch_id AND c.check_out_time IS NULL) AS inside_now,
    (SELECT COUNT(*) FROM dbo.CHECKIN AS c
     WHERE c.branch_id = b.branch_id
       AND CAST(c.check_in_time AS DATE) = CAST(GETDATE() AS DATE)) AS entries_today,
    (SELECT COUNT(*) FROM dbo.CHECKIN AS c
     WHERE c.branch_id = b.branch_id
       AND CAST(c.check_out_time AS DATE) = CAST(GETDATE() AS DATE)) AS exits_today,
    (SELECT COUNT(*) FROM dbo.ACCESS_GATE AS g
     WHERE g.branch_id = b.branch_id AND g.status = N'Hoạt động') AS active_gates
FROM dbo.BRANCH AS b;
GO

CREATE OR ALTER PROCEDURE dbo.usp_CreateAccessGate
    @branch_id INT,
    @description NVARCHAR(100) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @gate_no INT;
    SET @description = NULLIF(LTRIM(RTRIM(@description)), N'');

    IF @branch_id IS NULL
        THROW 50001, N'Vui lòng chọn chi nhánh.', 1;

    BEGIN TRY
        BEGIN TRANSACTION;

        IF NOT EXISTS (SELECT 1 FROM dbo.BRANCH WHERE branch_id = @branch_id)
            THROW 50004, N'Không tìm thấy chi nhánh.', 1;

        -- The range lock on this branch's gates stops two requests taking the same number.
        SELECT @gate_no = COALESCE(MAX(gate_no), 0) + 1
        FROM dbo.ACCESS_GATE WITH (UPDLOCK, HOLDLOCK)
        WHERE branch_id = @branch_id;

        INSERT INTO dbo.ACCESS_GATE (branch_id, gate_no, status, description)
        VALUES (@branch_id, @gate_no, N'Hoạt động', @description);

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;

    SELECT * FROM dbo.vw_AccessGateSummary WHERE branch_id = @branch_id AND gate_no = @gate_no;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_GateCheckIn
    @branch_id INT,
    @gate_no INT,
    @card_code VARCHAR(50) = NULL,
    @member_id INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @now DATETIME2(0) = CAST(SYSDATETIME() AS DATETIME2(0));
    DECLARE @today DATE = CAST(@now AS DATE);
    DECLARE @message NVARCHAR(2048), @lock_name NVARCHAR(255), @lock_result INT, @checkin_id INT;
    DECLARE @gate_status NVARCHAR(20), @branch_status NVARCHAR(20), @open_time TIME(0),
            @close_time TIME(0), @capacity INT, @inside INT;
    DECLARE @open_branch_id INT, @open_branch_name NVARCHAR(150);

    SET @card_code = NULLIF(UPPER(LTRIM(RTRIM(@card_code))), '');

    IF @branch_id IS NULL OR @gate_no IS NULL
        THROW 50001, N'Vui lòng chọn chi nhánh và cửa.', 1;
    IF (@card_code IS NULL AND @member_id IS NULL) OR (@card_code IS NOT NULL AND @member_id IS NOT NULL)
        THROW 50001, N'Cần đúng một trong hai: mã thẻ hoặc mã hội viên.', 1;

    IF @card_code IS NOT NULL
    BEGIN
        SELECT @member_id = member_id FROM dbo.MEMBER WHERE card_code = @card_code;
        IF @member_id IS NULL
            THROW 50004, N'Không tìm thấy thẻ/QR.', 1;
    END
    ELSE IF NOT EXISTS (SELECT 1 FROM dbo.MEMBER WHERE member_id = @member_id)
        THROW 50004, N'Không tìm thấy hội viên.', 1;

    BEGIN TRY
        BEGIN TRANSACTION;

        -- Entries of one branch run one at a time so the capacity count stays correct.
        SET @lock_name = CONCAT(N'fitlife-checkin-branch-', @branch_id);
        EXEC @lock_result = sys.sp_getapplock @Resource = @lock_name, @LockMode = 'Exclusive',
            @LockOwner = 'Transaction', @LockTimeout = 5000;
        IF @lock_result < 0
            THROW 50002, N'Cửa đang bận, vui lòng quét lại.', 1;

        SELECT @gate_status = g.status, @branch_status = b.status, @open_time = b.open_time,
               @close_time = b.close_time, @capacity = b.capacity
        FROM dbo.ACCESS_GATE AS g
        JOIN dbo.BRANCH AS b ON b.branch_id = g.branch_id
        WHERE g.branch_id = @branch_id AND g.gate_no = @gate_no;

        IF @gate_status IS NULL
            THROW 50004, N'Không tìm thấy cửa này ở chi nhánh đã chọn.', 1;
        IF @gate_status <> N'Hoạt động'
            THROW 50002, N'Cửa đang tạm ngưng.', 1;
        IF @branch_status <> N'Mở cửa'
            THROW 50002, N'Chi nhánh đang tạm đóng.', 1;
        IF CAST(@now AS TIME(0)) < @open_time OR CAST(@now AS TIME(0)) >= @close_time
        BEGIN
            SET @message = CONCAT(N'Ngoài giờ mở cửa của chi nhánh (',
                CONVERT(CHAR(5), @open_time, 108), N'–', CONVERT(CHAR(5), @close_time, 108), N').');
            THROW 50002, @message, 1;
        END;

        -- Any eligible plan grants gate entry, irrespective of branch services.
        IF NOT EXISTS (
            SELECT 1
            FROM dbo.vw_MemberPlanStatus AS v
            WHERE v.member_id = @member_id
              AND v.status = N'Còn hiệu lực'
              AND v.start_date <= @today
        )
            THROW 50002, N'Không có gói còn hiệu lực hoặc còn lượt sử dụng.', 1;

        SELECT @open_branch_id = c.branch_id, @open_branch_name = b.name
        FROM dbo.CHECKIN AS c WITH (UPDLOCK, HOLDLOCK)
        JOIN dbo.BRANCH AS b ON b.branch_id = c.branch_id
        WHERE c.member_id = @member_id AND c.check_out_time IS NULL;

        IF @open_branch_id IS NOT NULL
        BEGIN
            SET @message = CASE
                WHEN @open_branch_id = @branch_id THEN N'Hội viên đang có lượt vào chưa check-out.'
                ELSE CONCAT(N'Hội viên đang có lượt vào chưa check-out ở ', @open_branch_name, N'.')
            END;
            THROW 50002, @message, 1;
        END;

        SELECT @inside = COUNT(*)
        FROM dbo.CHECKIN
        WHERE branch_id = @branch_id AND check_out_time IS NULL;
        IF @inside >= @capacity
        BEGIN
            SET @message = CONCAT(N'Chi nhánh đã đủ sức chứa (', @capacity, N' người).');
            THROW 50002, @message, 1;
        END;

        -- UX_CHECKIN_open_member still rejects a second open visit if two branches race.
        SET @checkin_id = NEXT VALUE FOR dbo.CheckinIdSequence;
        INSERT INTO dbo.CHECKIN (checkin_id, member_id, branch_id, entry_gate_no, check_in_time)
        VALUES (@checkin_id, @member_id, @branch_id, @gate_no, @now);

        -- Gate entry does not consume a spa ticket; spa usage is recorded separately.

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;

    SELECT * FROM dbo.vw_CheckinHistory WHERE checkin_id = @checkin_id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_GateCheckOut
    @branch_id INT,
    @gate_no INT,
    @card_code VARCHAR(50) = NULL,
    @member_id INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @now DATETIME2(0) = CAST(SYSDATETIME() AS DATETIME2(0));
    DECLARE @message NVARCHAR(2048), @checkin_id INT, @gate_status NVARCHAR(20);
    DECLARE @open_branch_id INT, @open_branch_name NVARCHAR(150);

    SET @card_code = NULLIF(UPPER(LTRIM(RTRIM(@card_code))), '');

    IF @branch_id IS NULL OR @gate_no IS NULL
        THROW 50001, N'Vui lòng chọn chi nhánh và cửa.', 1;
    IF (@card_code IS NULL AND @member_id IS NULL) OR (@card_code IS NOT NULL AND @member_id IS NOT NULL)
        THROW 50001, N'Cần đúng một trong hai: mã thẻ hoặc mã hội viên.', 1;

    IF @card_code IS NOT NULL
    BEGIN
        SELECT @member_id = member_id FROM dbo.MEMBER WHERE card_code = @card_code;
        IF @member_id IS NULL
            THROW 50004, N'Không tìm thấy thẻ/QR.', 1;
    END
    ELSE IF NOT EXISTS (SELECT 1 FROM dbo.MEMBER WHERE member_id = @member_id)
        THROW 50004, N'Không tìm thấy hội viên.', 1;

    SELECT @gate_status = status FROM dbo.ACCESS_GATE WHERE branch_id = @branch_id AND gate_no = @gate_no;
    IF @gate_status IS NULL
        THROW 50004, N'Không tìm thấy cửa này ở chi nhánh đã chọn.', 1;
    -- Reception (member_id) can still let a member out when the gate is suspended.
    IF @card_code IS NOT NULL AND @gate_status <> N'Hoạt động'
        THROW 50002, N'Cửa đang tạm ngưng.', 1;

    BEGIN TRY
        BEGIN TRANSACTION;

        SELECT @checkin_id = c.checkin_id, @open_branch_id = c.branch_id, @open_branch_name = b.name
        FROM dbo.CHECKIN AS c WITH (UPDLOCK, HOLDLOCK)
        JOIN dbo.BRANCH AS b ON b.branch_id = c.branch_id
        WHERE c.member_id = @member_id AND c.check_out_time IS NULL;

        IF @checkin_id IS NULL
            THROW 50002, N'Hội viên chưa check-in nên không thể check-out.', 1;
        IF @open_branch_id <> @branch_id
        BEGIN
            SET @message = CONCAT(N'Lượt vào đang mở ở ', @open_branch_name, N', hãy check-out tại chi nhánh đó.');
            THROW 50002, @message, 1;
        END;

        UPDATE dbo.CHECKIN
        SET exit_gate_no = @gate_no,
            check_out_time = CASE WHEN @now < check_in_time THEN check_in_time ELSE @now END
        WHERE checkin_id = @checkin_id;

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;

    SELECT * FROM dbo.vw_CheckinHistory WHERE checkin_id = @checkin_id;
END;
GO

/* 7. Assignment overlap protection and effective-date PT commissions */
CREATE OR ALTER TRIGGER dbo.trg_WorkAssignment_NoOverlap
ON dbo.WORK_ASSIGNMENT
AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (SELECT 1 FROM inserted) RETURN;

    -- Transaction-owned locks serialize validation for each affected employee.
    -- Take them in ID order for multi-row statements.
    DECLARE @staff_id INT, @result INT, @resource NVARCHAR(255);
    DECLARE affected CURSOR LOCAL FAST_FORWARD FOR
        SELECT DISTINCT staff_id FROM inserted ORDER BY staff_id;
    OPEN affected;
    FETCH NEXT FROM affected INTO @staff_id;
    WHILE @@FETCH_STATUS = 0
    BEGIN
        SET @resource = CONCAT(N'fitlife-assignment-', @staff_id);
        EXEC @result = sys.sp_getapplock @Resource=@resource,
            @LockMode='Exclusive', @LockOwner='Transaction', @LockTimeout=5000;
        IF @result < 0
        BEGIN
            CLOSE affected;
            DEALLOCATE affected;
            THROW 50002, N'Không thể kiểm tra lịch sử phân công; vui lòng thử lại.', 1;
        END;
        FETCH NEXT FROM affected INTO @staff_id;
    END;
    CLOSE affected;
    DEALLOCATE affected;

    IF EXISTS (
        SELECT 1
        FROM (SELECT DISTINCT staff_id FROM inserted) i
        JOIN dbo.WORK_ASSIGNMENT a WITH (UPDLOCK, HOLDLOCK) ON a.staff_id=i.staff_id
        JOIN dbo.WORK_ASSIGNMENT b WITH (UPDLOCK, HOLDLOCK)
          ON b.staff_id=a.staff_id AND b.start_date>a.start_date
         AND (a.end_date IS NULL OR b.start_date<=a.end_date)
    )
        THROW 50002, N'Các giai đoạn phân công của nhân viên không được chồng lấn.', 1;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_GetPtCommissions
    @from_date date,
    @to_date date,
    @branch_id int = NULL
AS
BEGIN
    SET NOCOUNT ON;
    IF @from_date IS NULL OR @to_date IS NULL OR @from_date>@to_date
        THROW 50001, N'Khoảng ngày tính hoa hồng không hợp lệ.', 1;
    IF @branch_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.BRANCH WHERE branch_id=@branch_id)
        THROW 50004, N'Không tìm thấy chi nhánh.', 1;

    -- Materialize once so validation and aggregation use the same captured rows.
    -- Validate the whole period before branch filtering: an unassigned session
    -- cannot safely be classified as belonging to some other branch.
    SELECT a.appointment_id, a.trainer_id, a.appt_date,
           x.assignment_count, x.branch_id, cr.rate
    INTO #commission_sessions
    FROM dbo.PT_APPOINTMENT a
    OUTER APPLY (
        SELECT COUNT(*) AS assignment_count, MIN(w.branch_id) AS branch_id
        FROM dbo.WORK_ASSIGNMENT w
        WHERE w.staff_id=a.trainer_id AND w.position=N'HLV'
          AND w.start_date<=a.appt_date
          AND (w.end_date IS NULL OR w.end_date>=a.appt_date)
    ) x
    LEFT JOIN dbo.COMMISSION_RATE cr
      ON cr.[year]=YEAR(a.appt_date) AND cr.[month]=MONTH(a.appt_date)
    WHERE a.status=N'Đã hoàn thành' AND a.appt_date>=@from_date AND a.appt_date<=@to_date;

    IF EXISTS (SELECT 1 FROM #commission_sessions WHERE assignment_count<>1)
        THROW 50002, N'Không thể tính hoa hồng: buổi PT thiếu hoặc có nhiều phân công HLV có hiệu lực.', 1;
    IF EXISTS (SELECT 1 FROM #commission_sessions WHERE rate IS NULL)
        THROW 50002, N'Không thể tính hoa hồng: chưa đặt mức hoa hồng cho tháng có buổi PT hoàn thành.', 1;

    SELECT c.trainer_id, s.full_name AS trainer_name, c.branch_id, b.name AS branch_name,
           YEAR(c.appt_date) AS [year], MONTH(c.appt_date) AS [month],
           COUNT(*) AS completed_sessions, c.rate, SUM(c.rate) AS commission
    FROM #commission_sessions c
    JOIN dbo.STAFF s ON s.staff_id=c.trainer_id
    JOIN dbo.BRANCH b ON b.branch_id=c.branch_id
    WHERE @branch_id IS NULL OR c.branch_id=@branch_id
    GROUP BY c.trainer_id, s.full_name, c.branch_id, b.name,
             YEAR(c.appt_date), MONTH(c.appt_date), c.rate
    ORDER BY [year], [month], s.full_name, b.name, c.trainer_id, c.branch_id;
END;
GO

