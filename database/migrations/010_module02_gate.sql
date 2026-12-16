/* Module 02: actual gate scans, gate configuration, visit history and Spa use.
   Apply after 001-009. Time is always the SQL Server clock; no client override. */
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET NOCOUNT ON;
SET XACT_ABORT ON;
BEGIN TRY
 BEGIN TRAN;
 IF OBJECT_ID('dbo.CheckinIdSequence','SO') IS NULL
 BEGIN
  DECLARE @next BIGINT,@ddl NVARCHAR(MAX);
  SELECT @next=COALESCE(MAX(CONVERT(BIGINT,checkin_id)),0)+1 FROM dbo.CHECKIN WITH(TABLOCKX,HOLDLOCK);
  IF @next>2147483647 THROW 50001,'CHECKIN IDs exhausted.',1;
  SET @ddl=N'CREATE SEQUENCE dbo.CheckinIdSequence AS INT START WITH '+CONVERT(NVARCHAR(20),@next)+N' INCREMENT BY 1 NO CYCLE;';
  EXEC sys.sp_executesql @ddl;
 END;
 IF NOT EXISTS(SELECT 1 FROM sys.default_constraints WHERE parent_object_id=OBJECT_ID('dbo.CHECKIN') AND parent_column_id=COLUMNPROPERTY(OBJECT_ID('dbo.CHECKIN'),'checkin_id','ColumnId'))
  ALTER TABLE dbo.CHECKIN ADD CONSTRAINT DF_CHECKIN_id DEFAULT(NEXT VALUE FOR dbo.CheckinIdSequence) FOR checkin_id;
 COMMIT;
END TRY
BEGIN CATCH
 IF XACT_STATE()<>0 ROLLBACK;
 THROW;
END CATCH;
GO
CREATE OR ALTER PROCEDURE dbo.usp_GetGateContext @branch_id INT
AS
BEGIN
 SET NOCOUNT ON;
 IF NOT EXISTS(SELECT 1 FROM dbo.BRANCH WHERE branch_id=@branch_id) THROW 50004,N'Không tìm thấy chi nhánh.',1;
 SELECT b.branch_id,b.name,b.capacity,b.status,
  CONVERT(CHAR(8),b.open_time,108) AS open_time,CONVERT(CHAR(8),b.close_time,108) AS close_time,
  (SELECT COUNT(*) FROM dbo.CHECKIN c WHERE c.branch_id=b.branch_id AND c.check_out_time IS NULL) AS present_count,
  (SELECT COUNT(*) FROM dbo.CHECKIN c WHERE c.branch_id=b.branch_id AND c.check_in_time>=CAST(GETDATE() AS DATE) AND c.check_in_time<DATEADD(day,1,CAST(GETDATE() AS DATE))) AS today_count,
  CONVERT(VARCHAR(19),SYSDATETIME(),126) AS server_time
 FROM dbo.BRANCH b WHERE b.branch_id=@branch_id;
 SELECT gate_no FROM dbo.ACCESS_GATE WHERE branch_id=@branch_id ORDER BY gate_no;
END;
GO
CREATE OR ALTER PROCEDURE dbo.usp_ListCheckins @branch_id INT=NULL,@member_id INT=NULL
AS
BEGIN
 SET NOCOUNT ON;
 IF @branch_id IS NULL AND @member_id IS NULL THROW 50001,N'Chọn chi nhánh hoặc hội viên để xem lượt ra vào.',1;
 SELECT TOP(200) c.checkin_id,c.member_id,m.full_name,m.card_code,c.branch_id,b.name AS branch_name,
  c.entry_gate_no,c.exit_gate_no,CONVERT(VARCHAR(19),c.check_in_time,126) AS check_in_time,
  CONVERT(VARCHAR(19),c.check_out_time,126) AS check_out_time
 FROM dbo.CHECKIN c JOIN dbo.MEMBER m ON m.member_id=c.member_id JOIN dbo.BRANCH b ON b.branch_id=c.branch_id
 WHERE (@branch_id IS NULL OR c.branch_id=@branch_id) AND (@member_id IS NULL OR c.member_id=@member_id)
 ORDER BY c.check_in_time DESC,c.checkin_id DESC;
END;
GO
CREATE OR ALTER PROCEDURE dbo.usp_SaveAccessGate @branch_id INT,@gate_no INT,@remove BIT=0
AS
BEGIN
 SET NOCOUNT ON; SET XACT_ABORT ON;
 IF @gate_no<=0 THROW 50001,N'Số cửa phải là số nguyên dương.',1;
 BEGIN TRY
  BEGIN TRAN;
  IF NOT EXISTS(SELECT 1 FROM dbo.BRANCH WITH(UPDLOCK,HOLDLOCK) WHERE branch_id=@branch_id) THROW 50004,N'Không tìm thấy chi nhánh.',1;
  IF @remove=1
  BEGIN
   IF EXISTS(SELECT 1 FROM dbo.CHECKIN WHERE branch_id=@branch_id AND (entry_gate_no=@gate_no OR exit_gate_no=@gate_no)) THROW 50002,N'Cửa đã có lịch sử ra vào, không thể xóa.',1;
   IF (SELECT COUNT(*) FROM dbo.ACCESS_GATE WHERE branch_id=@branch_id)<=1 AND EXISTS(SELECT 1 FROM dbo.BRANCH WHERE branch_id=@branch_id AND status=N'Mở cửa') THROW 50002,N'Không thể xóa cửa cuối cùng của chi nhánh đang mở.',1;
   DELETE FROM dbo.ACCESS_GATE WHERE branch_id=@branch_id AND gate_no=@gate_no;
   IF @@ROWCOUNT=0 THROW 50004,N'Không tìm thấy cửa.',1;
  END
  ELSE
  BEGIN
   IF EXISTS(SELECT 1 FROM dbo.ACCESS_GATE WHERE branch_id=@branch_id AND gate_no=@gate_no) THROW 50002,N'Số cửa đã tồn tại tại chi nhánh.',1;
   INSERT dbo.ACCESS_GATE(branch_id,gate_no) VALUES(@branch_id,@gate_no);
  END;
  COMMIT;
 END TRY
 BEGIN CATCH
  IF XACT_STATE()<>0 ROLLBACK;
  THROW;
 END CATCH;
END;
GO
CREATE OR ALTER PROCEDURE dbo.usp_ScanGate @branch_id INT,@gate_no INT,@card_code VARCHAR(50),@direction VARCHAR(3)
AS
BEGIN
 SET NOCOUNT ON; SET XACT_ABORT ON;
 IF @direction NOT IN ('in','out') THROW 50001,N'Thao tác quét không hợp lệ.',1;
 DECLARE @now DATETIME2(0),@today DATE,@member INT,@checkin INT,
  @status NVARCHAR(20),@open TIME(0),@close TIME(0),@capacity INT;
 BEGIN TRY
  BEGIN TRAN;
  -- One branch lock serializes changes to occupancy; the member lock protects
  -- the one-open-visit rule even when requests target different branches.
  SELECT @status=status,@open=open_time,@close=close_time,@capacity=capacity FROM dbo.BRANCH WITH(UPDLOCK,HOLDLOCK) WHERE branch_id=@branch_id;
  IF @status IS NULL THROW 50004,N'Không tìm thấy chi nhánh.',1;
  IF NOT EXISTS(SELECT 1 FROM dbo.ACCESS_GATE WITH(HOLDLOCK) WHERE branch_id=@branch_id AND gate_no=@gate_no) THROW 50004,N'Cửa không thuộc chi nhánh đã chọn.',1;
  SELECT @member=member_id FROM dbo.MEMBER WITH(UPDLOCK,HOLDLOCK) WHERE card_code=TRIM(@card_code);
  IF @member IS NULL THROW 50004,N'Không tìm thấy thẻ/QR hội viên.',1;
  SET @now=SYSDATETIME(); SET @today=CAST(@now AS DATE);
  SELECT @checkin=checkin_id FROM dbo.CHECKIN WITH(UPDLOCK,HOLDLOCK) WHERE member_id=@member AND check_out_time IS NULL;
  IF @direction='out'
  BEGIN
   IF @checkin IS NULL THROW 50002,N'Hội viên chưa có lượt vào đang mở.',1;
   IF NOT EXISTS(SELECT 1 FROM dbo.CHECKIN WHERE checkin_id=@checkin AND branch_id=@branch_id) THROW 50002,N'Phải quét ra tại cùng chi nhánh đã vào.',1;
   IF EXISTS(SELECT 1 FROM dbo.CHECKIN WHERE checkin_id=@checkin AND check_in_time>@now) THROW 50002,N'Giờ ra không được trước giờ vào.',1;
   UPDATE dbo.CHECKIN SET exit_gate_no=@gate_no,check_out_time=@now WHERE checkin_id=@checkin;
  END
  ELSE
  BEGIN
   IF @status<>N'Mở cửa' THROW 50002,N'Chi nhánh đang tạm đóng, không thể quét vào.',1;
   IF CAST(@now AS TIME)<@open OR CAST(@now AS TIME)>=@close THROW 50002,N'Đang ngoài giờ hoạt động của chi nhánh.',1;
   IF @checkin IS NOT NULL THROW 50002,N'Hội viên đang có lượt vào chưa check-out trên hệ thống.',1;
   IF (SELECT COUNT(*) FROM dbo.CHECKIN WITH(UPDLOCK,HOLDLOCK) WHERE branch_id=@branch_id AND check_out_time IS NULL)>=@capacity THROW 50002,N'Chi nhánh đã đầy sức chứa.',1;
   IF NOT EXISTS(
    SELECT 1 FROM dbo.MEMBER_PLAN mp WITH(UPDLOCK,HOLDLOCK)
    LEFT JOIN dbo.TERM_PLAN t ON t.plan_code=mp.plan_code LEFT JOIN dbo.PT_PLAN p ON p.plan_code=mp.plan_code
    LEFT JOIN dbo.SPA_TICKET s ON s.plan_code=mp.plan_code
    WHERE mp.member_id=@member AND mp.status=N'Còn hiệu lực' AND mp.start_date<=@today AND (
     (t.plan_code IS NOT NULL AND @today<DATEADD(month,t.duration_months,mp.start_date)) OR
     (p.plan_code IS NOT NULL AND mp.remaining_sessions>0 AND @today<DATEADD(month,p.duration_months,mp.start_date)) OR
     (s.plan_code IS NOT NULL AND mp.remaining_sessions=1 AND NOT EXISTS(SELECT 1 FROM dbo.SPA_USAGE u WITH(HOLDLOCK) WHERE u.member_plan_id=mp.member_plan_id))
    )
   ) THROW 50002,N'Không có gói đủ điều kiện: kiểm tra ngày bắt đầu, hạn dùng và số lượt/buổi.',1;
   DECLARE @ids TABLE(id INT);
   INSERT dbo.CHECKIN(member_id,branch_id,entry_gate_no,check_in_time) OUTPUT INSERTED.checkin_id INTO @ids VALUES(@member,@branch_id,@gate_no,@now);
   SELECT @checkin=id FROM @ids;
  END;
  COMMIT;
  SELECT c.checkin_id,c.member_id,m.full_name,m.card_code,c.branch_id,b.name AS branch_name,c.entry_gate_no,c.exit_gate_no,
   CONVERT(VARCHAR(19),c.check_in_time,126) AS check_in_time,CONVERT(VARCHAR(19),c.check_out_time,126) AS check_out_time
  FROM dbo.CHECKIN c JOIN dbo.MEMBER m ON m.member_id=c.member_id JOIN dbo.BRANCH b ON b.branch_id=c.branch_id WHERE c.checkin_id=@checkin;
 END TRY
 BEGIN CATCH
  IF XACT_STATE()<>0 ROLLBACK;
  THROW;
 END CATCH;
END;
GO
CREATE OR ALTER PROCEDURE dbo.usp_UseSpaTicket @member_id INT,@member_plan_id INT
AS
BEGIN
 SET NOCOUNT ON; SET XACT_ABORT ON;
 BEGIN TRY
  BEGIN TRAN;
  IF NOT EXISTS(SELECT 1 FROM dbo.MEMBER WITH(UPDLOCK,HOLDLOCK) WHERE member_id=@member_id) THROW 50004,N'Không tìm thấy hội viên.',1;
  IF NOT EXISTS(SELECT 1 FROM dbo.MEMBER_PLAN mp WITH(UPDLOCK,HOLDLOCK) JOIN dbo.SPA_TICKET s ON s.plan_code=mp.plan_code WHERE mp.member_plan_id=@member_plan_id AND mp.member_id=@member_id) THROW 50004,N'Vé Spa không thuộc hội viên này.',1;
  IF NOT EXISTS(SELECT 1 FROM dbo.MEMBER_PLAN WHERE member_plan_id=@member_plan_id AND remaining_sessions=1 AND status=N'Còn hiệu lực' AND start_date<=CAST(GETDATE() AS DATE))
   OR EXISTS(SELECT 1 FROM dbo.SPA_USAGE WITH(UPDLOCK,HOLDLOCK) WHERE member_plan_id=@member_plan_id) THROW 50002,N'Vé Spa chưa có hiệu lực hoặc đã sử dụng hết lượt.',1;
  INSERT dbo.SPA_USAGE(member_plan_id,used_at) VALUES(@member_plan_id,SYSDATETIME());
  UPDATE dbo.MEMBER_PLAN SET remaining_sessions=0,status=N'Đã dùng hết' WHERE member_plan_id=@member_plan_id;
  COMMIT;
  SELECT @member_plan_id AS member_plan_id,0 AS remaining_sessions,N'Đã dùng hết' AS status;
 END TRY
 BEGIN CATCH
  IF XACT_STATE()<>0 ROLLBACK;
  THROW;
 END CATCH;
END;
GO
