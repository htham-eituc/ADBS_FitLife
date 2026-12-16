/* Apply after 007. Each new branch creates a new, dedicated manager.
   No existing employee is automatically reassigned. No backfill or salary writes. */
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
IF OBJECT_ID('dbo.usp_AssignBranchManager','P') IS NULL
    THROW 50001, 'Migration 008 requires migration 007.', 1;
GO
CREATE OR ALTER PROCEDURE dbo.usp_AssignBranchManager @branch_id INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    -- Called within usp_SaveBranch so STAFF and assignment cannot survive a failed save.
    IF @@TRANCOUNT=0 THROW 50001, N'Gán quản lý phải nằm trong giao dịch tạo chi nhánh.', 1;
    DECLARE @today DATE=CAST(GETDATE() AS DATE), @branch_name NVARCHAR(150), @manager INT;
    SELECT @branch_name=name FROM dbo.BRANCH WITH (UPDLOCK,HOLDLOCK) WHERE branch_id=@branch_id;
    IF @branch_name IS NULL THROW 50004, N'Không tìm thấy chi nhánh.', 1;
    IF EXISTS (SELECT 1 FROM dbo.WORK_ASSIGNMENT WITH (UPDLOCK,HOLDLOCK)
        WHERE branch_id=@branch_id AND position=N'Quản lý chi nhánh'
          AND start_date<=@today AND (end_date IS NULL OR end_date>=@today)) RETURN;

    -- Always create a dedicated manager. Existing STAFF rows and their
    -- assignments are never selected, moved or reused.
    DECLARE @max_staff BIGINT;
    SELECT @max_staff=COALESCE(MAX(CONVERT(BIGINT,staff_id)),0) FROM dbo.STAFF WITH (TABLOCKX,HOLDLOCK);
    IF @max_staff>=2147483647 THROW 50001, N'Không còn mã nhân viên để tạo quản lý.', 1;
    SET @manager=CONVERT(INT,@max_staff+1);
    -- 000 prefix denotes a placeholder contact, not a real personal phone.
    DECLARE @phone VARCHAR(20)='000'+RIGHT('0000000000'+CONVERT(VARCHAR(10),@manager),10);
    INSERT dbo.STAFF(staff_id,full_name,phone)
    VALUES(@manager,LEFT(N'Quản lý CN'+CONVERT(NVARCHAR(10),@branch_id)+N' - '+@branch_name,150),@phone);
    INSERT dbo.WORK_ASSIGNMENT(staff_id,start_date,branch_id,end_date,position)
    VALUES(@manager,@today,@branch_id,NULL,N'Quản lý chi nhánh');
END;
GO
