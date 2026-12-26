-- S10 | Hội viên lâu chưa quay lại | SAU: thủ tục chỉ trả về đúng người đã 30 ngày chưa quay lại
SET STATISTICS IO, TIME ON;
EXEC dbo.usp_GetInactiveMembers @days = 30;
