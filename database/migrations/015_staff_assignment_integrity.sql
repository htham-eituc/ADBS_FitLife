/* Apply after 014. Existing overlapping history must be resolved separately. */
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET ARITHABORT ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET NUMERIC_ROUNDABORT OFF;
GO

/* Package lookup: S1 benchmark reduced MEMBER_PLAN reads from 386 to 3.
   A same-named but different index is an error, not a successful migration. */
DECLARE @existing_index_id INT = (
    SELECT index_id FROM sys.indexes
    WHERE object_id=OBJECT_ID(N'dbo.MEMBER_PLAN') AND name=N'IX_MEMBER_PLAN_member_start'
);
IF @existing_index_id IS NULL
    CREATE INDEX IX_MEMBER_PLAN_member_start
        ON dbo.MEMBER_PLAN(member_id, start_date)
        INCLUDE(plan_code, status, remaining_sessions);
ELSE IF NOT EXISTS (
    SELECT 1 FROM sys.indexes i
    WHERE i.object_id=OBJECT_ID(N'dbo.MEMBER_PLAN') AND i.index_id=@existing_index_id
      AND i.type=2 AND i.is_unique=0 AND i.is_disabled=0 AND i.has_filter=0
      AND (SELECT COUNT(*) FROM sys.index_columns ic
           WHERE ic.object_id=i.object_id AND ic.index_id=i.index_id) = 5
      AND NOT EXISTS (
          SELECT expected.column_name, expected.key_ordinal, expected.is_included
          FROM (VALUES (N'member_id',1,0),(N'start_date',2,0),
                       (N'plan_code',0,1),(N'status',0,1),(N'remaining_sessions',0,1))
               expected(column_name,key_ordinal,is_included)
          EXCEPT
          SELECT c.name,ic.key_ordinal,CONVERT(INT,ic.is_included_column)
          FROM sys.index_columns ic JOIN sys.columns c
            ON c.object_id=ic.object_id AND c.column_id=ic.column_id
          WHERE ic.object_id=i.object_id AND ic.index_id=i.index_id
            AND ic.is_descending_key=0
      )
)
    THROW 50002, N'Chỉ mục IX_MEMBER_PLAN_member_start hiện có không đúng định nghĩa yêu cầu.', 1;
GO

CREATE OR ALTER TRIGGER dbo.trg_WorkAssignment_NoOverlap
ON dbo.WORK_ASSIGNMENT
AFTER INSERT, UPDATE
AS
BEGIN
    SET NOCOUNT ON;
    IF NOT EXISTS (SELECT 1 FROM inserted) RETURN;

    -- Transaction-owned locks serialize validation for each affected employee.
    -- Take them in ID order for multi-row statements.
    DECLARE @staff_id INT, @result INT, @resource NVARCHAR(255);
    DECLARE affected CURSOR LOCAL FAST_FORWARD FOR
        SELECT DISTINCT staff_id FROM inserted ORDER BY staff_id;
    OPEN affected;
    FETCH NEXT FROM affected INTO @staff_id;
    WHILE @@FETCH_STATUS = 0
    BEGIN
        SET @resource = CONCAT(N'fitlife-assignment-', @staff_id);
        EXEC @result = sys.sp_getapplock @Resource=@resource,
            @LockMode='Exclusive', @LockOwner='Transaction', @LockTimeout=5000;
        IF @result < 0
        BEGIN
            CLOSE affected;
            DEALLOCATE affected;
            THROW 50002, N'Không thể kiểm tra lịch sử phân công; vui lòng thử lại.', 1;
        END;
        FETCH NEXT FROM affected INTO @staff_id;
    END;
    CLOSE affected;
    DEALLOCATE affected;

    IF EXISTS (
        SELECT 1
        FROM (SELECT DISTINCT staff_id FROM inserted) i
        JOIN dbo.WORK_ASSIGNMENT a WITH (UPDLOCK, HOLDLOCK) ON a.staff_id=i.staff_id
        JOIN dbo.WORK_ASSIGNMENT b WITH (UPDLOCK, HOLDLOCK)
          ON b.staff_id=a.staff_id AND b.start_date>a.start_date
         AND (a.end_date IS NULL OR b.start_date<=a.end_date)
    )
        THROW 50002, N'Các giai đoạn phân công của nhân viên không được chồng lấn.', 1;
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
    BEGIN TRY
        BEGIN TRANSACTION;
        DECLARE @old_start DATE, @old_position NVARCHAR(30), @today DATE=CONVERT(DATE,SYSDATETIME());
        SELECT @old_start=start_date, @old_position=position
        FROM dbo.WORK_ASSIGNMENT WITH (UPDLOCK, HOLDLOCK)
        WHERE staff_id=@staff_id AND end_date IS NULL;

        IF @old_start IS NULL
            THROW 50004, N'Nhân viên không có phân công hiện tại.', 1;
        IF @start_date IS NULL OR @start_date<=@old_start OR @start_date>@today
            THROW 50001, N'Ngày điều chuyển không hợp lệ.', 1;
        IF @start_date < DATEFROMPARTS(YEAR(@today),MONTH(@today),1)
            THROW 50002, N'Không được điều chuyển hồi tố vào tháng đã qua.', 1;

        IF @position=N'Quản lý chi nhánh' AND EXISTS (
            SELECT 1 FROM dbo.WORK_ASSIGNMENT WITH (UPDLOCK,HOLDLOCK)
            WHERE branch_id=@branch_id AND position=@position AND end_date IS NULL AND staff_id<>@staff_id
        )
            THROW 50002, N'Chi nhánh đã có quản lý.', 1;

        IF @old_position=N'HLV' AND EXISTS (
            SELECT 1 FROM dbo.PT_APPOINTMENT WITH (UPDLOCK,HOLDLOCK)
            WHERE trainer_id=@staff_id AND status=N'Đã hoàn thành' AND appt_date>=@start_date
        )
            THROW 50002, N'Không thể điều chuyển: có buổi PT đã hoàn thành từ ngày điều chuyển.', 1;

        IF @old_position=N'HLV' AND @position<>N'HLV' AND EXISTS (
            SELECT 1 FROM dbo.PT_APPOINTMENT WITH (UPDLOCK,HOLDLOCK)
            WHERE trainer_id=@staff_id AND status=N'Đã đặt' AND appt_date>=@start_date
        )
            THROW 50002, N'HLV còn lịch đã đặt từ ngày điều chuyển; hãy xử lý lịch trước khi đổi chức vụ.', 1;

        UPDATE dbo.WORK_ASSIGNMENT SET end_date=DATEADD(day,-1,@start_date)
        WHERE staff_id=@staff_id AND end_date IS NULL;
        INSERT dbo.WORK_ASSIGNMENT(staff_id,start_date,branch_id,position)
        VALUES (@staff_id,@start_date,@branch_id,@position);
        IF @position=N'HLV' AND NOT EXISTS (SELECT 1 FROM dbo.TRAINER WHERE staff_id=@staff_id)
            INSERT dbo.TRAINER(staff_id) VALUES (@staff_id);
        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;
END;
GO

-- Hold assignment locks through booking so a concurrent transfer cannot invalidate it.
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
        JOIN dbo.WORK_ASSIGNMENT w WITH (UPDLOCK, HOLDLOCK) ON w.staff_id = t.staff_id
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
