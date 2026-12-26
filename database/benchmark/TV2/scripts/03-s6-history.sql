/* S6 ONLY, unchanged query for before/after; read-only.
   Set parameters, enable actual plan (Ctrl+M), warm up once, then capture
   three individual runs with identical member/data/settings. */
SET NOCOUNT ON;
SET STATISTICS IO OFF;
SET STATISTICS TIME OFF;
DECLARE @ExpectedDatabase sysname=N'REPLACE_WITH_TEST_DATABASE';
DECLARE @MemberId int=0;
IF @ExpectedDatabase=N'REPLACE_WITH_TEST_DATABASE' OR DB_NAME()<>@ExpectedDatabase
    THROW 51000, 'Set the exact benchmark database name.', 1;
IF NOT EXISTS (SELECT 1 FROM dbo.MEMBER_PLAN mp
    JOIN dbo.PT_APPOINTMENT a ON a.member_plan_id=mp.member_plan_id WHERE mp.member_id=@MemberId)
    THROW 51000, 'Choose a member with PT history from preflight.', 1;
SELECT DB_NAME() AS database_name, SYSDATETIME() AS captured_at, @MemberId AS member_id;

SET STATISTICS IO ON;
SET STATISTICS TIME ON;
PRINT 'TV2-S6: capture this appointment-detail SELECT only';
SELECT a.appointment_id, a.member_plan_id, a.trainer_id, s.full_name AS trainer_name,
       a.branch_id, b.name AS branch_name, a.appt_date, a.start_time, a.status, a.completed_at
FROM dbo.MEMBER_PLAN mp JOIN dbo.PT_APPOINTMENT a ON a.member_plan_id=mp.member_plan_id
JOIN dbo.STAFF s ON s.staff_id=a.trainer_id
JOIN dbo.BRANCH b ON b.branch_id=a.branch_id
WHERE mp.member_id=@MemberId
ORDER BY a.appt_date DESC, a.start_time DESC, a.appointment_id DESC;
SET STATISTICS IO OFF;
SET STATISTICS TIME OFF;
