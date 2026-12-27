/* Small COMMITTED S5 demo, dedicated benchmark DB only; migrations 001 and 002_finalize_schema.sql.
   Uses EXISTING staff_id 1 (must already be an HLV); transfers that employee.
   December 5-9: 5 completed sessions at source branch.
   December 15: transfer using usp_TransferStaff.
   December 16-18: 3 completed sessions at destination (Branch 1).
   Past completed appointments are inserted as seed fixtures, not booked via API.
   Run during December of @DemoYear, on/after Dec 18; transfer policy forbids
   retroactive transfer into a previous month. All changes commit together.
   Reruns stop without modifying the existing demo. Sequences can advance on rollback. */
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET ANSI_NULLS ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET ARITHABORT ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET QUOTED_IDENTIFIER ON;
SET NUMERIC_ROUNDABORT OFF;
DECLARE @ExpectedDatabase sysname=N'REPLACE_WITH_TEST_DATABASE';
DECLARE @DemoYear int=2026;
DECLARE @TrainerId int=1001; -- Existing STAFF.staff_id, not the row number in SSMS.
DECLARE @TargetBranchId int=NULL; -- Set an actual ID, OR resolve the name below.
DECLARE @TargetBranchName nvarchar(150)=N'Benchmark branch 1';
DECLARE @SourceBranchId int, @AssignmentStart date;
DECLARE @DefaultRate decimal(19,2)=100000; -- Used ONLY if no December rate exists.
DECLARE @today date=CONVERT(date,SYSDATETIME());
IF @ExpectedDatabase=N'REPLACE_WITH_TEST_DATABASE' OR DB_NAME()<>@ExpectedDatabase
    THROW 51000, 'Set the exact disposable benchmark database name.', 1;
IF @@TRANCOUNT<>0 THROW 51000, 'Run without an existing transaction.', 1;
IF @DemoYear IS NULL OR @DemoYear<>YEAR(@today) OR MONTH(@today)<>12 OR DAY(@today)<18
    THROW 51000, 'Run during December of DemoYear, on/after Dec 18, to respect transfer/completion dates.', 1;
IF @DefaultRate IS NULL OR @DefaultRate<0 THROW 51000, 'Default rate must be nonnegative.', 1;
IF OBJECT_ID(N'dbo.usp_GetPtCommissions',N'P') IS NULL
    THROW 51000, 'Apply migration 002_finalize_schema.sql first.', 1;
DECLARE @Start date=DATEFROMPARTS(@DemoYear,12,1), @Transfer date=DATEFROMPARTS(@DemoYear,12,15);
DECLARE @End date=EOMONTH(@Start), @ServiceId int;
SELECT @ServiceId=service_id FROM dbo.SERVICE WHERE name=N'PT';
IF @TargetBranchId IS NULL
BEGIN
    IF (SELECT COUNT(*) FROM dbo.BRANCH WHERE name=@TargetBranchName)<>1
    BEGIN
        SELECT branch_id,name FROM dbo.BRANCH ORDER BY branch_id;
        THROW 51000, 'Set TargetBranchId using the branch list. Branch 1 name is not necessarily ID 1.', 1;
    END;
    SELECT @TargetBranchId=branch_id FROM dbo.BRANCH WHERE name=@TargetBranchName;
END;
IF NOT EXISTS (SELECT 1 FROM dbo.TRAINER WHERE staff_id=@TrainerId)
    THROW 51000, 'TrainerId must be an EXISTING trainer staff ID. No trainer will be created.', 1;
IF (SELECT COUNT(*) FROM dbo.WORK_ASSIGNMENT WHERE staff_id=@TrainerId AND end_date IS NULL AND position=N'HLV')<>1
    THROW 51000, 'Existing trainer must have exactly one current HLV assignment.', 1;
SELECT @SourceBranchId=branch_id,@AssignmentStart=start_date FROM dbo.WORK_ASSIGNMENT
WHERE staff_id=@TrainerId AND end_date IS NULL AND position=N'HLV';
IF @AssignmentStart>DATEADD(day,4,@Start)
    THROW 51000, 'Current HLV assignment must start on/before Dec 5 to cover the seeded sessions.', 1;
IF @SourceBranchId IS NULL OR @SourceBranchId=@TargetBranchId
    THROW 51000, 'Trainer already belongs to the target branch. Choose a different destination.', 1;
IF (SELECT COUNT(*) FROM dbo.BRANCH b JOIN dbo.BRANCH_SERVICE bs ON bs.branch_id=b.branch_id
    WHERE b.branch_id IN (@SourceBranchId,@TargetBranchId) AND bs.service_id=@ServiceId
      AND b.status=N'Mở cửa' AND b.open_time<='09:00' AND b.close_time>='10:00')<>2
    THROW 51000, 'Both selected branches must offer PT and be open from 09:00 through 10:00.', 1;

DECLARE @MemberId int, @MemberPlanId int, @lock int;
BEGIN TRY
    BEGIN TRANSACTION;
    EXEC @lock=sys.sp_getapplock @Resource=N'TV2-S5-DEC-DEMO',@LockMode='Exclusive',
        @LockOwner='Transaction',@LockTimeout=5000;
    IF @lock<0 THROW 51000, 'Another demo seed is running.', 1;
    IF EXISTS (SELECT 1 FROM dbo.MEMBER WHERE card_code='TV2-S5-DEMO-MEMBER')
      OR EXISTS (SELECT 1 FROM dbo.SERVICE_PLAN WHERE plan_code='TV2-S5-DEMO-PT')
        THROW 51000, 'Demo already exists or reserved marker is in use. No existing data was reset.', 1;
    IF NOT EXISTS (SELECT 1 FROM dbo.WORK_ASSIGNMENT WITH (UPDLOCK,HOLDLOCK)
        WHERE staff_id=@TrainerId AND start_date=@AssignmentStart AND branch_id=@SourceBranchId
          AND end_date IS NULL AND position=N'HLV')
        THROW 51000, 'Assignment changed during setup; rerun after reviewing it.', 1;
    IF EXISTS (SELECT 1 FROM dbo.PT_APPOINTMENT WITH (UPDLOCK,HOLDLOCK)
        WHERE trainer_id=@TrainerId AND status=N'Đã hoàn thành' AND appt_date>=@Transfer)
        THROW 51000, 'Existing completed sessions on/after Dec 15 prevent this transfer. No data was changed.', 1;
    SET @MemberId=NEXT VALUE FOR dbo.MemberIdSequence;
    SET @MemberPlanId=NEXT VALUE FOR dbo.MemberPlanIdSequence;
    INSERT dbo.MEMBER(member_id,full_name,phone,email,national_id,gender,dob,reg_date,card_code)
        VALUES (@MemberId,N'TV2 S5 demo member','TV2-S5-DEMO-MEMBER','tv2-s5-demo@example.invalid',
            'TV2-S5-DEMO-NATIONAL',N'Nam','1990-01-01',@Start,'TV2-S5-DEMO-MEMBER');
    INSERT dbo.SERVICE_PLAN(plan_code,service_id,name,price,status)
        VALUES ('TV2-S5-DEMO-PT',@ServiceId,N'TV2 S5 demo PT',1200000,N'Đang bán');
    INSERT dbo.PT_PLAN(plan_code,duration_months,session_count) VALUES ('TV2-S5-DEMO-PT',12,12);
    INSERT dbo.MEMBER_PLAN(member_plan_id,member_id,plan_code,start_date,remaining_sessions,status)
        VALUES (@MemberPlanId,@MemberId,'TV2-S5-DEMO-PT',@Start,4,N'Còn hiệu lực');
    -- 12 purchased sessions minus 8 seeded completions = 4 remaining.
    INSERT dbo.PT_APPOINTMENT(member_plan_id,trainer_id,branch_id,appt_date,start_time,status,completed_at)
    SELECT @MemberPlanId,@TrainerId,@SourceBranchId,DATEADD(day,v.n,@Start),'09:00',
           N'Đã hoàn thành',DATEADD(hour,10,CONVERT(datetime2(0),DATEADD(day,v.n,@Start)))
    FROM (VALUES(4),(5),(6),(7),(8)) v(n);
    -- Use the real transfer procedure; no existing appointment is moved/deleted.
    EXEC dbo.usp_TransferStaff @staff_id=@TrainerId,@branch_id=@TargetBranchId,
        @position=N'HLV',@start_date=@Transfer;
    INSERT dbo.PT_APPOINTMENT(member_plan_id,trainer_id,branch_id,appt_date,start_time,status,completed_at)
    SELECT @MemberPlanId,@TrainerId,@TargetBranchId,DATEADD(day,v.n,@Start),'09:00',
           N'Đã hoàn thành',DATEADD(hour,10,CONVERT(datetime2(0),DATEADD(day,v.n,@Start)))
    FROM (VALUES(15),(16),(17)) v(n);
    IF NOT EXISTS (SELECT 1 FROM dbo.COMMISSION_RATE WITH (UPDLOCK,HOLDLOCK) WHERE [year]=@DemoYear AND [month]=12)
        INSERT dbo.COMMISSION_RATE([year],[month],rate) VALUES (@DemoYear,12,@DefaultRate);
    IF (SELECT COUNT(*) FROM dbo.PT_APPOINTMENT WHERE trainer_id=@TrainerId AND member_plan_id=@MemberPlanId)<>8
        THROW 51000, 'Expected eight demo appointments.', 1;
    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;

SELECT @TrainerId AS trainer_id,s.full_name AS trainer_name,@MemberId AS member_id,
       @DemoYear AS select_year,12 AS select_month FROM dbo.STAFF s WHERE s.staff_id=@TrainerId;
SELECT w.branch_id,b.name AS branch_name,w.start_date,w.end_date
FROM dbo.WORK_ASSIGNMENT w JOIN dbo.BRANCH b ON b.branch_id=w.branch_id
WHERE w.staff_id=@TrainerId ORDER BY w.start_date;
SELECT b.branch_id,b.name AS paying_branch,v.sessions AS added_demo_sessions,cr.rate,
       v.sessions*cr.rate AS added_demo_commission
FROM (VALUES(@SourceBranchId,5),(@TargetBranchId,3)) v(branch_id,sessions)
JOIN dbo.BRANCH b ON b.branch_id=v.branch_id
JOIN dbo.COMMISSION_RATE cr ON cr.[year]=@DemoYear AND cr.[month]=12;
-- The shared API calculation returns everyone; find trainer_id from the first grid.
-- Existing appointments remain included, so the UI total may exceed the 8 added sessions.
EXEC dbo.usp_GetPtCommissions @from_date=@Start,@to_date=@End;
