/* TV3 S2/S5 functional tests. Run the whole file in a disposable database.
   Each case rolls back its data; successful booking advances its sequence. */
SET NOCOUNT ON;
SET XACT_ABORT ON;
IF @@TRANCOUNT <> 0 THROW 51000, 'Run outside any existing transaction.', 1;
IF OBJECT_ID('dbo.usp_CreatePtAppointment', 'P') IS NULL
   OR OBJECT_ID('dbo.usp_TransferStaff', 'P') IS NULL
   OR OBJECT_ID('dbo.trg_WorkAssignment_NoOverlap', 'TR') IS NULL
   OR OBJECT_DEFINITION(OBJECT_ID('dbo.usp_CreatePtAppointment')) NOT LIKE '%hosting branch must offer PT%'
    THROW 51000, 'Apply migrations 001 and 002_finalize_schema.sql first.', 1;
IF EXISTS (SELECT 1 FROM dbo.BRANCH WHERE branch_id IN (-200000001,-200000002,-200000003))
 OR EXISTS (SELECT 1 FROM dbo.STAFF WHERE staff_id = -200000001)
 OR EXISTS (SELECT 1 FROM dbo.MEMBER WHERE member_id = -200000001
            OR phone = 'TV3-TEST-PHONE' OR email = 'tv3-test@example.invalid'
            OR national_id = 'TV3-TEST-NATIONAL' OR card_code = 'TV3-TEST-CARD')
 OR EXISTS (SELECT 1 FROM dbo.MEMBER_PLAN WHERE member_plan_id = -200000001)
 OR EXISTS (SELECT 1 FROM dbo.SERVICE_PLAN WHERE plan_code = 'TV3-TEST-PT')
 OR EXISTS (SELECT 1 FROM dbo.PT_APPOINTMENT WHERE appointment_id = -200000001)
    THROW 51000, 'Fixture identifiers already exist; use a clean disposable database.', 1;

DROP TABLE IF EXISTS #tv3_staff_results;
CREATE TABLE #tv3_staff_results (
    test_no INT NOT NULL, test_name VARCHAR(100) NOT NULL,
    outcome VARCHAR(12) NOT NULL, detail NVARCHAR(2048) NULL
);
DECLARE @case INT = 1, @today DATE = CONVERT(DATE, SYSDATETIME());
DECLARE @transfer DATE = @today, @start DATE = DATEADD(day,-70,@today);
DECLARE @tomorrow DATE = DATEADD(day,1,@today), @pt_service INT;
DECLARE @name VARCHAR(100), @outcome VARCHAR(12), @detail NVARCHAR(2048);

WHILE @case <= 10
BEGIN
    SET @name = CASE @case
        WHEN 1 THEN 'Transfer and as-of salary boundaries'
        WHEN 2 THEN 'Cross-branch PT booking'
        WHEN 3 THEN 'No effective trainer assignment'
        WHEN 4 THEN 'Hosting branch without PT'
        WHEN 5 THEN 'Reject historical assignment overlap'
        WHEN 6 THEN 'Completed appointment blocks transfer'
        WHEN 7 THEN 'Reject transfer in a past month'
        WHEN 8 THEN 'HLV transfer keeps future booking'
        WHEN 9 THEN 'Role change blocks future booking'
        WHEN 10 THEN 'Reject multi-row overlapping assignments' END;
    SET @outcome = 'FAIL'; SET @detail = NULL;
    BEGIN TRY
        BEGIN TRANSACTION;
        INSERT dbo.BRANCH(branch_id,name,street,ward,city,open_time,close_time,capacity,status)
        VALUES (-200000001,N'TV3 A',N'Test',N'Test',N'Test','00:00','23:59',100,N'Mở cửa'),
               (-200000002,N'TV3 B',N'Test',N'Test',N'Test','00:00','23:59',100,N'Mở cửa'),
               (-200000003,N'TV3 no PT',N'Test',N'Test',N'Test','00:00','23:59',100,N'Mở cửa');
        SELECT @pt_service = service_id FROM dbo.SERVICE WHERE name = N'PT';
        IF @pt_service IS NULL
        BEGIN
            IF EXISTS (SELECT 1 FROM dbo.SERVICE WHERE service_id = -200000001)
                THROW 51000, 'Reserved PT service ID is in use.', 1;
            SET @pt_service = -200000001;
            INSERT dbo.SERVICE(service_id,name) VALUES (@pt_service,N'PT');
        END;
        INSERT dbo.BRANCH_SERVICE(branch_id,service_id) VALUES (-200000001,@pt_service),(-200000002,@pt_service);
        INSERT dbo.SERVICE_PLAN(plan_code,service_id,name,price,status)
            VALUES ('TV3-TEST-PT',@pt_service,N'TV3 PT test',100000,N'Đang bán');
        INSERT dbo.PT_PLAN(plan_code,duration_months,session_count) VALUES ('TV3-TEST-PT',12,10);
        INSERT dbo.MEMBER(member_id,full_name,phone,email,national_id,gender,dob,reg_date,card_code)
        VALUES (-200000001,N'TV3 test','TV3-TEST-PHONE','tv3-test@example.invalid','TV3-TEST-NATIONAL',N'Nam','1990-01-01','2020-01-01','TV3-TEST-CARD');
        INSERT dbo.MEMBER_PLAN(member_plan_id,member_id,plan_code,start_date,remaining_sessions,status)
        VALUES (-200000001,-200000001,'TV3-TEST-PT',@start,10,N'Còn hiệu lực');
        INSERT dbo.STAFF(staff_id,full_name,phone) VALUES (-200000001,N'TV3 trainer','TV3-STAFF');
        INSERT dbo.TRAINER(staff_id) VALUES (-200000001);
        INSERT dbo.WORK_ASSIGNMENT(staff_id,start_date,branch_id,end_date,position)
        VALUES (-200000001,@start,-200000001,NULL,N'HLV');
        INSERT dbo.SALARY_HISTORY(staff_id,effective_date,base_salary)
        VALUES (-200000001,@start,10000000),(-200000001,@transfer,12000000);

        IF @case = 6
            INSERT dbo.PT_APPOINTMENT(appointment_id,member_plan_id,trainer_id,branch_id,appt_date,start_time,status,completed_at)
            VALUES (-200000001,-200000001,-200000001,-200000001,@today,'09:00',N'Đã hoàn thành',CAST(@today AS DATETIME2));

        IF @case IN (8,9)
            INSERT dbo.PT_APPOINTMENT(appointment_id,member_plan_id,trainer_id,branch_id,appt_date,start_time,status,completed_at)
            VALUES (-200000001,-200000001,-200000001,-200000001,@tomorrow,'09:00',N'Đã đặt',NULL);

        DECLARE @transfer_date DATE = CASE WHEN @case=7 THEN EOMONTH(@today,-1) ELSE @transfer END;
        DECLARE @new_position NVARCHAR(30) = CASE WHEN @case=9 THEN N'Lễ tân' ELSE N'HLV' END;
        EXEC dbo.usp_TransferStaff @staff_id=-200000001, @branch_id=-200000002,
            @position=@new_position, @start_date=@transfer_date;

        IF @case = 1
        BEGIN
            SET STATISTICS IO ON;
            SET STATISTICS TIME ON;
            SELECT d.label,d.as_of,w.branch_id,h.base_salary
            FROM (VALUES ('before employment',DATEADD(day,-1,@start)),
                         ('before transfer',DATEADD(day,-1,@transfer)),
                         ('on transfer',@transfer),('after transfer',DATEADD(day,1,@transfer))) d(label,as_of)
            OUTER APPLY (SELECT branch_id FROM dbo.WORK_ASSIGNMENT
                WHERE staff_id=-200000001 AND start_date<=d.as_of
                  AND (end_date IS NULL OR end_date>=d.as_of)) w
            OUTER APPLY (SELECT TOP (1) base_salary FROM dbo.SALARY_HISTORY
                WHERE staff_id=-200000001 AND effective_date<=d.as_of ORDER BY effective_date DESC) h
            ORDER BY d.as_of;
            SET STATISTICS IO OFF;
            SET STATISTICS TIME OFF;
            IF (SELECT COUNT(*) FROM dbo.WORK_ASSIGNMENT WHERE staff_id=-200000001
                AND ((branch_id=-200000001 AND start_date=@start AND end_date=DATEADD(day,-1,@transfer))
                  OR (branch_id=-200000002 AND start_date=@transfer AND end_date IS NULL))) <> 2
                THROW 51001, 'Transfer boundary did not match expected intervals.', 1;
            IF EXISTS (SELECT 1 FROM dbo.SALARY_HISTORY WHERE staff_id=-200000001 AND effective_date<@start)
               OR (SELECT TOP (1) base_salary FROM dbo.SALARY_HISTORY WHERE staff_id=-200000001 AND effective_date<@transfer ORDER BY effective_date DESC) <> 10000000
               OR (SELECT TOP (1) base_salary FROM dbo.SALARY_HISTORY WHERE staff_id=-200000001 AND effective_date<=@transfer ORDER BY effective_date DESC) <> 12000000
                THROW 51001, 'Salary boundaries did not match expectations.', 1;
            SET @outcome='PASS'; SET @detail=N'Transfer intervals and salary boundaries match.';
        END;
        IF @case = 2
        BEGIN
            EXEC dbo.usp_CreatePtAppointment @member_plan_id=-200000001, @trainer_id=-200000001,
                @branch_id=-200000001, @appt_date=@tomorrow, @start_time='09:00';
            IF NOT EXISTS (SELECT 1 FROM dbo.PT_APPOINTMENT WHERE member_plan_id=-200000001 AND trainer_id=-200000001 AND branch_id=-200000001 AND appt_date=@tomorrow AND status=N'Đã đặt')
                THROW 51001, 'Expected cross-branch appointment was not inserted.', 1;
            SET @outcome='PASS'; SET @detail=N'Trainer assigned to B successfully booked at A.';
        END;
        IF @case = 3
        BEGIN
            UPDATE dbo.WORK_ASSIGNMENT SET end_date=@today
            WHERE staff_id=-200000001 AND end_date IS NULL;
            EXEC dbo.usp_CreatePtAppointment @member_plan_id=-200000001, @trainer_id=-200000001,
                @branch_id=-200000001, @appt_date=@tomorrow, @start_time='09:00';
            SET @detail=N'Booking unexpectedly succeeded without an effective assignment.';
        END;
        IF @case = 4
        BEGIN
            EXEC dbo.usp_CreatePtAppointment @member_plan_id=-200000001, @trainer_id=-200000001,
                @branch_id=-200000003, @appt_date=@tomorrow, @start_time='09:00';
            SET @detail=N'Booking unexpectedly succeeded at a branch without PT.';
        END;
        IF @case = 5
        BEGIN
            INSERT dbo.WORK_ASSIGNMENT(staff_id,start_date,branch_id,end_date,position)
            VALUES (-200000001,DATEADD(day,-30,@today),-200000003,DATEADD(day,-20,@today),N'HLV');
            SET @detail=N'Overlapping assignment unexpectedly succeeded.';
        END;
        IF @case = 6 SET @detail=N'Transfer unexpectedly succeeded despite the existing completed appointment.';
        IF @case = 7 SET @detail=N'Transfer unexpectedly succeeded in a past month.';
        IF @case = 8
        BEGIN
            IF NOT EXISTS (SELECT 1 FROM dbo.WORK_ASSIGNMENT WHERE staff_id=-200000001 AND branch_id=-200000002 AND end_date IS NULL)
               OR NOT EXISTS (SELECT 1 FROM dbo.PT_APPOINTMENT WHERE appointment_id=-200000001 AND status=N'Đã đặt')
                THROW 51001, 'Transfer or future appointment was not preserved.', 1;
            SET @outcome='PASS'; SET @detail=N'HLV transfer succeeded and preserved the future booking.';
        END;
        IF @case = 9 SET @detail=N'Role change unexpectedly succeeded with a booked appointment.';
        IF @case = 10
        BEGIN
            INSERT dbo.WORK_ASSIGNMENT(staff_id,start_date,branch_id,end_date,position) VALUES
            (-200000001,DATEADD(day,-120,@today),-200000001,DATEADD(day,-100,@today),N'HLV'),
            (-200000001,DATEADD(day,-110,@today),-200000003,DATEADD(day,-90,@today),N'HLV');
            SET @detail=N'Multi-row overlapping insert unexpectedly succeeded.';
        END;
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    END TRY
    BEGIN CATCH
        DECLARE @err INT = ERROR_NUMBER(), @msg NVARCHAR(2048) = ERROR_MESSAGE();
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        SET @detail = CONCAT(N'Error ',@err,N': ',@msg);
        IF @case = 3 AND @err = 50001 AND @msg = N'HLV không có phân công HLV có hiệu lực vào ngày này.' SET @outcome='PASS';
        IF @case = 4 AND @err = 50001 AND @msg = N'Chi nhánh tổ chức không cung cấp dịch vụ PT.' SET @outcome='PASS';
        IF @case IN (5,10) AND @err = 50002 AND @msg = N'Các giai đoạn phân công của nhân viên không được chồng lấn.' SET @outcome='PASS';
        IF @case = 6 AND @err = 50002 AND @msg = N'Không thể điều chuyển: có buổi PT đã hoàn thành từ ngày điều chuyển.' SET @outcome='PASS';
        IF @case = 7 AND @err = 50002 AND @msg = N'Không được điều chuyển hồi tố vào tháng đã qua.' SET @outcome='PASS';
        IF @case = 9 AND @err = 50002 AND @msg = N'HLV còn lịch đã đặt từ ngày điều chuyển; hãy xử lý lịch trước khi đổi chức vụ.' SET @outcome='PASS';
    END CATCH;
    INSERT #tv3_staff_results(test_no,test_name,outcome,detail) VALUES (@case,@name,@outcome,@detail);
    SET @case += 1;
END;
SELECT test_no,test_name,outcome,detail FROM #tv3_staff_results ORDER BY test_no;
IF EXISTS (SELECT 1 FROM #tv3_staff_results WHERE outcome='FAIL')
    THROW 51002, 'One or more tests failed; inspect the results above.', 1;
