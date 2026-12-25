/* Apply after 013. Align gate and PT booking with the phase II report. */
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO

CREATE OR ALTER PROCEDURE dbo.usp_GateCheckIn
    @branch_id INT,
    @gate_no INT,
    @card_code VARCHAR(50) = NULL,
    @member_id INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @now DATETIME2(0) = CAST(SYSDATETIME() AS DATETIME2(0));
    DECLARE @today DATE = CAST(@now AS DATE);
    DECLARE @message NVARCHAR(2048), @lock_name NVARCHAR(255), @lock_result INT, @checkin_id INT;
    DECLARE @gate_status NVARCHAR(20), @branch_status NVARCHAR(20), @open_time TIME(0),
            @close_time TIME(0), @capacity INT, @inside INT;
    DECLARE @open_branch_id INT, @open_branch_name NVARCHAR(150);

    SET @card_code = NULLIF(UPPER(LTRIM(RTRIM(@card_code))), '');

    IF @branch_id IS NULL OR @gate_no IS NULL
        THROW 50001, N'Vui lòng chọn chi nhánh và cửa.', 1;
    IF (@card_code IS NULL AND @member_id IS NULL) OR (@card_code IS NOT NULL AND @member_id IS NOT NULL)
        THROW 50001, N'Cần đúng một trong hai: mã thẻ hoặc mã hội viên.', 1;

    IF @card_code IS NOT NULL
    BEGIN
        SELECT @member_id = member_id FROM dbo.MEMBER WHERE card_code = @card_code;
        IF @member_id IS NULL
            THROW 50004, N'Không tìm thấy thẻ/QR.', 1;
    END
    ELSE IF NOT EXISTS (SELECT 1 FROM dbo.MEMBER WHERE member_id = @member_id)
        THROW 50004, N'Không tìm thấy hội viên.', 1;

    BEGIN TRY
        BEGIN TRANSACTION;

        -- Entries of one branch run one at a time so the capacity count stays correct.
        SET @lock_name = CONCAT(N'fitlife-checkin-branch-', @branch_id);
        EXEC @lock_result = sys.sp_getapplock @Resource = @lock_name, @LockMode = 'Exclusive',
            @LockOwner = 'Transaction', @LockTimeout = 5000;
        IF @lock_result < 0
            THROW 50002, N'Cửa đang bận, vui lòng quét lại.', 1;

        SELECT @gate_status = g.status, @branch_status = b.status, @open_time = b.open_time,
               @close_time = b.close_time, @capacity = b.capacity
        FROM dbo.ACCESS_GATE AS g
        JOIN dbo.BRANCH AS b ON b.branch_id = g.branch_id
        WHERE g.branch_id = @branch_id AND g.gate_no = @gate_no;

        IF @gate_status IS NULL
            THROW 50004, N'Không tìm thấy cửa này ở chi nhánh đã chọn.', 1;
        IF @gate_status <> N'Hoạt động'
            THROW 50002, N'Cửa đang tạm ngưng.', 1;
        IF @branch_status <> N'Mở cửa'
            THROW 50002, N'Chi nhánh đang tạm đóng.', 1;
        IF CAST(@now AS TIME(0)) < @open_time OR CAST(@now AS TIME(0)) >= @close_time
        BEGIN
            SET @message = CONCAT(N'Ngoài giờ mở cửa của chi nhánh (',
                CONVERT(CHAR(5), @open_time, 108), N'–', CONVERT(CHAR(5), @close_time, 108), N').');
            THROW 50002, @message, 1;
        END;

        -- Any eligible plan grants gate entry, irrespective of branch services.
        IF NOT EXISTS (
            SELECT 1
            FROM dbo.vw_MemberPlanStatus AS v
            WHERE v.member_id = @member_id
              AND v.status = N'Còn hiệu lực'
              AND v.start_date <= @today
        )
            THROW 50002, N'Không có gói còn hiệu lực hoặc còn lượt sử dụng.', 1;

        SELECT @open_branch_id = c.branch_id, @open_branch_name = b.name
        FROM dbo.CHECKIN AS c WITH (UPDLOCK, HOLDLOCK)
        JOIN dbo.BRANCH AS b ON b.branch_id = c.branch_id
        WHERE c.member_id = @member_id AND c.check_out_time IS NULL;

        IF @open_branch_id IS NOT NULL
        BEGIN
            SET @message = CASE
                WHEN @open_branch_id = @branch_id THEN N'Hội viên đang có lượt vào chưa check-out.'
                ELSE CONCAT(N'Hội viên đang có lượt vào chưa check-out ở ', @open_branch_name, N'.')
            END;
            THROW 50002, @message, 1;
        END;

        SELECT @inside = COUNT(*)
        FROM dbo.CHECKIN
        WHERE branch_id = @branch_id AND check_out_time IS NULL;
        IF @inside >= @capacity
        BEGIN
            SET @message = CONCAT(N'Chi nhánh đã đủ sức chứa (', @capacity, N' người).');
            THROW 50002, @message, 1;
        END;

        -- UX_CHECKIN_open_member still rejects a second open visit if two branches race.
        SET @checkin_id = NEXT VALUE FOR dbo.CheckinIdSequence;
        INSERT INTO dbo.CHECKIN (checkin_id, member_id, branch_id, entry_gate_no, check_in_time)
        VALUES (@checkin_id, @member_id, @branch_id, @gate_no, @now);

        -- Gate entry does not consume a spa ticket; spa usage is recorded separately.

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;

    SELECT * FROM dbo.vw_CheckinHistory WHERE checkin_id = @checkin_id;
END;
GO


CREATE OR ALTER PROCEDURE dbo.usp_CreatePtAppointment
    @member_plan_id INT,
    @trainer_id INT,
    @branch_id INT,
    @appt_date DATE,
    @start_time TIME(0)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRAN;

    DECLARE @member_id INT, @remaining INT, @plan_start DATE, @duration INT;

    SELECT @member_id = mp.member_id,
           @remaining = mp.remaining_sessions,
           @plan_start = mp.start_date,
           @duration = p.duration_months
    FROM dbo.MEMBER_PLAN mp WITH (UPDLOCK, HOLDLOCK)
    JOIN dbo.PT_PLAN p ON p.plan_code = mp.plan_code
    WHERE mp.member_plan_id = @member_plan_id;

    IF @member_id IS NULL
       OR @remaining <= 0
       OR @appt_date < @plan_start
       OR @appt_date >= DATEADD(month, @duration, @plan_start)
        THROW 50001, N'Gói PT không hợp lệ hoặc đã hết hiệu lực.', 1;

    IF @appt_date < CONVERT(DATE, SYSDATETIME())
       OR (@appt_date = CONVERT(DATE, SYSDATETIME())
           AND @start_time <= CONVERT(TIME(0), SYSDATETIME()))
        THROW 50001, N'Giờ hẹn phải ở tương lai.', 1;

    DECLARE @open TIME(0), @close TIME(0);

    SELECT @open = b.open_time, @close = b.close_time
    FROM dbo.BRANCH b
    WHERE b.branch_id = @branch_id AND b.status = N'Mở cửa';

    IF @open IS NULL
       OR @start_time < @open
       OR @start_time >= @close
       OR DATEPART(hour, @start_time) = 23
       OR DATEADD(hour, 1, @start_time) > @close
       OR DATEPART(minute, @start_time) <> 0
        THROW 50001, N'Giờ hẹn ngoài giờ hoạt động của chi nhánh.', 1;

    IF NOT EXISTS (
        SELECT 1
        FROM dbo.TRAINER t
        JOIN dbo.WORK_ASSIGNMENT w ON w.staff_id = t.staff_id
        WHERE t.staff_id = @trainer_id
          AND w.position = N'HLV'
          AND w.start_date <= @appt_date
          AND (w.end_date IS NULL OR w.end_date >= @appt_date)
    )
        THROW 50001, N'HLV không có phân công HLV có hiệu lực vào ngày này.', 1;

    -- The hosting branch must offer PT, even when the trainer works elsewhere.
    IF NOT EXISTS (
        SELECT 1 FROM dbo.BRANCH_SERVICE bs
        JOIN dbo.SERVICE s ON s.service_id = bs.service_id
        WHERE bs.branch_id = @branch_id AND s.name = N'PT'
    )
        THROW 50001, N'Chi nhánh tổ chức không cung cấp dịch vụ PT.', 1;

    DECLARE @lock_result INT;
    DECLARE @lock_name NVARCHAR(255) = CONCAT(
        N'pt-member-', @member_id, N'-',
        CONVERT(char(10), @appt_date, 23), N'-',
        CONVERT(char(5), @start_time, 108)
    );

    EXEC @lock_result = sp_getapplock
        @Resource = @lock_name,
        @LockMode = 'Exclusive',
        @LockOwner = 'Transaction';

    IF @lock_result < 0
        THROW 50002, N'Không thể giữ giờ hẹn; vui lòng thử lại.', 1;

    IF EXISTS (
        SELECT 1
        FROM dbo.PT_APPOINTMENT WITH (UPDLOCK, HOLDLOCK)
        WHERE trainer_id = @trainer_id
          AND appt_date = @appt_date
          AND start_time = @start_time
          AND status <> N'Hủy'
    )
        THROW 50002, N'HLV đã có lịch ở giờ này.', 1;

    IF EXISTS (
        SELECT 1
        FROM dbo.PT_APPOINTMENT a WITH (UPDLOCK, HOLDLOCK)
        JOIN dbo.MEMBER_PLAN mp ON mp.member_plan_id = a.member_plan_id
        WHERE mp.member_id = @member_id
          AND a.appt_date = @appt_date
          AND a.start_time = @start_time
          AND a.status <> N'Hủy'
    )
        THROW 50002, N'Hội viên đã có lịch ở giờ này.', 1;

    IF (
        SELECT COUNT(*)
        FROM dbo.PT_APPOINTMENT
        WHERE member_plan_id = @member_plan_id AND status = N'Đã đặt'
    ) >= @remaining
        THROW 50002, N'Số buổi chưa hoàn thành đã đạt số buổi còn lại.', 1;

    DECLARE @created TABLE (appointment_id INT);

    INSERT dbo.PT_APPOINTMENT (
        member_plan_id, trainer_id, branch_id, appt_date, start_time, status
    )
        OUTPUT inserted.appointment_id INTO @created
        VALUES (
            @member_plan_id, @trainer_id, @branch_id,
            @appt_date, @start_time, N'Đã đặt'
        );

    COMMIT;
    SELECT appointment_id FROM @created;
END;
GO

