/* Seed only: four landing-page demo products based on 002_products.sql.
   Requires the existing schema through migration 002; seed 002 is optional.
   Run in SSMS against fitline_hub_test. No schema or application changes.

   Home shows the four highest-ID products with status 'Đang bán'. This seed
   creates separate '(Landing demo)' products so existing products, IDs, prices,
   images, statuses, stock quantities and transaction history remain unchanged.
   Missing stock pairs for these four products start at zero, not saleable stock.
   Receive stock through Sales / Nhập hàng to make them purchasable.

   Reruns reuse matching demo names, with no updates or duplicate inserts.
   If those records have been edited or newer active products displace them,
   the transaction fails rather than changing existing data to force visibility.
   Later higher-ID active products can displace these cards again. */
SET NOCOUNT ON;
SET XACT_ABORT ON;

IF DB_NAME() <> N'fitline_hub_test'
    THROW 50001, 'This demo seed only runs in fitline_hub_test.', 1;
IF OBJECT_ID(N'dbo.ProductIdSequence', N'SO') IS NULL
    OR COL_LENGTH(N'dbo.PRODUCT', N'image_url') IS NULL
    THROW 50001, 'This seed requires the existing schema migration 002.', 1;

BEGIN TRY
    BEGIN TRANSACTION;

    -- Prevent concurrent product inserts from changing the four-card selection.
    DECLARE @maxProductId INT;
    SELECT @maxProductId = COALESCE(MAX(product_id), 0)
    FROM dbo.PRODUCT WITH (TABLOCKX, HOLDLOCK);

    DECLARE @catalog TABLE (
        name NVARCHAR(150) PRIMARY KEY, category NVARCHAR(100),
        price DECIMAL(19,2), image_url NVARCHAR(2048)
    );
    INSERT INTO @catalog VALUES
        (N'Nước khoáng 500ml (Landing demo)',N'Đồ uống',10000,N'/images/products/sp01.png'),
        (N'Whey protein 1kg (Landing demo)',N'Thực phẩm bổ sung',950000,N'/images/products/sp02.png'),
        (N'Khăn tập (Landing demo)',N'Phụ kiện',120000,N'/images/products/sp03.png'),
        (N'Bình nước 750ml (Landing demo)',N'Phụ kiện',150000,N'/images/products/sp04.png');

    INSERT INTO dbo.PRODUCT (name, category, price, status, image_url)
    SELECT c.name, c.category, c.price, N'Đang bán', c.image_url
    FROM @catalog c
    WHERE NOT EXISTS (SELECT 1 FROM dbo.PRODUCT p WHERE p.name = c.name);

    -- Reject ambiguous or user-edited demo records instead of overwriting them.
    IF EXISTS (
        SELECT c.name FROM @catalog c
        JOIN dbo.PRODUCT p ON p.name = c.name
        GROUP BY c.name HAVING COUNT(*) <> 1
    ) OR EXISTS (
        SELECT 1 FROM dbo.PRODUCT p JOIN @catalog c ON c.name = p.name
        WHERE p.status <> N'Đang bán' OR p.category <> c.category
           OR p.price <> c.price OR p.image_url IS NULL OR p.image_url <> c.image_url
    )
        THROW 50001, 'Existing landing demo records differ from this seed. No existing records were changed.', 1;

    DECLARE @landing TABLE (product_id INT PRIMARY KEY);
    INSERT INTO @landing
    SELECT TOP (4) product_id FROM dbo.PRODUCT
    WHERE status = N'Đang bán' ORDER BY product_id DESC;

    IF (SELECT COUNT(*) FROM @landing l
        JOIN dbo.PRODUCT p ON p.product_id = l.product_id
        JOIN @catalog c ON c.name = p.name) <> 4
        THROW 50001, 'Landing demos are not the four latest active products. Rolled back; existing products were preserved.', 1;

    INSERT INTO dbo.STOCK (branch_id, product_id, quantity)
    SELECT b.branch_id, l.product_id, 0
    FROM dbo.BRANCH b CROSS JOIN @landing l
    WHERE NOT EXISTS (
        SELECT 1 FROM dbo.STOCK s WITH (UPDLOCK, HOLDLOCK)
        WHERE s.branch_id = b.branch_id AND s.product_id = l.product_id
    );

    COMMIT TRANSACTION;

    -- These are the same four product IDs selected by the current landing page.
    SELECT p.product_id, p.name, p.category, p.price, p.status, p.image_url
    FROM dbo.PRODUCT p JOIN @landing l ON l.product_id = p.product_id
    ORDER BY p.product_id DESC;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
