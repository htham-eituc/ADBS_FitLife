/* S9 ONLY; read-only, same report query for before/after.
   Set database/branch/date range from preflight. Enable actual plan (Ctrl+M).
   Warm up once, then capture three runs with unchanged data/settings. */
SET NOCOUNT ON;
SET STATISTICS IO OFF;
SET STATISTICS TIME OFF;
DECLARE @ExpectedDatabase sysname=N'REPLACE_WITH_TEST_DATABASE';
DECLARE @BranchId int=0;
DECLARE @From date=NULL, @ToExclusive date=NULL;
IF @ExpectedDatabase=N'REPLACE_WITH_TEST_DATABASE' OR DB_NAME()<>@ExpectedDatabase
    THROW 51000, 'Set the exact benchmark database name.', 1;
IF @BranchId IS NULL OR @BranchId=0 OR @From IS NULL OR @ToExclusive IS NULL OR @From>=@ToExclusive
    THROW 51000, 'Set branch and a valid populated date range.', 1;
IF NOT EXISTS (SELECT 1 FROM dbo.PT_APPOINTMENT
    WHERE branch_id=@BranchId AND status=N'Đã hoàn thành'
      AND appt_date>=@From AND appt_date<@ToExclusive)
    THROW 51000, 'Choose a branch/period containing completed PT sessions.', 1;
SELECT DB_NAME() AS database_name, SYSDATETIME() AS captured_at,
       @BranchId AS branch_id, @From AS date_from, @ToExclusive AS date_to_exclusive;

SET STATISTICS IO ON;
SET STATISTICS TIME ON;
PRINT 'TV2-S9: capture this trainer report SELECT only';
-- Same report joins and optional filter shape as the original TV2 baseline.
SELECT a.branch_id,b.name AS branch_name,a.trainer_id,s.full_name AS trainer_name,
       COUNT(*) AS completed_sessions,AVG(CONVERT(decimal(10,2),r.rating)) AS average_rating
FROM dbo.PT_APPOINTMENT a JOIN dbo.BRANCH b ON b.branch_id=a.branch_id
JOIN dbo.STAFF s ON s.staff_id=a.trainer_id
LEFT JOIN dbo.TRAINER_REVIEW r ON r.appointment_id=a.appointment_id
WHERE a.status=N'Đã hoàn thành' AND (@BranchId IS NULL OR a.branch_id=@BranchId)
  AND (@From IS NULL OR a.appt_date>=@From)
  AND (@ToExclusive IS NULL OR a.appt_date<@ToExclusive)
GROUP BY a.branch_id,b.name,a.trainer_id,s.full_name ORDER BY b.name,s.full_name;
SET STATISTICS IO OFF;
SET STATISTICS TIME OFF;
