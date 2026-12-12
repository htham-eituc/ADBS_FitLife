/* Staff and PT workflows. Apply once after 003. */
SET XACT_ABORT ON;
GO

CREATE SEQUENCE dbo.StaffIdSequence AS INT START WITH 1000 INCREMENT BY 1;
GO

DECLARE @next INT = (
    SELECT ISNULL(MAX(staff_id), 0) + 1
    FROM dbo.STAFF
);

IF @next > 1000
BEGIN
    DECLARE @statement NVARCHAR(200) =
        N'ALTER SEQUENCE dbo.StaffIdSequence RESTART WITH ' + CONVERT(NVARCHAR(20), @next);
    EXEC sp_executesql @statement;
END;
GO

ALTER TABLE dbo.STAFF
ADD CONSTRAINT DF_STAFF_id
    DEFAULT (NEXT VALUE FOR dbo.StaffIdSequence) FOR staff_id;
GO

CREATE SEQUENCE dbo.PtAppointmentIdSequence AS INT START WITH 1000 INCREMENT BY 1;
GO

DECLARE @next INT = (
    SELECT ISNULL(MAX(appointment_id), 0) + 1
    FROM dbo.PT_APPOINTMENT
);

IF @next > 1000
BEGIN
    DECLARE @statement NVARCHAR(200) =
        N'ALTER SEQUENCE dbo.PtAppointmentIdSequence RESTART WITH ' + CONVERT(NVARCHAR(20), @next);
    EXEC sp_executesql @statement;
END;
GO

ALTER TABLE dbo.PT_APPOINTMENT
ADD CONSTRAINT DF_PT_APPOINTMENT_id
    DEFAULT (NEXT VALUE FOR dbo.PtAppointmentIdSequence) FOR appointment_id;
GO

CREATE UNIQUE INDEX UX_WORK_ASSIGNMENT_active
    ON dbo.WORK_ASSIGNMENT(staff_id)
    WHERE end_date IS NULL;
GO

CREATE UNIQUE INDEX UX_PT_APPOINTMENT_member_slot
    ON dbo.PT_APPOINTMENT(member_plan_id, appt_date, start_time)
    WHERE status <> N'Hủy';
GO

CREATE OR ALTER PROCEDURE dbo.usp_CreateStaff
    @full_name NVARCHAR(150),
    @phone VARCHAR(20),
    @branch_id INT,
    @position NVARCHAR(30),
    @start_date DATE,
    @base_salary DECIMAL(19, 2)
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRAN;

    IF @start_date > CONVERT(DATE, SYSDATETIME()) OR @base_salary <= 0
        THROW 50001, N'Ngày bắt đầu hoặc lương không hợp lệ.', 1;

    IF @position = N'Quản lý chi nhánh' AND EXISTS (
        SELECT 1
        FROM dbo.WORK_ASSIGNMENT WITH (UPDLOCK, HOLDLOCK)
        WHERE branch_id = @branch_id
          AND position = @position
          AND end_date IS NULL
    )
        THROW 50002, N'Chi nhánh đã có quản lý.', 1;

    DECLARE @created TABLE (staff_id INT);

    INSERT dbo.STAFF (full_name, phone)
        OUTPUT inserted.staff_id INTO @created
        VALUES (TRIM(@full_name), TRIM(@phone));

    DECLARE @id INT = (SELECT staff_id FROM @created);

    INSERT dbo.WORK_ASSIGNMENT (staff_id, start_date, branch_id, position)
        VALUES (@id, @start_date, @branch_id, @position);

    INSERT dbo.SALARY_HISTORY (staff_id, effective_date, base_salary)
        VALUES (@id, @start_date, @base_salary);

    IF @position = N'HLV'
        INSERT dbo.TRAINER (staff_id) VALUES (@id);

    COMMIT;
    SELECT @id AS staff_id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_UpdateStaff
    @staff_id INT,
    @full_name NVARCHAR(150),
    @phone VARCHAR(20),
    @base_salary DECIMAL(19, 2) = NULL,
    @effective_date DATE = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRAN;

    IF NOT EXISTS (SELECT 1 FROM dbo.STAFF WITH (UPDLOCK) WHERE staff_id = @staff_id)
        THROW 50004, N'Không tìm thấy nhân viên.', 1;

    IF @base_salary IS NOT NULL AND (@base_salary <= 0 OR @effective_date IS NULL)
        THROW 50001, N'Lương hoặc ngày hiệu lực không hợp lệ.', 1;

    UPDATE dbo.STAFF
    SET full_name = TRIM(@full_name), phone = TRIM(@phone)
    WHERE staff_id = @staff_id;

    IF @base_salary IS NOT NULL
        INSERT dbo.SALARY_HISTORY (staff_id, effective_date, base_salary)
            VALUES (@staff_id, @effective_date, @base_salary);

    COMMIT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_TransferStaff
    @staff_id INT,
    @branch_id INT,
    @position NVARCHAR(30),
    @start_date DATE
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRAN;

    DECLARE @old_start DATE, @old_position NVARCHAR(30);

    SELECT @old_start = start_date, @old_position = position
    FROM dbo.WORK_ASSIGNMENT WITH (UPDLOCK, HOLDLOCK)
    WHERE staff_id = @staff_id AND end_date IS NULL;

    IF @old_start IS NULL
        THROW 50004, N'Nhân viên không có phân công hiện tại.', 1;

    IF @start_date <= @old_start OR @start_date > CONVERT(DATE, SYSDATETIME())
        THROW 50001, N'Ngày điều chuyển không hợp lệ.', 1;

    IF @position = N'Quản lý chi nhánh' AND EXISTS (
        SELECT 1
        FROM dbo.WORK_ASSIGNMENT WITH (UPDLOCK, HOLDLOCK)
        WHERE branch_id = @branch_id
          AND position = @position
          AND end_date IS NULL
          AND staff_id <> @staff_id
    )
        THROW 50002, N'Chi nhánh đã có quản lý.', 1;

    IF @old_position = N'HLV' AND EXISTS (
        SELECT 1
        FROM dbo.PT_APPOINTMENT
        WHERE trainer_id = @staff_id
          AND status <> N'Hủy'
          AND appt_date >= @start_date
    )
        THROW 50002, N'HLV còn lịch hẹn từ ngày điều chuyển; hãy xử lý lịch trước.', 1;

    UPDATE dbo.WORK_ASSIGNMENT
    SET end_date = DATEADD(day, -1, @start_date)
    WHERE staff_id = @staff_id AND end_date IS NULL;

    INSERT dbo.WORK_ASSIGNMENT (staff_id, start_date, branch_id, position)
        VALUES (@staff_id, @start_date, @branch_id, @position);

    IF @position = N'HLV' AND NOT EXISTS (
        SELECT 1 FROM dbo.TRAINER WHERE staff_id = @staff_id
    )
        INSERT dbo.TRAINER (staff_id) VALUES (@staff_id);

    COMMIT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_EndStaffAssignment
    @staff_id INT,
    @end_date DATE
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRAN;

    DECLARE @start DATE;

    SELECT @start = start_date
    FROM dbo.WORK_ASSIGNMENT WITH (UPDLOCK, HOLDLOCK)
    WHERE staff_id = @staff_id AND end_date IS NULL;

    IF @start IS NULL
        THROW 50004, N'Nhân viên không có phân công hiện tại.', 1;

    IF @end_date < @start OR @end_date > CONVERT(DATE, SYSDATETIME())
        THROW 50001, N'Ngày nghỉ không hợp lệ.', 1;

    IF EXISTS (
        SELECT 1
        FROM dbo.PT_APPOINTMENT
        WHERE trainer_id = @staff_id
          AND status = N'Đã đặt'
          AND appt_date > @end_date
    )
        THROW 50002, N'HLV còn lịch hẹn sau ngày nghỉ; hãy xử lý lịch trước.', 1;

    UPDATE dbo.WORK_ASSIGNMENT
    SET end_date = @end_date
    WHERE staff_id = @staff_id AND end_date IS NULL;

    COMMIT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_DeleteStaff
    @staff_id INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRAN;

    IF NOT EXISTS (SELECT 1 FROM dbo.STAFF WITH (UPDLOCK) WHERE staff_id = @staff_id)
        THROW 50004, N'Không tìm thấy nhân viên.', 1;

    IF EXISTS (SELECT 1 FROM dbo.INVOICE WHERE staff_id = @staff_id)
       OR EXISTS (SELECT 1 FROM dbo.STOCK_RECEIPT WHERE staff_id = @staff_id)
       OR EXISTS (SELECT 1 FROM dbo.PT_APPOINTMENT WHERE trainer_id = @staff_id)
        THROW 50002, N'Nhân viên đã có giao dịch hoặc lịch hẹn; hãy ghi nhận nghỉ việc.', 1;

    DELETE dbo.TRAINER WHERE staff_id = @staff_id;
    DELETE dbo.SALARY_HISTORY WHERE staff_id = @staff_id;
    DELETE dbo.WORK_ASSIGNMENT WHERE staff_id = @staff_id;
    DELETE dbo.STAFF WHERE staff_id = @staff_id;

    COMMIT;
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
          AND w.branch_id = @branch_id
          AND w.position = N'HLV'
          AND w.start_date <= @appt_date
          AND (w.end_date IS NULL OR w.end_date >= @appt_date)
    )
        THROW 50001, N'HLV không làm việc tại chi nhánh vào ngày này.', 1;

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

CREATE OR ALTER PROCEDURE dbo.usp_CancelPtAppointment
    @appointment_id INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRAN;

    UPDATE dbo.PT_APPOINTMENT
    SET status = N'Hủy'
    WHERE appointment_id = @appointment_id
      AND status = N'Đã đặt'
      AND DATEADD(
          hour, DATEPART(hour, start_time), CONVERT(DATETIME2(0), appt_date)
      ) > SYSDATETIME();

    IF @@ROWCOUNT = 0
        THROW 50002, N'Lịch hẹn không còn có thể hủy.', 1;

    COMMIT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_CompletePtAppointment
    @appointment_id INT,
    @trainer_id INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRAN;

    DECLARE @plan_id INT;

    SELECT @plan_id = member_plan_id
    FROM dbo.PT_APPOINTMENT WITH (UPDLOCK, HOLDLOCK)
    WHERE appointment_id = @appointment_id
      AND trainer_id = @trainer_id
      AND status = N'Đã đặt'
      AND DATEADD(
          hour, DATEPART(hour, start_time) + 1, CONVERT(DATETIME2(0), appt_date)
      ) <= SYSDATETIME();

    IF @plan_id IS NULL
        THROW 50002, N'Lịch hẹn không thể hoàn thành hoặc không thuộc HLV này.', 1;

    UPDATE dbo.MEMBER_PLAN
    SET remaining_sessions = remaining_sessions - 1
    WHERE member_plan_id = @plan_id AND remaining_sessions > 0;

    IF @@ROWCOUNT = 0
        THROW 50002, N'Gói PT không còn buổi.', 1;

    UPDATE dbo.PT_APPOINTMENT
    SET status = N'Đã hoàn thành', completed_at = SYSDATETIME()
    WHERE appointment_id = @appointment_id;

    COMMIT;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_ReviewTrainer
    @appointment_id INT,
    @member_id INT,
    @rating TINYINT,
    @comment NVARCHAR(2000) = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRAN;

    DECLARE @trainer_id INT;

    SELECT @trainer_id = a.trainer_id
    FROM dbo.PT_APPOINTMENT a
    JOIN dbo.MEMBER_PLAN mp ON mp.member_plan_id = a.member_plan_id
    WHERE a.appointment_id = @appointment_id
      AND mp.member_id = @member_id
      AND a.status = N'Đã hoàn thành';

    IF @trainer_id IS NULL OR @rating NOT BETWEEN 1 AND 5
        THROW 50001, N'Chỉ hội viên của buổi đã hoàn thành mới được đánh giá.', 1;

    IF EXISTS (SELECT 1 FROM dbo.TRAINER_REVIEW WHERE appointment_id = @appointment_id)
        THROW 50002, N'Buổi tập đã được đánh giá.', 1;

    INSERT dbo.TRAINER_REVIEW (appointment_id, rating, comment, reviewed_at)
        VALUES (@appointment_id, @rating, NULLIF(TRIM(@comment), N''), SYSDATETIME());

    UPDATE dbo.TRAINER
    SET avg_rating = (
        SELECT AVG(CONVERT(DECIMAL(4, 2), r.rating))
        FROM dbo.TRAINER_REVIEW r
        JOIN dbo.PT_APPOINTMENT a ON a.appointment_id = r.appointment_id
        WHERE a.trainer_id = @trainer_id
    )
    WHERE staff_id = @trainer_id;

    COMMIT;
END;
GO
