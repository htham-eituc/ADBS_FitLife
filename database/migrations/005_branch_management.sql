/* Branch management. Apply after 001-004. No seed, gate/HR/PT writes or index changes.
   Upgrade older BRANCH_AMENITY tables that stored assignments without quantities.
   Procedures own atomic branch configuration and service-removal checks.
   Branch status is selected directly; gate/HR/PT workflows remain independent. */
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
SET XACT_ABORT ON;
GO
BEGIN TRY
    BEGIN TRANSACTION;
    IF OBJECT_ID('dbo.vw_MemberPlanStatus', 'V') IS NULL
        THROW 50001, 'Migration 005 requires migrations 001-003.', 1;
    IF COL_LENGTH('dbo.BRANCH_AMENITY', 'quantity') IS NULL
    BEGIN
        -- An existing assignment represents at least one amenity. The old schema
        -- did not record counts; review these initial quantities in the catalog.
        ALTER TABLE dbo.BRANCH_AMENITY ADD quantity INT NOT NULL
            CONSTRAINT DF_BRANCH_AMENITY_quantity_upgrade DEFAULT (1) WITH VALUES;
        -- Match fresh migration 001: future inserts must supply their quantity.
        ALTER TABLE dbo.BRANCH_AMENITY DROP CONSTRAINT DF_BRANCH_AMENITY_quantity_upgrade;
    END;
    IF OBJECT_ID('dbo.BranchIdSequence', 'SO') IS NULL
    BEGIN
        DECLARE @next BIGINT, @statement NVARCHAR(MAX);
        SELECT @next = COALESCE(MAX(CONVERT(BIGINT, branch_id)), 0) + 1
        FROM dbo.BRANCH WITH (TABLOCKX, HOLDLOCK);
        IF @next > 2147483647 THROW 50001, 'Branch IDs exhausted.', 1;
        SET @statement = N'CREATE SEQUENCE dbo.BranchIdSequence AS INT START WITH ' + CONVERT(NVARCHAR(20), @next) + N' INCREMENT BY 1 NO CYCLE;';
        EXEC sys.sp_executesql @statement;
        ALTER TABLE dbo.BRANCH ADD CONSTRAINT DF_BRANCH_branch_id DEFAULT (NEXT VALUE FOR dbo.BranchIdSequence) FOR branch_id;
    END;
    COMMIT;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK;
    THROW;
END CATCH;
GO
CREATE OR ALTER PROCEDURE dbo.usp_SetBranchServices
    @branch_id INT,
    @service_ids NVARCHAR(MAX),
    @confirm_removal BIT = 0
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    IF @service_ids IS NULL OR ISJSON(@service_ids) <> 1 OR LEFT(LTRIM(@service_ids), 1) <> '['
        THROW 50001, N'Danh sách dịch vụ không hợp lệ.', 1;
    DECLARE @ids TABLE (id INT PRIMARY KEY);
    IF EXISTS (SELECT 1 FROM OPENJSON(@service_ids) WHERE [type] <> 2 OR TRY_CONVERT(INT, value) IS NULL OR TRY_CONVERT(INT, value) <= 0)
        THROW 50001, N'Mã dịch vụ không hợp lệ.', 1;
    IF EXISTS (SELECT value FROM OPENJSON(@service_ids) GROUP BY value HAVING COUNT(*) > 1)
        THROW 50001, N'Dịch vụ không được lặp lại.', 1;
    INSERT INTO @ids SELECT CONVERT(INT, value) FROM OPENJSON(@service_ids);
    BEGIN TRY
        BEGIN TRANSACTION;
        DECLARE @status NVARCHAR(20);
        SELECT @status = status FROM dbo.BRANCH WITH (UPDLOCK, HOLDLOCK) WHERE branch_id = @branch_id;
        IF @status IS NULL THROW 50004, N'Không tìm thấy chi nhánh.', 1;
        IF EXISTS (SELECT 1 FROM @ids i WHERE NOT EXISTS (SELECT 1 FROM dbo.SERVICE s WITH (HOLDLOCK) WHERE s.service_id=i.id))
            THROW 50001, N'Dịch vụ không tồn tại.', 1;
        DECLARE @removed TABLE (id INT PRIMARY KEY);
        INSERT INTO @removed SELECT service_id FROM dbo.BRANCH_SERVICE WITH (UPDLOCK, HOLDLOCK)
        WHERE branch_id=@branch_id AND service_id NOT IN (SELECT id FROM @ids);
        IF @confirm_removal=0 AND EXISTS (
            SELECT 1 FROM dbo.vw_MemberPlanStatus v
            JOIN dbo.SERVICE_PLAN p ON p.plan_code=v.plan_code
            JOIN @removed r ON r.id=p.service_id WHERE v.status=N'Còn hiệu lực'
        )
            THROW 50006, N'Dịch vụ đang có hội viên sở hữu gói còn hiệu lực. Đọc cảnh báo và xác nhận gỡ dịch vụ trước khi lưu.', 1;
        DELETE bs FROM dbo.BRANCH_SERVICE bs WHERE branch_id=@branch_id AND service_id IN (SELECT id FROM @removed);
        INSERT INTO dbo.BRANCH_SERVICE (branch_id,service_id)
        SELECT @branch_id,i.id FROM @ids i WHERE NOT EXISTS (
            SELECT 1 FROM dbo.BRANCH_SERVICE bs WHERE bs.branch_id=@branch_id AND bs.service_id=i.id
        );
        COMMIT;
    END TRY
    BEGIN CATCH
        IF XACT_STATE() <> 0 ROLLBACK;
        THROW;
    END CATCH;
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
            INSERT INTO dbo.STOCK(branch_id,product_id,quantity) SELECT @branch_id,product_id,0 FROM dbo.PRODUCT;
        COMMIT;
        SELECT @branch_id AS branch_id;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK;
        THROW;
    END CATCH;
END;
GO
CREATE OR ALTER PROCEDURE dbo.usp_DeleteBranch @branch_id INT
AS
BEGIN
    SET NOCOUNT ON;
    SET XACT_ABORT ON;
    BEGIN TRY
        BEGIN TRANSACTION;
        DECLARE @status NVARCHAR(20);
        SELECT @status=status FROM dbo.BRANCH WITH (UPDLOCK,HOLDLOCK) WHERE branch_id=@branch_id;
        IF @status IS NULL THROW 50004,N'Không tìm thấy chi nhánh.',1;
        IF @status<>N'Tạm đóng' THROW 50002,N'Chỉ xóa chi nhánh Tạm đóng chưa phát sinh nghiệp vụ.',1;
        IF EXISTS (SELECT 1 FROM dbo.INVOICE WITH (UPDLOCK,HOLDLOCK) WHERE branch_id=@branch_id)
           OR EXISTS (SELECT 1 FROM dbo.CHECKIN WITH (UPDLOCK,HOLDLOCK) WHERE branch_id=@branch_id)
           OR EXISTS (SELECT 1 FROM dbo.WORK_ASSIGNMENT WITH (UPDLOCK,HOLDLOCK) WHERE branch_id=@branch_id)
           OR EXISTS (SELECT 1 FROM dbo.PT_APPOINTMENT WITH (UPDLOCK,HOLDLOCK) WHERE branch_id=@branch_id)
           OR EXISTS (SELECT 1 FROM dbo.STOCK_RECEIPT WITH (UPDLOCK,HOLDLOCK) WHERE branch_id=@branch_id)
           OR EXISTS (SELECT 1 FROM dbo.ACCESS_GATE WITH (UPDLOCK,HOLDLOCK) WHERE branch_id=@branch_id)
           OR EXISTS (SELECT 1 FROM dbo.STOCK WITH (UPDLOCK,HOLDLOCK) WHERE branch_id=@branch_id AND quantity<>0)
            THROW 50002,N'Chi nhánh đã có lịch sử, nhân sự, cửa hoặc hàng tồn. Giữ dữ liệu và dùng Tạm đóng; không xóa.',1;
        DELETE FROM dbo.BRANCH_PHONE WHERE branch_id=@branch_id;
        DELETE FROM dbo.BRANCH_SERVICE WHERE branch_id=@branch_id;
        DELETE FROM dbo.BRANCH_AMENITY WHERE branch_id=@branch_id;
        DELETE FROM dbo.STOCK WHERE branch_id=@branch_id;
        DELETE FROM dbo.BRANCH WHERE branch_id=@branch_id;
        COMMIT;
    END TRY
    BEGIN CATCH
        IF XACT_STATE()<>0 ROLLBACK;
        THROW;
    END CATCH;
END;
GO
