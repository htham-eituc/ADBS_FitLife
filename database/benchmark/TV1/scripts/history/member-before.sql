-- S6 | Lịch sử tập của hội viên 7501 | TRƯỚC: câu lệnh đang có trong checkinRepository.js
SET STATISTICS IO, TIME ON;
SELECT TOP (200) * FROM dbo.vw_CheckinHistory
WHERE member_id = 7501
ORDER BY check_in_time DESC, checkin_id DESC;
