/* Read-only. Fill in BOTH values; use the same file for before and after. */
SET NOCOUNT ON;
DECLARE @expected_database SYSNAME = N'REPLACE_WITH_TEST_DATABASE';
DECLARE @member_id INT = 0; -- Replace with an active member from 01-check.sql.
IF DB_NAME() <> @expected_database OR @expected_database = N'REPLACE_WITH_TEST_DATABASE'
    THROW 51000, 'Select the expected disposable test database and set its name.', 1;
IF @member_id = 0 OR NOT EXISTS (SELECT 1 FROM dbo.MEMBER WHERE member_id=@member_id)
    THROW 51000, 'Set @member_id to an existing benchmark member.', 1;

DECLARE @today DATE=CONVERT(DATE,GETDATE());
SELECT DB_NAME() AS database_name, @today AS server_date, @member_id AS member_id,
       (SELECT COUNT_BIG(*) FROM dbo.MEMBER_PLAN) AS member_plan_rows;
SET STATISTICS IO ON;
SET STATISTICS TIME ON;

/* S1: the eligible-package predicate used by usp_GateCheckIn in 002_finalize_schema.sql.
   This does not measure the full check-in transaction or its <50 ms target. */
SELECT @member_id AS member_id,
       CASE WHEN EXISTS (
           SELECT 1 FROM dbo.vw_MemberPlanStatus v
           WHERE v.member_id=@member_id AND v.status=N'Còn hiệu lực'
             AND v.start_date<=@today
       ) THEN 1 ELSE 0 END AS has_eligible_plan;

/* S10: filtered member-summary view, system-wide; the member-list API fetches
   the full view rather than using this SQL filter. */
SELECT member_id, full_name, next_end_date
FROM dbo.vw_MemberSummary
WHERE status=N'Sắp hết hạn'
ORDER BY member_id;
DECLARE @s10_rows INT=@@ROWCOUNT;
SELECT @s10_rows AS s10_matching_members;

SET STATISTICS IO OFF;
SET STATISTICS TIME OFF;
