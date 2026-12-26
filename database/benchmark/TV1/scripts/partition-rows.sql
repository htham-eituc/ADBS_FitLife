-- Số dòng CHECKIN trong từng partition, mỗi partition là một tháng. Chạy trên database "sau".
SELECT p.partition_number AS [partition], CONVERT(CHAR(7), r.value, 126) AS thang, p.rows AS so_dong
FROM sys.partitions AS p
JOIN sys.indexes AS i ON i.object_id = p.object_id AND i.index_id = p.index_id
JOIN sys.partition_functions AS f ON f.name = N'pf_CheckinMonth'
LEFT JOIN sys.partition_range_values AS r ON r.function_id = f.function_id AND r.boundary_id = p.partition_number - 1
WHERE i.object_id = OBJECT_ID(N'dbo.CHECKIN') AND i.name = N'IX_CHECKIN_branch_time' AND p.rows > 0
ORDER BY p.partition_number;
