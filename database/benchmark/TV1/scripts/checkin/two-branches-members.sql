-- S1 | Phiên B: 100 hội viên lần lượt quét thẻ ở chi nhánh 1 trong lúc chi nhánh 2 còn ghi dở.
-- Lượt nào chờ khóa quá 100 ms thì tính là phải chờ.
SET NOCOUNT ON;
SET LOCK_TIMEOUT 100;
DECLARE @result TABLE (member_id INT, ket_qua NVARCHAR(20));
DECLARE @member INT;
DECLARE members CURSOR LOCAL STATIC FOR
    SELECT TOP (100) m.member_id
    FROM dbo.MEMBER AS m
    WHERE m.member_id NOT IN (42500, 50000)
      AND EXISTS (SELECT 1 FROM dbo.vw_MemberPlanStatus AS v
                  WHERE v.member_id = m.member_id AND v.status = N'Còn hiệu lực'
                    AND v.start_date <= CAST(SYSDATETIME() AS DATE))
      AND NOT EXISTS (SELECT 1 FROM dbo.CHECKIN AS c WITH (NOLOCK)
                      WHERE c.member_id = m.member_id AND c.check_out_time IS NULL)
    ORDER BY HASHBYTES('MD5', CAST(m.member_id AS VARCHAR(10)));  -- thứ tự xáo trộn nhưng cố định
OPEN members;
FETCH members INTO @member;
WHILE @@FETCH_STATUS = 0
BEGIN
    BEGIN TRY
        BEGIN TRANSACTION;
        EXEC dbo.usp_GateCheckIn @branch_id = 1, @gate_no = 1, @member_id = @member;
        ROLLBACK;
        INSERT @result VALUES (@member, N'Qua ngay');
    END TRY
    BEGIN CATCH
        IF @@TRANCOUNT > 0 ROLLBACK;
        IF ERROR_NUMBER() <> 1222 THROW;
        INSERT @result VALUES (@member, N'Phải chờ');
    END CATCH;
    FETCH members INTO @member;
END;
DECLARE @pass INT, @wait INT;
SELECT @pass = SUM(IIF(ket_qua = N'Qua ngay', 1, 0)), @wait = SUM(IIF(ket_qua = N'Phải chờ', 1, 0)) FROM @result;
PRINT CONCAT(DB_NAME(), N': qua ngay ', @pass, N', phải chờ ', @wait);
