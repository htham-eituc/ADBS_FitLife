/* TV1 - tối ưu bảng CHECKIN: chia theo tháng, 3 index, 1 bảng tổng hợp theo giờ, 3 thủ tục đọc, sửa 1 view.
   Chạy sau 014 (có 015, 016 hay chưa đều được), chạy lại nhiều lần không sao. Không sửa usp_GateCheckIn. */
SET ANSI_NULLS, QUOTED_IDENTIFIER, ANSI_PADDING, ANSI_WARNINGS, ARITHABORT, CONCAT_NULL_YIELDS_NULL ON;
SET NUMERIC_ROUNDABORT OFF;
SET XACT_ABORT ON;
GO

/* 1. PARTITION: mỗi tháng một phần, chia sẵn từ tháng 6/2026 đến hết năm 2027.
   RANGE RIGHT: 0 giờ ngày 01/07 thuộc về tháng 7. */
IF NOT EXISTS (SELECT 1 FROM sys.partition_functions WHERE name = N'pf_CheckinMonth')
    CREATE PARTITION FUNCTION pf_CheckinMonth (DATETIME2(0)) AS RANGE RIGHT FOR VALUES (
        '2026-06-01', '2026-07-01', '2026-08-01', '2026-09-01', '2026-10-01', '2026-11-01', '2026-12-01',
        '2027-01-01', '2027-02-01', '2027-03-01', '2027-04-01', '2027-05-01', '2027-06-01',
        '2027-07-01', '2027-08-01', '2027-09-01', '2027-10-01', '2027-11-01', '2027-12-01');
IF NOT EXISTS (SELECT 1 FROM sys.partition_schemes WHERE name = N'ps_CheckinMonth')
    CREATE PARTITION SCHEME ps_CheckinMonth AS PARTITION pf_CheckinMonth ALL TO ([PRIMARY]);
GO

/* 2. INDEX.
   IX_CHECKIN_branch_time là clustered index mới, nằm trên partition scheme: trong mỗi tháng, dòng xếp theo
   chi nhánh rồi giờ vào. Khóa chính giữ nguyên cột checkin_id, chỉ đổi thành nonclustered. */
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'dbo.CHECKIN') AND name = N'IX_CHECKIN_branch_time')
BEGIN
    BEGIN TRANSACTION;
    ALTER TABLE dbo.CHECKIN DROP CONSTRAINT PK_CHECKIN;
    CREATE UNIQUE CLUSTERED INDEX IX_CHECKIN_branch_time
        ON dbo.CHECKIN(branch_id, check_in_time, checkin_id) ON ps_CheckinMonth(check_in_time);
    ALTER TABLE dbo.CHECKIN ADD CONSTRAINT PK_CHECKIN PRIMARY KEY NONCLUSTERED (checkin_id) ON [PRIMARY];
    COMMIT;
END;

-- Chỉ chứa người đang ở trong (vài trăm dòng), để usp_GateCheckIn đếm sức chứa.
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'dbo.CHECKIN') AND name = N'IX_CHECKIN_open_branch')
    CREATE INDEX IX_CHECKIN_open_branch ON dbo.CHECKIN(branch_id) INCLUDE (check_out_time)
        WHERE check_out_time IS NULL ON [PRIMARY];

-- Lịch sử một hội viên và lần tập gần nhất.
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE object_id = OBJECT_ID(N'dbo.CHECKIN') AND name = N'IX_CHECKIN_member_time')
    CREATE INDEX IX_CHECKIN_member_time ON dbo.CHECKIN(member_id, check_in_time DESC) ON [PRIMARY];
GO

/* 3. BẢNG TỔNG HỢP cho S3: mỗi giờ của mỗi chi nhánh một dòng, tính sẵn từ CHECKIN.
   Chỉ lưu những ngày đã qua. Quét ra luôn ghi giờ hiện tại, nên số của ngày đã qua không đổi nữa. */
IF OBJECT_ID(N'dbo.CHECKIN_HOURLY_STAT', N'U') IS NULL
    CREATE TABLE dbo.CHECKIN_HOURLY_STAT (
        hour_start DATETIME2(0) NOT NULL,
        branch_id INT NOT NULL,
        entries INT NOT NULL,          -- số lượt vào trong giờ đó
        inside_at_start INT NOT NULL,  -- số người đang ở trong lúc đầu giờ
        CONSTRAINT PK_CHECKIN_HOURLY_STAT PRIMARY KEY CLUSTERED (hour_start, branch_id),
        CONSTRAINT FK_CHECKIN_HOURLY_STAT_BRANCH FOREIGN KEY (branch_id) REFERENCES dbo.BRANCH(branch_id) ON DELETE CASCADE);
GO

/* 4. THỦ TỤC. */
-- S3: lượt vào và số người đang ở trong theo từng giờ của một ngày.
-- Ngày đã có trong bảng tổng hợp thì đọc ra luôn. Ngày chưa có (như hôm nay) thì tính từ CHECKIN:
-- lấy một lần các lượt có mặt trong ngày rồi mới chia ra 24 giờ, thay vì dò lại cả lịch sử cho từng giờ.
CREATE OR ALTER PROCEDURE dbo.usp_GetOccupancyByHour
    @date DATE = NULL,      -- NULL = hôm nay
    @branch_id INT = NULL   -- NULL = mọi chi nhánh
AS
BEGIN
    SET NOCOUNT ON;
    SET @date = ISNULL(@date, CONVERT(DATE, GETDATE()));
    DECLARE @from DATETIME2(0) = @date, @to DATETIME2(0) = DATEADD(DAY, 1, @date);

    IF EXISTS (SELECT 1 FROM dbo.CHECKIN_HOURLY_STAT WHERE hour_start = @from)
    BEGIN
        SELECT b.branch_id, b.name AS branch_name, b.capacity, h.hour,
            ISNULL(s.entries, 0) AS entries, ISNULL(s.inside_at_start, 0) AS inside_at_start
        FROM dbo.BRANCH AS b
        CROSS JOIN (VALUES (0),(1),(2),(3),(4),(5),(6),(7),(8),(9),(10),(11),(12),(13),(14),(15),(16),(17),(18),(19),(20),(21),(22),(23)) AS h(hour)
        LEFT JOIN (
            SELECT branch_id, DATEPART(HOUR, hour_start) AS hour, entries, inside_at_start
            FROM dbo.CHECKIN_HOURLY_STAT WHERE hour_start >= @from AND hour_start < @to
        ) AS s ON s.branch_id = b.branch_id AND s.hour = h.hour
        WHERE @branch_id IS NULL OR b.branch_id = @branch_id
        ORDER BY b.branch_id, h.hour;
        RETURN;
    END;

    SELECT branch_id, check_in_time, check_out_time
    INTO #visit
    FROM dbo.CHECKIN
    WHERE check_in_time < @to AND (check_out_time >= @from OR check_out_time IS NULL)
      AND (@branch_id IS NULL OR branch_id = @branch_id)
    OPTION (RECOMPILE);

    SELECT b.branch_id, b.name AS branch_name, b.capacity, h.hour,
        SUM(CASE WHEN v.check_in_time >= t.hour_start THEN 1 ELSE 0 END) AS entries,
        SUM(CASE WHEN v.check_in_time <= t.hour_start AND (v.check_out_time > t.hour_start OR v.check_out_time IS NULL) THEN 1 ELSE 0 END) AS inside_at_start
    FROM dbo.BRANCH AS b
    CROSS JOIN (VALUES (0),(1),(2),(3),(4),(5),(6),(7),(8),(9),(10),(11),(12),(13),(14),(15),(16),(17),(18),(19),(20),(21),(22),(23)) AS h(hour)
    CROSS APPLY (SELECT DATEADD(HOUR, h.hour, @from) AS hour_start) AS t
    LEFT JOIN #visit AS v ON v.branch_id = b.branch_id AND v.check_in_time < DATEADD(HOUR, 1, t.hour_start)
    WHERE @branch_id IS NULL OR b.branch_id = @branch_id
    GROUP BY b.branch_id, b.name, b.capacity, h.hour
    ORDER BY b.branch_id, h.hour;
END;
GO

-- Tính tiếp những ngày đã qua mà bảng tổng hợp chưa có. Mỗi đêm chạy một lần; lỡ đêm nào thì lần sau tự tính bù.
CREATE OR ALTER PROCEDURE dbo.usp_RefreshCheckinHourlyStat
AS
BEGIN
    SET NOCOUNT ON; SET XACT_ABORT ON;
    DECLARE @day DATE = DATEADD(DAY, 1, (SELECT MAX(hour_start) FROM dbo.CHECKIN_HOURLY_STAT));
    IF @day IS NULL SET @day = (SELECT MIN(check_in_time) FROM dbo.CHECKIN);  -- lần đầu: bắt đầu từ lượt check-in đầu tiên
    DECLARE @stat TABLE (branch_id INT, branch_name NVARCHAR(150), capacity INT, hour INT, entries INT, inside_at_start INT);

    WHILE @day < CONVERT(DATE, GETDATE())
    BEGIN
        DELETE @stat;
        INSERT @stat EXEC dbo.usp_GetOccupancyByHour @date = @day;  -- ngày này chưa có trong bảng nên thủ tục tính từ CHECKIN
        INSERT dbo.CHECKIN_HOURLY_STAT (hour_start, branch_id, entries, inside_at_start)
        SELECT DATEADD(HOUR, hour, CONVERT(DATETIME2(0), @day)), branch_id, entries, inside_at_start FROM @stat;
        SET @day = DATEADD(DAY, 1, @day);
    END;
END;
GO

-- S6: danh sách check-in, lọc theo chi nhánh, hội viên, ngày, khung giờ, đang ở trong. Tham số nào NULL thì bỏ qua.
-- Lấy đủ @limit lượt trước rồi mới ghép tên hội viên. RECOMPILE để SQL Server chọn index theo đúng tham số được truyền.
CREATE OR ALTER PROCEDURE dbo.usp_GetCheckins
    @branch_id INT = NULL,
    @member_id INT = NULL,
    @visit_date DATE = NULL,
    @from_hour INT = NULL,
    @to_hour INT = NULL,
    @is_open BIT = NULL,
    @limit INT = 200
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @from DATETIME2(0) = DATEADD(HOUR, ISNULL(@from_hour, 0), CAST(@visit_date AS DATETIME2(0))),
            @to DATETIME2(0) = DATEADD(HOUR, ISNULL(@to_hour, 24), CAST(@visit_date AS DATETIME2(0)));

    SELECT c.checkin_id, c.member_id, m.full_name, m.card_code, c.branch_id, b.name AS branch_name,
        c.entry_gate_no, c.exit_gate_no,
        CONVERT(CHAR(10), c.check_in_time, 23) AS visit_date,
        CONVERT(CHAR(19), c.check_in_time, 126) AS check_in_time,
        CONVERT(CHAR(19), c.check_out_time, 126) AS check_out_time,
        DATEDIFF(MINUTE, c.check_in_time, COALESCE(c.check_out_time, SYSDATETIME())) AS minutes,
        CASE WHEN c.check_out_time IS NULL THEN N'Đang trong chi nhánh' ELSE N'Đã check-out' END AS status
    FROM (
        SELECT TOP (@limit) checkin_id, member_id, branch_id, entry_gate_no, exit_gate_no, check_in_time, check_out_time
        FROM dbo.CHECKIN
        WHERE (@branch_id IS NULL OR branch_id = @branch_id)
          AND (@member_id IS NULL OR member_id = @member_id)
          AND (@from IS NULL OR check_in_time >= @from)
          AND (@to IS NULL OR check_in_time < @to)
          AND (@visit_date IS NOT NULL OR @from_hour IS NULL OR DATEPART(HOUR, check_in_time) >= @from_hour)
          AND (@visit_date IS NOT NULL OR @to_hour IS NULL OR DATEPART(HOUR, check_in_time) < @to_hour)
          AND (@is_open IS NULL OR (@is_open = 1 AND check_out_time IS NULL) OR (@is_open = 0 AND check_out_time IS NOT NULL))
        ORDER BY check_in_time DESC, checkin_id DESC
    ) AS c
    JOIN dbo.MEMBER AS m ON m.member_id = c.member_id
    JOIN dbo.BRANCH AS b ON b.branch_id = c.branch_id
    ORDER BY c.check_in_time DESC, c.checkin_id DESC
    OPTION (RECOMPILE);
END;
GO

-- S10: hội viên đã @days ngày trở lên chưa quay lại; chưa tập lần nào thì tính từ ngày đăng ký.
CREATE OR ALTER PROCEDURE dbo.usp_GetInactiveMembers
    @days INT = 30
AS
BEGIN
    SET NOCOUNT ON;
    DECLARE @today DATE = CONVERT(DATE, GETDATE());

    SELECT m.member_id, m.full_name, m.phone, CONVERT(CHAR(10), m.reg_date, 23) AS reg_date,
        CONVERT(CHAR(19), c.last_check_in, 126) AS last_check_in
    FROM dbo.MEMBER AS m
    OUTER APPLY (SELECT MAX(check_in_time) AS last_check_in FROM dbo.CHECKIN WHERE member_id = m.member_id) AS c
    WHERE COALESCE(c.last_check_in, m.reg_date) < DATEADD(DAY, 1 - @days, @today)
    ORDER BY m.member_id DESC;
END;
GO

/* 5. VIEW danh sách cửa của file 009: nội dung giữ nguyên, chỉ thêm FORCESEEK.
   Bảng giờ xếp theo chi nhánh, nếu để SQL Server tự quét từ đầu để xem cửa đã có ai đi qua chưa
   thì chi nhánh cuối phải đọc qua hết các chi nhánh trước. Tìm thẳng theo chi nhánh thì gặp ngay. */
CREATE OR ALTER VIEW dbo.vw_AccessGateSummary
AS
SELECT g.branch_id, b.name AS branch_name, g.gate_no, g.status, g.description,
    (SELECT COUNT(*) FROM dbo.CHECKIN AS c
     WHERE c.branch_id = g.branch_id AND c.entry_gate_no = g.gate_no
       AND CAST(c.check_in_time AS DATE) = CAST(GETDATE() AS DATE)) AS entries_today,
    CAST(CASE WHEN EXISTS (
        SELECT 1 FROM dbo.CHECKIN AS c WITH (FORCESEEK)
        WHERE c.branch_id = g.branch_id AND (c.entry_gate_no = g.gate_no OR c.exit_gate_no = g.gate_no)
    ) THEN 1 ELSE 0 END AS BIT) AS has_visits
FROM dbo.ACCESS_GATE AS g
JOIN dbo.BRANCH AS b ON b.branch_id = g.branch_id;
GO

/* 6. Tính sẵn các ngày đã có trong CHECKIN. */
EXEC dbo.usp_RefreshCheckinHourlyStat;
GO
