/*
  DESTRUCTIVE: permanently deletes ALL FitLife application and benchmark rows
  from the selected database. Schema, constraints, indexes, procedures, views
  and sequences are preserved. Run ONLY on a dedicated benchmark database.

  Before executing, replace the empty values below with the exact selected
  database name and the literal DELETE ALL FITLIFE DATA. Run 01, 02, 03 next.
  Database backups, unrelated/custom tables, and external resources are not
  modified. Unexpected foreign-key dependencies cause a rollback.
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

-- enter in your database name
DECLARE @ExpectedDatabase SYSNAME = N''; 
DECLARE @ConfirmDelete NVARCHAR(30) = N'DELETE ALL FITLIFE DATA';

IF @ExpectedDatabase=N'' OR @ExpectedDatabase<>DB_NAME()
    THROW 51300,'Set @ExpectedDatabase to the exact selected benchmark database name.',1;
IF DB_NAME() IN (N'master',N'model',N'msdb',N'tempdb')
    THROW 51301,'System databases cannot be cleared.',1;
IF @ConfirmDelete<>N'DELETE ALL FITLIFE DATA'
    THROW 51302,'Set @ConfirmDelete to DELETE ALL FITLIFE DATA before executing.',1;
IF OBJECT_ID(N'dbo.usp_GateCheckIn',N'P') IS NULL OR OBJECT_ID(N'dbo.TRAINER_REVIEW',N'U') IS NULL
    THROW 51303,'Expected FitLife migrations are missing.',1;

DECLARE @deleted TABLE (table_name SYSNAME NOT NULL, rows_deleted BIGINT NOT NULL);
BEGIN TRY
    BEGIN TRANSACTION;
    -- Children first, leaving every FK enabled and trusted throughout.
    DELETE FROM dbo.TRAINER_REVIEW; INSERT @deleted VALUES(N'TRAINER_REVIEW',@@ROWCOUNT);
    DELETE FROM dbo.PT_APPOINTMENT; INSERT @deleted VALUES(N'PT_APPOINTMENT',@@ROWCOUNT);
    DELETE FROM dbo.SPA_USAGE; INSERT @deleted VALUES(N'SPA_USAGE',@@ROWCOUNT);
    DELETE FROM dbo.CHECKIN; INSERT @deleted VALUES(N'CHECKIN',@@ROWCOUNT);
    DELETE FROM dbo.POINT_TRANSACTION; INSERT @deleted VALUES(N'POINT_TRANSACTION',@@ROWCOUNT);
    DELETE FROM dbo.PAYMENT_TXN; INSERT @deleted VALUES(N'PAYMENT_TXN',@@ROWCOUNT);
    DELETE FROM dbo.PLAN_LINE; INSERT @deleted VALUES(N'PLAN_LINE',@@ROWCOUNT);
    DELETE FROM dbo.PRODUCT_LINE; INSERT @deleted VALUES(N'PRODUCT_LINE',@@ROWCOUNT);
    DELETE FROM dbo.INVOICE_LINE; INSERT @deleted VALUES(N'INVOICE_LINE',@@ROWCOUNT);
    DELETE FROM dbo.INVOICE; INSERT @deleted VALUES(N'INVOICE',@@ROWCOUNT);
    DELETE FROM dbo.STOCK_RECEIPT_LINE; INSERT @deleted VALUES(N'STOCK_RECEIPT_LINE',@@ROWCOUNT);
    DELETE FROM dbo.STOCK_RECEIPT; INSERT @deleted VALUES(N'STOCK_RECEIPT',@@ROWCOUNT);
    DELETE FROM dbo.STOCK; INSERT @deleted VALUES(N'STOCK',@@ROWCOUNT);
    DELETE FROM dbo.MEMBER_YEAR_STAT; INSERT @deleted VALUES(N'MEMBER_YEAR_STAT',@@ROWCOUNT);
    DELETE FROM dbo.MEMBER_PLAN; INSERT @deleted VALUES(N'MEMBER_PLAN',@@ROWCOUNT);
    DELETE FROM dbo.WORK_ASSIGNMENT; INSERT @deleted VALUES(N'WORK_ASSIGNMENT',@@ROWCOUNT);
    DELETE FROM dbo.SALARY_HISTORY; INSERT @deleted VALUES(N'SALARY_HISTORY',@@ROWCOUNT);
    DELETE FROM dbo.TRAINER; INSERT @deleted VALUES(N'TRAINER',@@ROWCOUNT);
    DELETE FROM dbo.ACCESS_GATE; INSERT @deleted VALUES(N'ACCESS_GATE',@@ROWCOUNT);
    DELETE FROM dbo.BRANCH_AMENITY; INSERT @deleted VALUES(N'BRANCH_AMENITY',@@ROWCOUNT);
    DELETE FROM dbo.BRANCH_SERVICE; INSERT @deleted VALUES(N'BRANCH_SERVICE',@@ROWCOUNT);
    DELETE FROM dbo.BRANCH_PHONE; INSERT @deleted VALUES(N'BRANCH_PHONE',@@ROWCOUNT);
    DELETE FROM dbo.TERM_PLAN; INSERT @deleted VALUES(N'TERM_PLAN',@@ROWCOUNT);
    DELETE FROM dbo.PT_PLAN; INSERT @deleted VALUES(N'PT_PLAN',@@ROWCOUNT);
    DELETE FROM dbo.SPA_TICKET; INSERT @deleted VALUES(N'SPA_TICKET',@@ROWCOUNT);
    DELETE FROM dbo.SERVICE_PLAN; INSERT @deleted VALUES(N'SERVICE_PLAN',@@ROWCOUNT);
    DELETE FROM dbo.MEMBER; INSERT @deleted VALUES(N'MEMBER',@@ROWCOUNT);
    DELETE FROM dbo.STAFF; INSERT @deleted VALUES(N'STAFF',@@ROWCOUNT);
    DELETE FROM dbo.PRODUCT; INSERT @deleted VALUES(N'PRODUCT',@@ROWCOUNT);
    DELETE FROM dbo.SERVICE; INSERT @deleted VALUES(N'SERVICE',@@ROWCOUNT);
    DELETE FROM dbo.AMENITY; INSERT @deleted VALUES(N'AMENITY',@@ROWCOUNT);
    DELETE FROM dbo.BRANCH; INSERT @deleted VALUES(N'BRANCH',@@ROWCOUNT);
    DELETE FROM dbo.TIER; INSERT @deleted VALUES(N'TIER',@@ROWCOUNT);
    DELETE FROM dbo.COMMISSION_RATE; INSERT @deleted VALUES(N'COMMISSION_RATE',@@ROWCOUNT);
    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;

SELECT table_name,rows_deleted FROM @deleted ORDER BY table_name;
PRINT 'FitLife rows deleted. Existing sequences were not restarted.';
