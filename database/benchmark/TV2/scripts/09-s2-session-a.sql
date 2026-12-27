/* New SSMS connection, same database as setup. Execute this whole file.
   When Messages says HOLDING, immediately execute 10-s2-session-b.sql in
   ANOTHER connection. Do not run these sequentially in one connection.
   The outer transaction keeps the successful procedure's locks until COMMIT. */
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET LOCK_TIMEOUT 60000;
IF @@TRANCOUNT<>0 THROW 51000, 'Run without an existing transaction.', 1;
IF OBJECT_ID(N'tempdb..##TV2_S2_Run') IS NULL THROW 51000, 'Run setup and keep its connection open.', 1;
IF NOT EXISTS (SELECT 1 FROM ##TV2_S2_Run WHERE database_name=DB_NAME())
    THROW 51000, 'Select the same database as setup.', 1;
IF EXISTS (SELECT 1 FROM ##TV2_S2_Outcomes WHERE session_label='A')
    THROW 51000, 'Session A already ran; do not reuse this test.', 1;
DECLARE @plan int,@trainer int,@branch int,@day date,@time time(0),@started datetime2(3)=SYSDATETIME();
SELECT @plan=plan_a,@trainer=trainer_id,@branch=branch_id,@day=appt_date,@time=start_time FROM ##TV2_S2_Run;
SELECT 'A: attempting booking' AS evidence,@@SPID AS spid,@started AS attempted_at,* FROM ##TV2_S2_Run;
BEGIN TRY
    BEGIN TRANSACTION;
    EXEC dbo.usp_CreatePtAppointment @member_plan_id=@plan,@trainer_id=@trainer,
        @branch_id=@branch,@appt_date=@day,@start_time=@time;
    RAISERROR('A HOLDING booking uncommitted for 20 seconds. RUN SESSION B NOW.',10,1) WITH NOWAIT;
    WAITFOR DELAY '00:00:20';
    COMMIT TRANSACTION;
    INSERT ##TV2_S2_Outcomes VALUES ('A',@@SPID,@started,SYSDATETIME(),'COMMITTED',NULL,NULL,@@TRANCOUNT);
END TRY
BEGIN CATCH
    DECLARE @err int=ERROR_NUMBER(),@message nvarchar(4000)=ERROR_MESSAGE();
    IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
    INSERT ##TV2_S2_Outcomes VALUES ('A',@@SPID,@started,SYSDATETIME(),'UNEXPECTED ERROR',@err,@message,@@TRANCOUNT);
END CATCH;
SET LOCK_TIMEOUT -1;
SELECT * FROM ##TV2_S2_Outcomes WHERE session_label='A';
