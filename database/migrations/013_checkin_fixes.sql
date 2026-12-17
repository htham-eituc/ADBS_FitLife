/*
  Run after 012_future_member_plans.sql, or after 009_checkins.sql when 010-012 are not in
  the repository yet. Safe to rerun: it only replaces a view and two procedures.
  - dbo.usp_GateCheckIn marks a spa ticket as used when it is the plan that opens the gate,
    so one ticket gives one visit.
  - dbo.usp_GateCheckOut lets reception record an exit by member_id at a suspended gate;
    card scans at a suspended gate are still rejected.
  - dbo.vw_MemberSummary returns last_check_in as a local time string, like the other
    check-in times, so evening visits no longer show as the next day. It keeps the
    "Chưa bắt đầu" status for future plans from 012; rerun this file if 012 is rerun.
*/
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET ANSI_NULLS ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET ARITHABORT ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET QUOTED_IDENTIFIER ON;
SET NUMERIC_ROUNDABORT OFF;

IF OBJECT_ID(N'dbo.usp_GateCheckIn', N'P') IS NULL
    THROW 50002, 'Migration 013 requires migration 009.', 1;
GO

CREATE OR ALTER VIEW dbo.vw_MemberSummary
AS
SELECT
    m.member_id,
    m.full_name,
    m.phone,
    m.email,
    m.national_id,
    m.gender,
    CONVERT(CHAR(10), m.dob, 23) AS dob,
    CONVERT(CHAR(10), m.reg_date, 23) AS reg_date,
    m.card_code,
    t.tier_name,
    t.discount_pct,
    COALESCE(ys.spending, 0) AS year_spending,
    COALESCE(ys.points, 0) AS year_points,
    COALESCE(p.plan_count, 0) AS plan_count,
    COALESCE(p.active_plan_count, 0) AS active_plan_count,
    p.active_plan_names,
    CONVERT(CHAR(10), p.next_end_date, 23) AS next_end_date,
    CONVERT(CHAR(19), c.last_check_in, 126) AS last_check_in,
    CASE
        WHEN COALESCE(p.active_plan_count, 0) = 0 AND COALESCE(p.future_plan_count, 0) > 0 THEN N'Chưa bắt đầu'
        WHEN COALESCE(p.active_plan_count, 0) = 0 AND COALESCE(p.plan_count, 0) > 0 THEN N'Hết hạn'
        WHEN COALESCE(p.active_plan_count, 0) = 0 THEN N'Chưa có gói'
        WHEN p.next_end_date < DATEADD(day, 14, CAST(GETDATE() AS DATE)) THEN N'Sắp hết hạn'
        ELSE N'Còn hiệu lực'
    END AS status
FROM dbo.MEMBER m
OUTER APPLY (
    SELECT spending, points
    FROM dbo.MEMBER_YEAR_STAT
    WHERE member_id = m.member_id AND [year] = YEAR(GETDATE())
) ys
CROSS APPLY (
    SELECT TOP (1) tier_name, discount_pct
    FROM dbo.TIER
    WHERE min_annual_spend <= COALESCE(ys.spending, 0)
    ORDER BY min_annual_spend DESC
) t
OUTER APPLY (
    SELECT
        COUNT(*) AS plan_count,
        SUM(CASE WHEN v.status = N'Còn hiệu lực' THEN 1 ELSE 0 END) AS active_plan_count,
        SUM(CASE WHEN v.status = N'Chưa bắt đầu' THEN 1 ELSE 0 END) AS future_plan_count,
        STRING_AGG(CASE WHEN v.status = N'Còn hiệu lực' THEN v.plan_name END, N', ') AS active_plan_names,
        MIN(CASE WHEN v.status = N'Còn hiệu lực' THEN v.end_date END) AS next_end_date
    FROM dbo.vw_MemberPlanStatus v
    WHERE v.member_id = m.member_id
) p
OUTER APPLY (
    SELECT MAX(check_in_time) AS last_check_in
    FROM dbo.CHECKIN
    WHERE member_id = m.member_id
) c;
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
    DECLARE @open_branch_id INT, @open_branch_name NVARCHAR(150), @spa_plan_id INT;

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

        -- A valid plan has started, is not expired or used up, and its service is offered here.
        IF NOT EXISTS (
            SELECT 1
            FROM dbo.vw_MemberPlanStatus AS v
            JOIN dbo.SERVICE_PLAN AS sp ON sp.plan_code = v.plan_code
            JOIN dbo.BRANCH_SERVICE AS bs ON bs.service_id = sp.service_id AND bs.branch_id = @branch_id
            WHERE v.member_id = @member_id
              AND v.status = N'Còn hiệu lực'
              AND v.start_date <= @today
        )
            THROW 50002, N'Không có gói còn hiệu lực hoặc còn lượt dùng được ở chi nhánh này.', 1;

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

        -- A spa ticket is good for one visit. Use it only when no term or PT plan covers the entry.
        IF NOT EXISTS (
            SELECT 1
            FROM dbo.vw_MemberPlanStatus AS v
            JOIN dbo.SERVICE_PLAN AS sp ON sp.plan_code = v.plan_code
            JOIN dbo.BRANCH_SERVICE AS bs ON bs.service_id = sp.service_id AND bs.branch_id = @branch_id
            WHERE v.member_id = @member_id
              AND v.status = N'Còn hiệu lực'
              AND v.start_date <= @today
              AND v.plan_type <> N'Vé Spa'
        )
        BEGIN
            SELECT TOP (1) @spa_plan_id = v.member_plan_id
            FROM dbo.vw_MemberPlanStatus AS v
            JOIN dbo.SERVICE_PLAN AS sp ON sp.plan_code = v.plan_code
            JOIN dbo.BRANCH_SERVICE AS bs ON bs.service_id = sp.service_id AND bs.branch_id = @branch_id
            WHERE v.member_id = @member_id
              AND v.status = N'Còn hiệu lực'
              AND v.start_date <= @today
              AND v.plan_type = N'Vé Spa'
            ORDER BY v.start_date, v.member_plan_id;

            INSERT INTO dbo.SPA_USAGE (member_plan_id, used_at) VALUES (@spa_plan_id, @now);
            UPDATE dbo.MEMBER_PLAN
            SET remaining_sessions = 0, status = N'Đã dùng hết'
            WHERE member_plan_id = @spa_plan_id;
        END;

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;

    SELECT * FROM dbo.vw_CheckinHistory WHERE checkin_id = @checkin_id;
END;
GO

CREATE OR ALTER PROCEDURE dbo.usp_GateCheckOut
    @branch_id INT,
    @gate_no INT,
    @card_code VARCHAR(50) = NULL,
    @member_id INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;

    DECLARE @now DATETIME2(0) = CAST(SYSDATETIME() AS DATETIME2(0));
    DECLARE @message NVARCHAR(2048), @checkin_id INT, @gate_status NVARCHAR(20);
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

    SELECT @gate_status = status FROM dbo.ACCESS_GATE WHERE branch_id = @branch_id AND gate_no = @gate_no;
    IF @gate_status IS NULL
        THROW 50004, N'Không tìm thấy cửa này ở chi nhánh đã chọn.', 1;
    -- Reception (member_id) can still let a member out when the gate is suspended.
    IF @card_code IS NOT NULL AND @gate_status <> N'Hoạt động'
        THROW 50002, N'Cửa đang tạm ngưng.', 1;

    BEGIN TRY
        BEGIN TRANSACTION;

        SELECT @checkin_id = c.checkin_id, @open_branch_id = c.branch_id, @open_branch_name = b.name
        FROM dbo.CHECKIN AS c WITH (UPDLOCK, HOLDLOCK)
        JOIN dbo.BRANCH AS b ON b.branch_id = c.branch_id
        WHERE c.member_id = @member_id AND c.check_out_time IS NULL;

        IF @checkin_id IS NULL
            THROW 50002, N'Hội viên chưa check-in nên không thể check-out.', 1;
        IF @open_branch_id <> @branch_id
        BEGIN
            SET @message = CONCAT(N'Lượt vào đang mở ở ', @open_branch_name, N', hãy check-out tại chi nhánh đó.');
            THROW 50002, @message, 1;
        END;

        UPDATE dbo.CHECKIN
        SET exit_gate_no = @gate_no,
            check_out_time = CASE WHEN @now < check_in_time THEN check_in_time ELSE @now END
        WHERE checkin_id = @checkin_id;

        COMMIT TRANSACTION;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
        THROW;
    END CATCH;

    SELECT * FROM dbo.vw_CheckinHistory WHERE checkin_id = @checkin_id;
END;
GO
