/* Disposable, populated benchmark only; migration 002_finalize_schema.sql required.
   Each case rolls back its fixtures. No sequences/indexes/triggers changed.
   Do not run inside an existing transaction. */
SET NOCOUNT ON;
SET XACT_ABORT OFF;
DECLARE @ExpectedDatabase sysname=N'REPLACE_WITH_TEST_DATABASE';
IF @ExpectedDatabase=N'REPLACE_WITH_TEST_DATABASE' OR DB_NAME()<>@ExpectedDatabase
    THROW 51000, 'Set the exact disposable benchmark database name.', 1;
IF @@TRANCOUNT<>0 THROW 51000, 'Run without an existing transaction.', 1;
IF OBJECT_ID(N'dbo.usp_GetPtCommissions',N'P') IS NULL
    THROW 51000, 'Apply migration 002_finalize_schema.sql first.', 1;
DECLARE @plan int=(SELECT TOP (1) member_plan_id FROM dbo.MEMBER_PLAN ORDER BY member_plan_id);
IF @plan IS NULL THROW 51000, 'A populated benchmark with a member plan is required.', 1;
IF EXISTS (SELECT 1 FROM dbo.BRANCH WHERE branch_id BETWEEN -210000003 AND -210000001)
 OR EXISTS (SELECT 1 FROM dbo.STAFF WHERE staff_id=-210000001)
 OR EXISTS (SELECT 1 FROM dbo.PT_APPOINTMENT WHERE appointment_id BETWEEN -210000004 AND -210000001)
 OR EXISTS (SELECT 1 FROM dbo.PT_APPOINTMENT WHERE appt_date BETWEEN '20010101' AND '20010331')
 OR EXISTS (SELECT 1 FROM dbo.COMMISSION_RATE WHERE [year]=2001)
    THROW 51000, 'Reserved fixture IDs or period are in use; do not overwrite them.', 1;

DECLARE @results TABLE (case_id int, test_name varchar(100), outcome varchar(4), detail nvarchar(2048));
DECLARE @actual TABLE (trainer_id int, trainer_name nvarchar(150), branch_id int,
 branch_name nvarchar(150), [year] int, [month] int, completed_sessions int,
 rate decimal(19,2), commission decimal(38,2));
DECLARE @case int=1, @name varchar(100), @expected_error bit, @error int, @detail nvarchar(2048);
WHILE @case<=5
BEGIN
    SET @name=CASE @case WHEN 1 THEN 'Transfer boundary, cross-branch hosting and delayed completion'
        WHEN 2 THEN 'Missing effective HLV assignment'
        WHEN 3 THEN 'Missing session-month rate'
        WHEN 4 THEN 'Zero rate is valid'
        WHEN 5 THEN 'Empty period returns no rows' END;
    SET @expected_error=CASE WHEN @case IN (2,3) THEN 1 ELSE 0 END;
    DELETE FROM @actual;
    BEGIN TRY
        BEGIN TRANSACTION;
        INSERT dbo.BRANCH(branch_id,name,street,ward,city,open_time,close_time,capacity,status)
        VALUES (-210000001,N'TV2 S5 A',N'Test',N'Test',N'Test','00:00','23:59',100,N'Mở cửa'),
               (-210000002,N'TV2 S5 B',N'Test',N'Test',N'Test','00:00','23:59',100,N'Mở cửa'),
               (-210000003,N'TV2 S5 Host',N'Test',N'Test',N'Test','00:00','23:59',100,N'Mở cửa');
        INSERT dbo.STAFF(staff_id,full_name,phone) VALUES (-210000001,N'TV2 S5 Trainer','TV2-S5-STAFF');
        INSERT dbo.TRAINER(staff_id) VALUES (-210000001);
        INSERT dbo.WORK_ASSIGNMENT(staff_id,start_date,end_date,branch_id,position)
        VALUES (-210000001,'20010201','20010214',-210000001,N'HLV'),
               (-210000001,'20010215',NULL,-210000002,N'HLV');
        INSERT dbo.COMMISSION_RATE([year],[month],rate) VALUES (2001,2,100000),(2001,3,900000);
        INSERT dbo.PT_APPOINTMENT(appointment_id,member_plan_id,trainer_id,branch_id,
            appt_date,start_time,status,completed_at)
        VALUES (-210000001,@plan,-210000001,-210000003,'20010214','08:00',N'Đã hoàn thành','20010301'),
               (-210000002,@plan,-210000001,-210000003,'20010215','08:00',N'Đã hoàn thành','20010301'),
               (-210000003,@plan,-210000001,-210000003,'20010216','08:00',N'Hủy',NULL),
               (-210000004,@plan,-210000001,-210000003,'20010217','08:00',N'Đã đặt',NULL);
        IF @case=2 DELETE dbo.WORK_ASSIGNMENT WHERE staff_id=-210000001 AND start_date='20010215';
        IF @case=3 DELETE dbo.COMMISSION_RATE WHERE [year]=2001 AND [month]=2;
        IF @case=4 UPDATE dbo.COMMISSION_RATE SET rate=0 WHERE [year]=2001 AND [month]=2;
        IF @case IN (2,3)
            EXEC dbo.usp_GetPtCommissions @from_date='20010201',@to_date='20010228';
        ELSE IF @case=5
            INSERT @actual EXEC dbo.usp_GetPtCommissions @from_date='20010101',@to_date='20010131';
        ELSE
            INSERT @actual EXEC dbo.usp_GetPtCommissions @from_date='20010201',@to_date='20010228';
        IF @expected_error=1 THROW 51001, 'Expected invalid-data rejection did not occur.', 1;
        IF @case IN (1,4) AND (
            (SELECT COUNT(*) FROM @actual)<>2 OR
            EXISTS (SELECT 1 FROM @actual WHERE trainer_id<>-210000001
                OR branch_id NOT IN (-210000001,-210000002) OR [year]<>2001 OR [month]<>2
                OR completed_sessions<>1 OR rate<>CASE WHEN @case=4 THEN 0 ELSE 100000 END
                OR commission<>CASE WHEN @case=4 THEN 0 ELSE 100000 END) OR
            (SELECT COUNT(DISTINCT branch_id) FROM @actual)<>2)
            THROW 51001, 'Expected one February session/commission in each assignment branch.', 1;
        IF @case=5 AND EXISTS (SELECT 1 FROM @actual) THROW 51001, 'Expected empty period.', 1;
        IF @case=1 SELECT 'S5 expected: A=1/100000; B=1/100000; no Host attribution' AS expected, * FROM @actual;
        ROLLBACK TRANSACTION;
        INSERT @results VALUES (@case,@name,'PASS',N'Expected results matched. Fixtures rolled back.');
    END TRY
    BEGIN CATCH
        SELECT @error=ERROR_NUMBER(), @detail=ERROR_MESSAGE();
        IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
        INSERT @results VALUES (@case,@name,
            CASE WHEN @expected_error=1 AND @error=50002 THEN 'PASS' ELSE 'FAIL' END,@detail);
    END CATCH;
    SET @case+=1;
END;
SELECT * FROM @results ORDER BY case_id;
IF EXISTS (SELECT 1 FROM @results WHERE outcome='FAIL') THROW 51001, 'S5 correctness tests failed.', 1;
