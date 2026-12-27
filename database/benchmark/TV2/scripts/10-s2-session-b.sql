/* Separate SSMS connection, same database. Run during A's HOLDING message.
   B should wait for A to commit, then reject the identical trainer/date/time.
   Uses a DIFFERENT member, avoiding a same-member/plan conflict instead. */
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET LOCK_TIMEOUT 60000;
IF @@TRANCOUNT<>0 THROW 51000, 'Run without an existing transaction.', 1;
IF OBJECT_ID(N'tempdb..##TV2_S2_Run') IS NULL THROW 51000, 'Run setup and keep its connection open.', 1;
IF NOT EXISTS (SELECT 1 FROM ##TV2_S2_Run WHERE database_name=DB_NAME())
    THROW 51000, 'Select the same database as setup.', 1;
IF EXISTS (SELECT 1 FROM ##TV2_S2_Outcomes WHERE session_label='B')
    THROW 51000, 'Session B already ran; do not reuse this test.', 1;
DECLARE @plan int,@trainer int,@branch int,@day date,@time time(0),@started datetime2(3)=SYSDATETIME();
SELECT @plan=plan_b,@trainer=trainer_id,@branch=branch_id,@day=appt_date,@time=start_time FROM ##TV2_S2_Run;
SELECT 'B: attempting SAME trainer/date/time with a different member' AS evidence,@@SPID AS spid,@started AS attempted_at,* FROM ##TV2_S2_Run;
BEGIN TRY
    EXEC dbo.usp_CreatePtAppointment @member_plan_id=@plan,@trainer_id=@trainer,
        @branch_id=@branch,@appt_date=@day,@start_time=@time;
    INSERT ##TV2_S2_Outcomes VALUES ('B',@@SPID,@started,SYSDATETIME(),'COMMITTED',NULL,NULL,@@TRANCOUNT);
END TRY
BEGIN CATCH
    DECLARE @err int=ERROR_NUMBER(),@message nvarchar(4000)=ERROR_MESSAGE();
    IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
    INSERT ##TV2_S2_Outcomes VALUES ('B',@@SPID,@started,SYSDATETIME(),
        CASE WHEN @err IN (50002,2601,2627) THEN 'REJECTED' ELSE 'UNEXPECTED ERROR' END,@err,@message,@@TRANCOUNT);
END CATCH;
SET LOCK_TIMEOUT -1;
SELECT * FROM ##TV2_S2_Outcomes WHERE session_label='B';
