/*
  Depends on 001_create_schema.sql. Apply once to the selected database.
  For the existing fixed-ID demo fixtures, run seed 001 BEFORE this migration.
  Sequences/defaults preserve existing keys, rows and foreign-key relationships.
  Scope: catalog images and generated catalog/stock-receipt IDs. No new inventory tables.
*/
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
-- BEGIN payment setup: can be selected and run separately on an existing 002 database.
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
-- END payment setup
