/* S5 correctness; requires migration 002_finalize_schema.sql. Capture Results, not timings/plans.
   Same calculation used by GET /api/pt/commissions. */
SET NOCOUNT ON;
SET STATISTICS IO OFF;
SET STATISTICS TIME OFF;
DECLARE @ExpectedDatabase sysname=N'REPLACE_WITH_TEST_DATABASE';
DECLARE @BranchId int=0;
DECLARE @From date=NULL, @ToExclusive date=NULL;
IF @ExpectedDatabase=N'REPLACE_WITH_TEST_DATABASE' OR DB_NAME()<>@ExpectedDatabase
    THROW 51000, 'Set the exact benchmark database name.', 1;
IF @BranchId IS NULL OR @BranchId=0 OR @From IS NULL OR @ToExclusive IS NULL OR @From>=@ToExclusive
    THROW 51000, 'Set branch and date range using preflight results.', 1;
IF OBJECT_ID(N'dbo.usp_GetPtCommissions',N'P') IS NULL
    THROW 51000, 'Apply migration 002_finalize_schema.sql first.', 1;
DECLARE @ToInclusive date=DATEADD(day,-1,@ToExclusive);
SELECT DB_NAME() AS database_name, SYSDATETIME() AS captured_at,
       @BranchId AS assignment_branch_id, @From AS date_from, @ToExclusive AS date_to_exclusive;
EXEC dbo.usp_GetPtCommissions @from_date=@From, @to_date=@ToInclusive, @branch_id=@BranchId;
