/* Original UI product catalog only, AFTER migration 002. Test database only.
   Replace only untouched numbered fixtures; preserve their IDs and all references.
   User-edited products and existing images are preserved. Safe to run again. */
SET NOCOUNT ON;
SET XACT_ABORT ON;
IF DB_NAME() <> N'fitline_hub_test'
    THROW 50001, 'This demo seed only runs in fitline_hub_test.', 1;
BEGIN TRY
    BEGIN TRANSACTION;
    DECLARE @catalog TABLE (
        legacy_id INT PRIMARY KEY, name NVARCHAR(150), category NVARCHAR(100),
        price DECIMAL(19,2), image_url NVARCHAR(2048)
    );
    INSERT INTO @catalog VALUES
        (1,N'Nước khoáng 500ml',N'Đồ uống',10000,N'/images/products/sp01.png'),
        (2,N'Whey protein 1kg',N'Thực phẩm bổ sung',950000,N'/images/products/sp02.png'),
        (3,N'Khăn tập',N'Phụ kiện',120000,N'/images/products/sp03.png'),
        (4,N'Bình nước 750ml',N'Phụ kiện',150000,N'/images/products/sp04.png'),
        (5,N'Găng tay tập',N'Phụ kiện',250000,N'/images/products/sp05.png'),
        (6,N'Thanh năng lượng',N'Đồ ăn nhẹ',35000,N'/images/products/sp06.png'),
        (7,N'Dây kháng lực',N'Phụ kiện',180000,NULL);

    UPDATE p SET name = c.name, category = c.category, price = c.price,
        status = CASE WHEN c.legacy_id = 7 THEN N'Ngừng bán' ELSE N'Đang bán' END,
        image_url = COALESCE(p.image_url, c.image_url)
    FROM dbo.PRODUCT p JOIN @catalog c ON c.legacy_id = p.product_id
    WHERE p.name = CONCAT(N'Sản phẩm ', p.product_id)
      AND p.category = N'Phụ kiện' AND p.price = 100000
      AND NOT EXISTS (SELECT 1 FROM dbo.PRODUCT other
          WHERE other.name = c.name AND other.product_id <> p.product_id);

    INSERT INTO dbo.PRODUCT (name, category, price, status, image_url)
    SELECT c.name, c.category, c.price, CASE WHEN c.legacy_id = 7 THEN N'Ngừng bán' ELSE N'Đang bán' END, c.image_url
    FROM @catalog c
    WHERE NOT EXISTS (SELECT 1 FROM dbo.PRODUCT p WITH (UPDLOCK, HOLDLOCK) WHERE p.name = c.name);
    -- Retire only unchanged numbered/demo fixtures outside the original UI catalog.
    -- Preserve IDs and history; never overwrite a user-edited name/category/price.
    UPDATE p SET status=N'Ngừng bán'
    FROM dbo.PRODUCT p
    WHERE (p.product_id IN (8,9,10) AND p.name=CONCAT(N'Sản phẩm ',p.product_id) AND p.category=N'Phụ kiện' AND p.price=100000)
       OR (p.product_id=8 AND p.name=N'Khăn tắm' AND p.category=N'Phụ kiện' AND p.price=160000 AND p.image_url=N'/images/products/sp03.png')
       OR (p.product_id=9 AND p.name=N'Bánh protein' AND p.category=N'Đồ ăn nhẹ' AND p.price=45000 AND p.image_url IS NULL)
       OR (p.product_id=10 AND p.name=N'Nước điện giải' AND p.category=N'Đồ uống' AND p.price=20000 AND p.image_url IS NULL);
    -- QT01/QT05: every branch-product pair exists, initially with zero stock.
    INSERT INTO dbo.STOCK (branch_id, product_id, quantity)
    SELECT b.branch_id, p.product_id, 0
    FROM dbo.BRANCH b CROSS JOIN dbo.PRODUCT p
    WHERE NOT EXISTS (
        SELECT 1 FROM dbo.STOCK s WITH (UPDLOCK, HOLDLOCK)
        WHERE s.branch_id = b.branch_id AND s.product_id = p.product_id
    );

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
