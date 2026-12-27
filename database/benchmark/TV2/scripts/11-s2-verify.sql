/* Run in the setup window AFTER both sessions finish. Save all result grids.
   Uses committed reads; never use NOLOCK for this evidence.
   Does not cancel/delete the successful booking. */
SET NOCOUNT ON;
SET TRANSACTION ISOLATION LEVEL READ COMMITTED;
IF @@TRANCOUNT<>0 THROW 51000, 'Run without an existing transaction.', 1;
IF OBJECT_ID(N'tempdb..##TV2_S2_Run') IS NULL THROW 51000, 'Setup connection must remain open.', 1;
IF NOT EXISTS (SELECT 1 FROM ##TV2_S2_Run WHERE database_name=DB_NAME())
    THROW 51000, 'Select the same database as setup.', 1;
SELECT DB_NAME() AS database_name,@@SPID AS verification_spid,SYSDATETIME() AS verified_at,* FROM ##TV2_S2_Run;
SELECT * FROM ##TV2_S2_Outcomes ORDER BY session_label;
SELECT a.appointment_id,a.member_plan_id,mp.member_id,a.trainer_id,a.branch_id,
       a.appt_date,a.start_time,a.status
FROM dbo.PT_APPOINTMENT a JOIN dbo.MEMBER_PLAN mp ON mp.member_plan_id=a.member_plan_id
JOIN ##TV2_S2_Run r ON r.trainer_id=a.trainer_id AND r.appt_date=a.appt_date AND r.start_time=a.start_time
WHERE a.status<>N'Hủy';
DECLARE @count int=(SELECT COUNT(*) FROM dbo.PT_APPOINTMENT a JOIN ##TV2_S2_Run r
    ON r.trainer_id=a.trainer_id AND r.appt_date=a.appt_date AND r.start_time=a.start_time
    WHERE a.status<>N'Hủy');
DECLARE @pass bit=0;
IF @count=1 AND (SELECT COUNT(*) FROM ##TV2_S2_Outcomes)=2
 AND EXISTS (SELECT 1 FROM ##TV2_S2_Outcomes a CROSS JOIN ##TV2_S2_Outcomes b
     WHERE a.session_label='A' AND b.session_label='B' AND a.spid<>b.spid
       AND a.outcome='COMMITTED' AND b.outcome='REJECTED'
       AND b.attempted_at>=a.attempted_at AND b.attempted_at<a.finished_at
       AND a.transaction_count_after_cleanup=0 AND b.transaction_count_after_cleanup=0)
 AND EXISTS (SELECT 1 FROM dbo.PT_APPOINTMENT a JOIN ##TV2_S2_Run r
     ON r.trainer_id=a.trainer_id AND r.appt_date=a.appt_date AND r.start_time=a.start_time
     WHERE a.status<>N'Hủy' AND a.member_plan_id=r.plan_a)
    SET @pass=1;
SELECT CASE WHEN @pass=1 THEN 'PASS' ELSE 'FAIL' END AS result,@count AS final_active_bookings,
    'Expected: overlapping sessions; A committed; B rejected; one active booking; no open transactions' AS expected;
IF @pass=0 THROW 51001, 'S2 evidence failed. Inspect outcomes; a late session B is not concurrency evidence.', 1;
