/* Apply after 010. Reassert the dedicated-manager policy, fill missing managers
   and sales employees with new STAFF
   and WORK_ASSIGNMENT rows; preserve every existing employee/assignment.
   Also create both roles atomically for future new branches. No salary writes. */
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
IF OBJECT_ID('dbo.usp_AssignBranchManager','P') IS NULL
    THROW 50001, 'Migration 011 requires migration 010.', 1;
GO
-- Keep this final policy here too so databases that ran the earlier 010 version
-- receive the dedicated-manager rule when they apply this migration.
CREATE OR ALTER PROCEDURE dbo.usp_AssignBranchManager @branch_id INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF @@TRANCOUNT=0 THROW 50001, N'Gán quản lý phải nằm trong giao dịch tạo chi nhánh.', 1;
    DECLARE @today DATE=CAST(GETDATE() AS DATE), @branch_name NVARCHAR(150), @manager INT;
    SELECT @branch_name=name FROM dbo.BRANCH WITH (UPDLOCK,HOLDLOCK) WHERE branch_id=@branch_id;
    IF @branch_name IS NULL THROW 50004, N'Không tìm thấy chi nhánh.', 1;
    IF EXISTS (SELECT 1 FROM dbo.WORK_ASSIGNMENT WITH (UPDLOCK,HOLDLOCK)
        WHERE branch_id=@branch_id AND position=N'Quản lý chi nhánh'
          AND start_date<=@today AND (end_date IS NULL OR end_date>=@today)) RETURN;

    DECLARE @max_staff BIGINT;
    SELECT @max_staff=COALESCE(MAX(CONVERT(BIGINT,staff_id)),0) FROM dbo.STAFF WITH (TABLOCKX,HOLDLOCK);
    IF @max_staff>=2147483647 THROW 50001, N'Không còn mã nhân viên để tạo quản lý.', 1;
    SET @manager=CONVERT(INT,@max_staff+1);
    DECLARE @phone VARCHAR(20)='000'+RIGHT('0000000000'+CONVERT(VARCHAR(10),@manager),10);
    INSERT dbo.STAFF(staff_id,full_name,phone)
    VALUES(@manager,LEFT(N'Quản lý CN'+CONVERT(NVARCHAR(10),@branch_id)+N' - '+@branch_name,150),@phone);
    INSERT dbo.WORK_ASSIGNMENT(staff_id,start_date,branch_id,end_date,position)
    VALUES(@manager,@today,@branch_id,NULL,N'Quản lý chi nhánh');
END;
GO
CREATE OR ALTER PROCEDURE dbo.usp_EnsureBranchSalesStaff @branch_id INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    -- Called within usp_SaveBranch so STAFF and assignment cannot survive a failed save.
    IF @@TRANCOUNT=0 THROW 50001, N'Tạo nhân viên phải nằm trong giao dịch cập nhật chi nhánh.', 1;
    DECLARE @today DATE=CAST(GETDATE() AS DATE), @branch_name NVARCHAR(150), @manager INT;
    SELECT @branch_name=name FROM dbo.BRANCH WITH (UPDLOCK,HOLDLOCK) WHERE branch_id=@branch_id;
    IF @branch_name IS NULL THROW 50004, N'Không tìm thấy chi nhánh.', 1;
    IF EXISTS (SELECT 1 FROM dbo.WORK_ASSIGNMENT WITH (UPDLOCK,HOLDLOCK)
        WHERE branch_id=@branch_id AND position=N'Nhân viên bán hàng'
          AND start_date<=@today AND (end_date IS NULL OR end_date>=@today)) RETURN;

    -- Create a dedicated sales employee when this branch has none. Existing STAFF rows and their
    -- assignments are never selected, moved or reused.
    DECLARE @max_staff BIGINT;
    SELECT @max_staff=COALESCE(MAX(CONVERT(BIGINT,staff_id)),0) FROM dbo.STAFF WITH (TABLOCKX,HOLDLOCK);
    IF @max_staff>=2147483647 THROW 50001, N'Không còn mã nhân viên để tạo nhân viên bán hàng.', 1;
    SET @manager=CONVERT(INT,@max_staff+1);
    -- 000 prefix denotes a placeholder contact, not a real personal phone.
    DECLARE @phone VARCHAR(20)='000'+RIGHT('0000000000'+CONVERT(VARCHAR(10),@manager),10);
    INSERT dbo.STAFF(staff_id,full_name,phone)
    VALUES(@manager,LEFT(N'Nhân viên bán hàng CN'+CONVERT(NVARCHAR(10),@branch_id)+N' - '+@branch_name,150),@phone);
    INSERT dbo.WORK_ASSIGNMENT(staff_id,start_date,branch_id,end_date,position)
    VALUES(@manager,@today,@branch_id,NULL,N'Nhân viên bán hàng');
END;
GO
CREATE OR ALTER PROCEDURE dbo.usp_SaveBranch
    @payload NVARCHAR(MAX),
    @branch_id INT = NULL
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF ISJSON(@payload)<>1 THROW 50001,N'Dữ liệu chi nhánh không hợp lệ.',1;
    DECLARE @name NVARCHAR(150)=NULLIF(TRIM(JSON_VALUE(@payload,'$.name')),N''),
        @street NVARCHAR(200)=NULLIF(TRIM(JSON_VALUE(@payload,'$.street')),N''),
        @ward NVARCHAR(100)=NULLIF(TRIM(JSON_VALUE(@payload,'$.ward')),N''),
        @city NVARCHAR(100)=NULLIF(TRIM(JSON_VALUE(@payload,'$.city')),N''),
        @open TIME(0)=TRY_CONVERT(TIME(0),JSON_VALUE(@payload,'$.open_time')),
        @close TIME(0)=TRY_CONVERT(TIME(0),JSON_VALUE(@payload,'$.close_time')),
        @capacity INT=TRY_CONVERT(INT,JSON_VALUE(@payload,'$.capacity')),
        @status NVARCHAR(20)=JSON_VALUE(@payload,'$.status'),
        @services NVARCHAR(MAX)=JSON_QUERY(@payload,'$.service_ids'),
        @phones NVARCHAR(MAX)=JSON_QUERY(@payload,'$.phones'),
        @amenities NVARCHAR(MAX)=JSON_QUERY(@payload,'$.amenities'),
        @confirm BIT=CASE WHEN JSON_VALUE(@payload,'$.confirm_service_removal')='true' THEN 1 ELSE 0 END;
    IF @name IS NULL OR @street IS NULL OR @ward IS NULL OR @city IS NULL
       OR @open IS NULL OR @close IS NULL OR @open>=@close OR @capacity IS NULL OR @capacity<=0
       OR @status IS NULL OR @status NOT IN (N'Mở cửa',N'Tạm đóng')
        THROW 50001,N'Thông tin chi nhánh không hợp lệ: kiểm tra địa chỉ, giờ hoạt động, sức chứa và trạng thái.',1;
    IF @services IS NULL OR @phones IS NULL OR @amenities IS NULL
       OR LEFT(LTRIM(@services),1)<>'[' OR LEFT(LTRIM(@phones),1)<>'[' OR LEFT(LTRIM(@amenities),1)<>'['
        THROW 50001,N'Danh sách điện thoại, dịch vụ, tiện ích phải là mảng.',1;
    IF EXISTS (SELECT 1 FROM OPENJSON(@phones) WHERE [type]<>1 OR LEN(value) NOT BETWEEN 9 AND 16 OR value LIKE '%[^+0-9]%')
        THROW 50001,N'Số điện thoại chi nhánh không hợp lệ.',1;
    IF EXISTS (SELECT value FROM OPENJSON(@phones) GROUP BY value HAVING COUNT(*)>1)
        THROW 50001,N'Số điện thoại chi nhánh bị trùng.',1;
    DECLARE @items TABLE (amenity_id INT PRIMARY KEY,quantity INT NOT NULL);
    IF EXISTS (SELECT 1 FROM OPENJSON(@amenities) WITH (amenity_id INT,quantity INT) WHERE amenity_id IS NULL OR amenity_id<=0 OR quantity IS NULL OR quantity<=0)
        THROW 50001,N'Tiện ích và số lượng phải là số nguyên dương.',1;
    INSERT INTO @items SELECT amenity_id,quantity FROM OPENJSON(@amenities) WITH (amenity_id INT,quantity INT);
    BEGIN TRY
        BEGIN TRANSACTION;
        DECLARE @new BIT=CASE WHEN @branch_id IS NULL THEN 1 ELSE 0 END;
        -- Product creation reads BRANCH under SERIALIZABLE; hold a product range
        -- while inserting the branch and its zero-stock pairs. Deadlocks roll back.
        IF @new=1
        BEGIN
            DECLARE @product_count INT;
            SELECT @product_count=COUNT(*) FROM dbo.PRODUCT WITH (TABLOCKX,HOLDLOCK);
            DECLARE @created TABLE (branch_id INT);
            INSERT INTO dbo.BRANCH(name,street,ward,city,open_time,close_time,capacity,status)
            OUTPUT INSERTED.branch_id INTO @created
            VALUES(@name,@street,@ward,@city,@open,@close,@capacity,@status);
            SELECT @branch_id=branch_id FROM @created;
        END
        ELSE
        BEGIN
            IF NOT EXISTS (SELECT 1 FROM dbo.BRANCH WITH (UPDLOCK,HOLDLOCK) WHERE branch_id=@branch_id)
                THROW 50004,N'Không tìm thấy chi nhánh.',1;
        END;
        IF EXISTS (SELECT 1 FROM @items i WHERE NOT EXISTS (SELECT 1 FROM dbo.AMENITY a WITH (HOLDLOCK) WHERE a.amenity_id=i.amenity_id))
            THROW 50001,N'Tiện ích không tồn tại.',1;
        EXEC dbo.usp_SetBranchServices @branch_id,@services,@confirm;
        UPDATE dbo.BRANCH SET name=@name,street=@street,ward=@ward,city=@city,
            open_time=@open,close_time=@close,capacity=@capacity,status=@status WHERE branch_id=@branch_id;
        DELETE FROM dbo.BRANCH_PHONE WHERE branch_id=@branch_id;
        INSERT INTO dbo.BRANCH_PHONE(branch_id,phone) SELECT @branch_id,value FROM OPENJSON(@phones);
        DELETE FROM dbo.BRANCH_AMENITY WHERE branch_id=@branch_id;
        INSERT INTO dbo.BRANCH_AMENITY(branch_id,amenity_id,quantity) SELECT @branch_id,amenity_id,quantity FROM @items;
        IF @new=1
        BEGIN
            INSERT INTO dbo.STOCK(branch_id,product_id,quantity) SELECT @branch_id,product_id,0 FROM dbo.PRODUCT;
            EXEC dbo.usp_AssignBranchManager @branch_id=@branch_id;
            EXEC dbo.usp_EnsureBranchSalesStaff @branch_id=@branch_id;
        END;
        COMMIT;
        SELECT @branch_id AS branch_id;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK;
        THROW;
    END CATCH;
END;
GO
-- Backfill only missing current roles, including temporarily closed branches.
-- Lock branch creation while collecting the set so reruns cannot duplicate staff.
SET XACT_ABORT ON;
BEGIN TRY
    BEGIN TRANSACTION;
    DECLARE @branch_id INT, @today DATE=CAST(GETDATE() AS DATE), @branch_count INT;
    SELECT @branch_count=COUNT(*) FROM dbo.BRANCH WITH (TABLOCKX,HOLDLOCK);
    DECLARE @staff_before INT=(SELECT COUNT(*) FROM dbo.STAFF);
    DECLARE @ids TABLE(branch_id INT PRIMARY KEY);
    INSERT @ids SELECT branch_id FROM dbo.BRANCH;
    WHILE EXISTS(SELECT 1 FROM @ids)
    BEGIN
        SELECT TOP (1) @branch_id=branch_id FROM @ids ORDER BY branch_id;
        EXEC dbo.usp_AssignBranchManager @branch_id=@branch_id;
        EXEC dbo.usp_EnsureBranchSalesStaff @branch_id=@branch_id;
        DELETE FROM @ids WHERE branch_id=@branch_id;
    END;
    DECLARE @created INT=(SELECT COUNT(*) FROM dbo.STAFF)-@staff_before;
    COMMIT;
    SELECT @created AS created_staff_count;
END TRY
BEGIN CATCH
    IF XACT_STATE()<>0 ROLLBACK;
    THROW;
END CATCH;
GO
