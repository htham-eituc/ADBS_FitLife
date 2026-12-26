-- S3 | Tỷ lệ lấp đầy theo giờ, ngày 16/11/2026 | TRƯỚC: câu lệnh đang có trong reportRepository.js
SET STATISTICS IO, TIME ON;
DECLARE @branch INT = NULL;  -- NULL = cả 12 chi nhánh
DECLARE @date DATE = '2026-11-16';
SELECT b.branch_id, b.name AS branch_name, b.capacity, h.hour,
  (SELECT COUNT(*) FROM dbo.CHECKIN c WHERE c.branch_id = b.branch_id
     AND c.check_in_time < DATEADD(hour, h.hour + 1, CAST(@date AS datetime2))
     AND c.check_in_time >= DATEADD(hour, h.hour, CAST(@date AS datetime2))) AS entries,
  (SELECT COUNT(*) FROM dbo.CHECKIN c WHERE c.branch_id = b.branch_id
     AND c.check_in_time <= DATEADD(hour, h.hour, CAST(@date AS datetime2))
     AND (c.check_out_time IS NULL OR c.check_out_time > DATEADD(hour, h.hour, CAST(@date AS datetime2)))) AS inside_at_start
FROM dbo.BRANCH b
CROSS JOIN (VALUES (0),(1),(2),(3),(4),(5),(6),(7),(8),(9),(10),(11),(12),(13),(14),(15),(16),(17),(18),(19),(20),(21),(22),(23)) h(hour)
WHERE @branch IS NULL OR b.branch_id = @branch
ORDER BY b.branch_id, h.hour;
