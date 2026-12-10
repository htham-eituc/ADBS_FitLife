/* Sync only the original UI branch labels and nine service packages.
   No generated amenity catalog. Retire numbered legacy packages without deleting history. */
SET NOCOUNT ON;
SET XACT_ABORT ON;
IF DB_NAME()<>N'fitline_hub_test' THROW 50001,'Demo seed only runs in fitline_hub_test.',1;
BEGIN TRY
 BEGIN TRANSACTION;
 DECLARE @branches TABLE(id INT,name NVARCHAR(150));
 INSERT @branches VALUES(1,N'Chi nhánh Quận 1'),(2,N'Chi nhánh Quận 3'),(3,N'Chi nhánh Quận 5'),(4,N'Chi nhánh Quận 7'),(5,N'Chi nhánh Quận 10'),(6,N'Chi nhánh Bình Thạnh'),(7,N'Chi nhánh Phú Nhuận'),(8,N'Chi nhánh Tân Bình'),(9,N'Chi nhánh Gò Vấp'),(10,N'Chi nhánh Thủ Đức');
 UPDATE b SET name=d.name FROM dbo.BRANCH b JOIN @branches d ON d.id=b.branch_id WHERE b.name=CONCAT(N'FitLife chi nhánh ',b.branch_id);
 DECLARE @plans TABLE(n INT PRIMARY KEY,name NVARCHAR(150),service NVARCHAR(30),months INT NULL,sessions INT NULL,price DECIMAL(19,2),status NVARCHAR(20),image NVARCHAR(2048));
 INSERT @plans VALUES
 (1,N'Gym 3 tháng',N'Gym',3,NULL,3000000,N'Đang bán',N'/images/packages/gym.jpg'),
 (2,N'Gym 6 tháng',N'Gym',6,NULL,5500000,N'Đang bán',N'/images/packages/gym.jpg'),
 (3,N'Gym 12 tháng',N'Gym',12,NULL,10000000,N'Đang bán',N'/images/packages/gym.jpg'),
 (4,N'Yoga 3 tháng',N'Yoga',3,NULL,3600000,N'Đang bán',N'/images/packages/yoga1.jpg'),
 (5,N'Yoga 12 tháng',N'Yoga',12,NULL,12000000,N'Ngừng bán',N'/images/packages/yoga1.jpg'),
 (6,N'GroupX 6 tháng',N'GroupX',6,NULL,4800000,N'Đang bán',N'/images/packages/groupx.jpg'),
 (7,N'PT 10 buổi',N'PT',3,10,6000000,N'Đang bán',N'/images/packages/pt.jpg'),
 (8,N'PT 20 buổi',N'PT',6,20,11000000,N'Đang bán',N'/images/packages/pt2.jpg'),
 (9,N'Vé Spa lẻ',N'Spa',NULL,NULL,350000,N'Đang bán',N'/images/packages/spaticket.jpg');
 DECLARE @n INT=1,@name NVARCHAR(150),@service NVARCHAR(30),@sid INT,@months INT,@sessions INT,@price DECIMAL(19,2),@status NVARCHAR(20),@image NVARCHAR(2048),@code VARCHAR(30);
 DECLARE @ids TABLE(code VARCHAR(30));
 WHILE @n<=9
 BEGIN
  SELECT @name=name,@service=service,@months=months,@sessions=sessions,@price=price,@status=status,@image=image FROM @plans WHERE n=@n;
  SET @sid=NULL;
  SELECT @sid=service_id FROM dbo.SERVICE WHERE name=@service;
  IF @sid IS NOT NULL AND NOT EXISTS(SELECT 1 FROM dbo.SERVICE_PLAN WHERE name=@name)
  BEGIN
   DELETE FROM @ids;
   INSERT dbo.SERVICE_PLAN(service_id,name,price,status,image_url) OUTPUT INSERTED.plan_code INTO @ids VALUES(@sid,@name,@price,@status,@image);
   SELECT @code=code FROM @ids;
   IF @service=N'Spa' INSERT dbo.SPA_TICKET(plan_code) VALUES(@code);
   ELSE IF @service=N'PT' INSERT dbo.PT_PLAN(plan_code,duration_months,session_count) VALUES(@code,@months,@sessions);
   ELSE INSERT dbo.TERM_PLAN(plan_code,duration_months) VALUES(@code,@months);
  END;
  SET @n+=1;
 END;
 -- The old seed created ten copies of each package type. Keep linked history,
 -- but remove those unedited fixtures from the selling catalog.
 UPDATE p SET status=N'Ngừng bán'
 FROM dbo.SERVICE_PLAN p JOIN dbo.SERVICE s ON s.service_id=p.service_id
 WHERE (p.plan_code LIKE 'TERM[0-9][0-9]' AND TRY_CONVERT(INT,RIGHT(p.plan_code,2)) BETWEEN 1 AND 10
          AND s.name=N'Gym' AND p.name=CONCAT(N'Gói Gym ',TRY_CONVERT(INT,RIGHT(p.plan_code,2))) AND p.price=300000)
    OR (p.plan_code LIKE 'PT[0-9][0-9]' AND TRY_CONVERT(INT,RIGHT(p.plan_code,2)) BETWEEN 1 AND 10
          AND s.name=N'PT' AND p.name=CONCAT(N'Gói PT ',TRY_CONVERT(INT,RIGHT(p.plan_code,2))) AND p.price=500000)
    OR (p.plan_code LIKE 'SPA[0-9][0-9]' AND TRY_CONVERT(INT,RIGHT(p.plan_code,2)) BETWEEN 1 AND 10
          AND s.name=N'Spa' AND p.name=CONCAT(N'Vé Spa ',TRY_CONVERT(INT,RIGHT(p.plan_code,2))) AND p.price=100000);
 COMMIT TRANSACTION;
END TRY
BEGIN CATCH
 IF XACT_STATE()<>0 ROLLBACK TRANSACTION;
 THROW;
END CATCH;
