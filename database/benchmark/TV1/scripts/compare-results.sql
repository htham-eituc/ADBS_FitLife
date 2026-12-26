/* So kết quả câu cũ với thủ tục mới, chạy trên database đã cài phần TV1. Cột sai_khac phải bằng 0.
   Có thêm 3 lượt đặc biệt (qua đêm, vào ra đúng 0 giờ, quên quét ra); cuối file ROLLBACK nên dữ liệu không đổi. */
SET NOCOUNT ON; SET XACT_ABORT ON; SET STATISTICS IO, TIME OFF;
DROP TABLE IF EXISTS #result;
BEGIN TRANSACTION;  -- bảng tạm cũng mất khi ROLLBACK, nên chạy lại bao nhiêu lần cũng được
CREATE TABLE #result (phep_so NVARCHAR(100), so_dong INT, sai_khac INT);
INSERT dbo.CHECKIN (checkin_id, member_id, branch_id, entry_gate_no, check_in_time, exit_gate_no, check_out_time) VALUES
    (-1, 7501, 1, 1, '2026-11-14 21:00', 1, '2026-11-16 08:30'),
    (-2, 7502, 1, 1, '2026-11-16 00:00', 1, '2026-11-16 00:00'),
    (-3, (SELECT MIN(member_id) FROM dbo.MEMBER m WHERE NOT EXISTS (SELECT 1 FROM dbo.CHECKIN c WHERE c.member_id = m.member_id AND c.check_out_time IS NULL)),
         2, 1, '2026-11-10 09:00', NULL, NULL);

-- S3: đủ 12 chi nhánh, 24 giờ. Bỏ số tổng hợp từ 10/11 rồi tính lại, để có cả 3 lượt vừa thêm.
-- Ngày 16/11 so hai lần: lúc chưa có trong bảng tổng hợp (thủ tục tính từ CHECKIN) và lúc đã có.
DELETE dbo.CHECKIN_HOURLY_STAT WHERE hour_start >= '2026-11-10';
CREATE TABLE #o1 (branch_id INT, branch_name NVARCHAR(150), capacity INT, hour INT, entries INT, inside_at_start INT);
SELECT * INTO #o2 FROM #o1;
DECLARE @d DATE, @i INT, @source NVARCHAR(30);
DECLARE day_list CURSOR LOCAL FAST_FORWARD FOR SELECT i, d FROM (VALUES (1, CONVERT(DATE, '2026-11-16')), (2, '2026-11-16'), (3, '2026-06-01'), (4, '2026-11-01'), (5, CONVERT(DATE, GETDATE()))) AS v(i, d) ORDER BY i;
OPEN day_list; FETCH NEXT FROM day_list INTO @i, @d;
WHILE @@FETCH_STATUS = 0
BEGIN
    IF @i = 2 EXEC dbo.usp_RefreshCheckinHourlyStat;
    SET @source = IIF(EXISTS (SELECT 1 FROM dbo.CHECKIN_HOURLY_STAT WHERE hour_start = @d), N'bảng tổng hợp', N'CHECKIN');
    TRUNCATE TABLE #o1; TRUNCATE TABLE #o2;
    INSERT #o1
    SELECT b.branch_id, b.name, b.capacity, h.hour,
      (SELECT COUNT(*) FROM dbo.CHECKIN c WHERE c.branch_id = b.branch_id AND c.check_in_time < DATEADD(hour, h.hour + 1, CAST(@d AS datetime2))
         AND c.check_in_time >= DATEADD(hour, h.hour, CAST(@d AS datetime2))),
      (SELECT COUNT(*) FROM dbo.CHECKIN c WHERE c.branch_id = b.branch_id AND c.check_in_time <= DATEADD(hour, h.hour, CAST(@d AS datetime2))
         AND (c.check_out_time IS NULL OR c.check_out_time > DATEADD(hour, h.hour, CAST(@d AS datetime2))))
    FROM dbo.BRANCH b CROSS JOIN (VALUES (0),(1),(2),(3),(4),(5),(6),(7),(8),(9),(10),(11),(12),(13),(14),(15),(16),(17),(18),(19),(20),(21),(22),(23)) h(hour);
    INSERT #o2 EXEC dbo.usp_GetOccupancyByHour @date = @d;
    INSERT #result SELECT CONCAT(N'S3 lấp đầy theo giờ, ', @d, N', đọc từ ', @source), (SELECT COUNT(*) FROM #o2),
        (SELECT COUNT(*) FROM (SELECT * FROM #o1 EXCEPT SELECT * FROM #o2) x) + (SELECT COUNT(*) FROM (SELECT * FROM #o2 EXCEPT SELECT * FROM #o1) y);
    FETCH NEXT FROM day_list INTO @i, @d;
END;

-- S6: 6 kiểu lọc mà web có thể gửi
SELECT TOP (0) checkin_id, member_id, full_name, card_code, branch_id, branch_name, entry_gate_no, exit_gate_no, visit_date, check_in_time, check_out_time, minutes, status INTO #h1 FROM dbo.vw_CheckinHistory;
SELECT * INTO #h2 FROM #h1;
DECLARE @name NVARCHAR(100), @b INT, @m INT, @v DATE, @f INT, @t INT, @open BIT, @n INT;
DECLARE filter_list CURSOR LOCAL FAST_FORWARD FOR SELECT * FROM (VALUES
    (N'S6 chi nhánh 1, 16/11, 17-20 giờ', 1, NULL, CONVERT(DATE, '2026-11-16'), 17, 20, NULL, 500),
    (N'S6 mọi chi nhánh, cả ngày 16/11', NULL, NULL, '2026-11-16', NULL, NULL, NULL, 20000),
    (N'S6 lịch sử hội viên 7501', NULL, 7501, NULL, NULL, NULL, NULL, 200),
    (N'S6 đang ở trong chi nhánh 1', 1, NULL, NULL, NULL, NULL, 1, 500),
    (N'S6 chi nhánh 3, mọi ngày, 6-8 giờ', 3, NULL, NULL, 6, 8, NULL, 5000),
    (N'S6 chi nhánh 2, đã ra, 20/11', 2, NULL, '2026-11-20', NULL, NULL, 0, 5000)) AS v(a, b, c, d, e, f, g, h);
OPEN filter_list; FETCH NEXT FROM filter_list INTO @name, @b, @m, @v, @f, @t, @open, @n;
WHILE @@FETCH_STATUS = 0
BEGIN
    TRUNCATE TABLE #h1; TRUNCATE TABLE #h2;
    INSERT #h1 SELECT TOP (@n) * FROM dbo.vw_CheckinHistory
    WHERE (@b IS NULL OR branch_id = @b) AND (@m IS NULL OR member_id = @m) AND (@v IS NULL OR visit_date = CONVERT(CHAR(10), @v, 23))
      AND (@f IS NULL OR DATEPART(hour, check_in_time) >= @f) AND (@t IS NULL OR DATEPART(hour, check_in_time) < @t)
      AND (@open IS NULL OR (@open = 1 AND check_out_time IS NULL) OR (@open = 0 AND check_out_time IS NOT NULL))
    ORDER BY check_in_time DESC, checkin_id DESC;
    INSERT #h2 EXEC dbo.usp_GetCheckins @b, @m, @v, @f, @t, @open, @n;
    UPDATE #h1 SET minutes = 0 WHERE check_out_time IS NULL; UPDATE #h2 SET minutes = 0 WHERE check_out_time IS NULL;  -- còn ở trong thì số phút đang chạy
    INSERT #result SELECT @name, (SELECT COUNT(*) FROM #h2),
        (SELECT COUNT(*) FROM (SELECT * FROM #h1 EXCEPT SELECT * FROM #h2) x) + (SELECT COUNT(*) FROM (SELECT * FROM #h2 EXCEPT SELECT * FROM #h1) y);
    FETCH NEXT FROM filter_list INTO @name, @b, @m, @v, @f, @t, @open, @n;
END;

-- S10: câu cũ lấy hết hội viên, web lọc theo số ngày từ lần tập cuối (hoặc ngày đăng ký)
CREATE TABLE #i1 (member_id INT, full_name NVARCHAR(150), phone VARCHAR(20), reg_date CHAR(10), last_check_in CHAR(19));
SELECT * INTO #i2 FROM #i1;
DECLARE @days INT = 30;
WHILE @days <= 90
BEGIN
    TRUNCATE TABLE #i1; TRUNCATE TABLE #i2;
    INSERT #i1 SELECT member_id, full_name, phone, reg_date, last_check_in FROM dbo.vw_MemberSummary
    WHERE DATEDIFF(DAY, CONVERT(DATE, LEFT(COALESCE(last_check_in, reg_date), 10)), GETDATE()) >= @days;
    INSERT #i2 EXEC dbo.usp_GetInactiveMembers @days = @days;
    INSERT #result SELECT CONCAT(N'S10 chưa quay lại ', @days, N' ngày'), (SELECT COUNT(*) FROM #i2),
        (SELECT COUNT(*) FROM (SELECT * FROM #i1 EXCEPT SELECT * FROM #i2) x) + (SELECT COUNT(*) FROM (SELECT * FROM #i2 EXCEPT SELECT * FROM #i1) y);
    SET @days += 30;
END;
SELECT phep_so, so_dong, sai_khac FROM #result;
ROLLBACK;
