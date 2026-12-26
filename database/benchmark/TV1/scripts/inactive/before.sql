-- S10 | Hội viên lâu chưa quay lại | TRƯỚC: web tải toàn bộ hội viên rồi tự lọc 30 ngày
SET STATISTICS IO, TIME ON;
SELECT * FROM dbo.vw_MemberSummary ORDER BY member_id DESC;
