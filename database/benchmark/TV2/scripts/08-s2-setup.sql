/* Run first in an SSMS window and KEEP THAT CONNECTION OPEN until verification.
   Disposable benchmark only. Requires 001 and 002_finalize_schema.sql.
   Global temporary tables share parameters/results across the two test sessions.
   This setup does not create appointments or change application data. */
SET NOCOUNT ON;
DECLARE @ExpectedDatabase sysname=N'REPLACE_WITH_TEST_DATABASE';
IF @ExpectedDatabase=N'REPLACE_WITH_TEST_DATABASE' OR DB_NAME()<>@ExpectedDatabase
    THROW 51000, 'Set the exact disposable benchmark database name.', 1;
IF @@TRANCOUNT<>0 THROW 51000, 'Run without an existing transaction.', 1;
IF OBJECT_ID(N'dbo.usp_CreatePtAppointment',N'P') IS NULL
    THROW 51000, 'Apply the PT booking migrations first.', 1;
IF OBJECT_ID(N'tempdb..##TV2_S2_Run') IS NOT NULL
 OR OBJECT_ID(N'tempdb..##TV2_S2_Outcomes') IS NOT NULL
    THROW 51000, 'An S2 test already exists. Finish it and close its connections before rerunning.', 1;

DECLARE @day date=DATEADD(day,1,CONVERT(date,SYSDATETIME()));
DECLARE @plans TABLE (member_plan_id int,member_id int);
INSERT @plans
SELECT TOP (2) mp.member_plan_id,mp.member_id
FROM dbo.MEMBER_PLAN mp JOIN dbo.PT_PLAN p ON p.plan_code=mp.plan_code
WHERE mp.start_date<=@day AND @day<DATEADD(month,p.duration_months,mp.start_date)
 AND mp.remaining_sessions>(SELECT COUNT(*) FROM dbo.PT_APPOINTMENT a
     WHERE a.member_plan_id=mp.member_plan_id AND a.status=N'Đã đặt')
 -- One plan per member, so the trainer conflict is the only intended conflict.
 AND mp.member_plan_id=(SELECT MIN(mp2.member_plan_id)
     FROM dbo.MEMBER_PLAN mp2 JOIN dbo.PT_PLAN p2 ON p2.plan_code=mp2.plan_code
     WHERE mp2.member_id=mp.member_id AND mp2.start_date<=@day
       AND @day<DATEADD(month,p2.duration_months,mp2.start_date)
       AND mp2.remaining_sessions>(SELECT COUNT(*) FROM dbo.PT_APPOINTMENT a2
           WHERE a2.member_plan_id=mp2.member_plan_id AND a2.status=N'Đã đặt'))
ORDER BY mp.member_plan_id;
IF (SELECT COUNT(*) FROM @plans)<>2
    THROW 51000, 'Need two distinct members with usable PT plans for tomorrow. No fixtures were changed.', 1;

DECLARE @trainer int,@branch int,@time time(0);
SELECT TOP (1) @trainer=t.staff_id,@branch=b.branch_id,@time=slot.start_time
FROM dbo.TRAINER t CROSS JOIN dbo.BRANCH b
CROSS APPLY (SELECT CONVERT(time(0),DATEADD(hour,n.n,CONVERT(datetime,'19000101'))) AS start_time
    FROM (VALUES(0),(1),(2),(3),(4),(5),(6),(7),(8),(9),(10),(11),
                (12),(13),(14),(15),(16),(17),(18),(19),(20),(21),(22)) n(n)) slot
WHERE b.status=N'Mở cửa' AND slot.start_time>=b.open_time
 AND slot.start_time<b.close_time AND DATEADD(hour,1,slot.start_time)<=b.close_time
 AND EXISTS (SELECT 1 FROM dbo.WORK_ASSIGNMENT w WHERE w.staff_id=t.staff_id
     AND w.position=N'HLV' AND w.start_date<=@day AND (w.end_date IS NULL OR w.end_date>=@day))
 AND EXISTS (SELECT 1 FROM dbo.BRANCH_SERVICE bs JOIN dbo.SERVICE s ON s.service_id=bs.service_id
     WHERE bs.branch_id=b.branch_id AND s.name=N'PT')
 AND NOT EXISTS (SELECT 1 FROM dbo.PT_APPOINTMENT a WHERE a.trainer_id=t.staff_id
     AND a.appt_date=@day AND a.start_time=slot.start_time AND a.status<>N'Hủy')
 AND NOT EXISTS (SELECT 1 FROM dbo.PT_APPOINTMENT a JOIN dbo.MEMBER_PLAN mp ON mp.member_plan_id=a.member_plan_id
     JOIN @plans p ON p.member_id=mp.member_id WHERE a.appt_date=@day
       AND a.start_time=slot.start_time AND a.status<>N'Hủy')
ORDER BY b.branch_id,t.staff_id,slot.start_time;
IF @trainer IS NULL THROW 51000, 'No free valid slot tomorrow for the selected members.', 1;

CREATE TABLE ##TV2_S2_Run (
 database_name sysname NOT NULL,trainer_id int NOT NULL,branch_id int NOT NULL,
 appt_date date NOT NULL,start_time time(0) NOT NULL,plan_a int NOT NULL,plan_b int NOT NULL);
CREATE TABLE ##TV2_S2_Outcomes (
 session_label char(1) NOT NULL PRIMARY KEY,spid int NOT NULL,
 attempted_at datetime2(3) NOT NULL,finished_at datetime2(3) NOT NULL,
 outcome varchar(20) NOT NULL,error_number int NULL,error_message nvarchar(4000) NULL,
 transaction_count_after_cleanup int NOT NULL);
INSERT ##TV2_S2_Run
SELECT DB_NAME(),@trainer,@branch,@day,@time,MIN(member_plan_id),MAX(member_plan_id) FROM @plans;
SELECT 'SETUP: keep this connection open; use this database in sessions A and B' AS instruction,@@SPID AS setup_spid,*
FROM ##TV2_S2_Run;
SELECT 'BEFORE: expected zero active bookings' AS evidence,COUNT(*) AS active_bookings
FROM dbo.PT_APPOINTMENT WHERE trainer_id=@trainer AND appt_date=@day
 AND start_time=@time AND status<>N'Hủy';
