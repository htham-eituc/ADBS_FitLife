/* TV2: read-only discovery. Run in the populated benchmark database. */
SET NOCOUNT ON;
DECLARE @ExpectedDatabase sysname=N'REPLACE_WITH_TEST_DATABASE';
IF @ExpectedDatabase=N'REPLACE_WITH_TEST_DATABASE' OR DB_NAME()<>@ExpectedDatabase
    THROW 51000, 'Set the exact benchmark database name.', 1;

SELECT DB_NAME() AS database_name, @@VERSION AS sql_server_version,
       SYSDATETIME() AS captured_at, compatibility_level
FROM sys.databases WHERE database_id=DB_ID();
SELECT 'PT_APPOINTMENT' AS table_name, COUNT_BIG(*) AS exact_rows FROM dbo.PT_APPOINTMENT
UNION ALL SELECT 'TRAINER_REVIEW', COUNT_BIG(*) FROM dbo.TRAINER_REVIEW
UNION ALL SELECT 'WORK_ASSIGNMENT', COUNT_BIG(*) FROM dbo.WORK_ASSIGNMENT
UNION ALL SELECT 'MEMBER_PLAN', COUNT_BIG(*) FROM dbo.MEMBER_PLAN;

SELECT OBJECT_NAME(i.object_id) AS table_name, i.name, i.is_unique,
       i.is_disabled, i.filter_definition, c.name AS column_name,
       ic.key_ordinal, ic.is_descending_key, ic.is_included_column
FROM sys.indexes i
JOIN sys.index_columns ic ON ic.object_id=i.object_id AND ic.index_id=i.index_id
JOIN sys.columns c ON c.object_id=ic.object_id AND c.column_id=ic.column_id
WHERE i.object_id IN (OBJECT_ID(N'dbo.PT_APPOINTMENT'),
    OBJECT_ID(N'dbo.TRAINER_REVIEW'), OBJECT_ID(N'dbo.WORK_ASSIGNMENT'),
    OBJECT_ID(N'dbo.MEMBER_PLAN'))
ORDER BY table_name, i.name, ic.index_column_id;

-- Pick a month/branch with completed sessions for S5 and S9.
SELECT a.branch_id, DATEFROMPARTS(YEAR(a.appt_date),MONTH(a.appt_date),1) AS month_start,
       COUNT(*) AS completed_sessions
FROM dbo.PT_APPOINTMENT a WHERE a.status=N'Đã hoàn thành'
GROUP BY a.branch_id, DATEFROMPARTS(YEAR(a.appt_date),MONTH(a.appt_date),1)
ORDER BY month_start DESC, a.branch_id;

-- Pick a member with history for S6; these are NOT future booking fixtures.
SELECT TOP (12) mp.member_id, COUNT(*) AS appointments
FROM dbo.PT_APPOINTMENT a JOIN dbo.MEMBER_PLAN mp ON mp.member_plan_id=a.member_plan_id
GROUP BY mp.member_id ORDER BY appointments DESC, mp.member_id;

-- Pick one existing slot to measure the S2 conflict-check read paths.
SELECT TOP (12) appointment_id, trainer_id, member_plan_id, branch_id, appt_date, start_time
FROM dbo.PT_APPOINTMENT WHERE status<>N'Hủy'
ORDER BY appt_date DESC, appointment_id;

-- Effective assignments for trainers who have moved between branches.
SELECT w.staff_id, w.start_date, w.end_date, w.branch_id, w.position
FROM dbo.WORK_ASSIGNMENT w
WHERE EXISTS (SELECT 1 FROM dbo.TRAINER t WHERE t.staff_id=w.staff_id)
ORDER BY w.staff_id, w.start_date;
SELECT [year], [month], rate FROM dbo.COMMISSION_RATE ORDER BY [year], [month];

-- Expected: no rows. Includes trainer-slot and member-plan-slot violations.
SELECT trainer_id, appt_date, start_time, COUNT(*) AS duplicates
FROM dbo.PT_APPOINTMENT WHERE status<>N'Hủy'
GROUP BY trainer_id, appt_date, start_time HAVING COUNT(*)>1;
SELECT member_plan_id, appt_date, start_time, COUNT(*) AS duplicates
FROM dbo.PT_APPOINTMENT WHERE status<>N'Hủy'
GROUP BY member_plan_id, appt_date, start_time HAVING COUNT(*)>1;

-- Preserve the actual installed procedure, which may differ from old migration 004.
SELECT OBJECT_DEFINITION(OBJECT_ID(N'dbo.usp_CreatePtAppointment')) AS booking_procedure;
