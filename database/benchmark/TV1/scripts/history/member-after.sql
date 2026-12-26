-- S6 | Lịch sử tập của hội viên 7501 | SAU: gọi thủ tục mới
SET STATISTICS IO, TIME ON;
EXEC dbo.usp_GetCheckins @member_id = 7501;
