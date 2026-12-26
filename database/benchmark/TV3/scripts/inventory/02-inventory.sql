/* Read-only. Change only these two declarations. */
SET NOCOUNT ON;
DECLARE @expected_database SYSNAME=N'REPLACE_WITH_TEST_DATABASE';
DECLARE @branch_id INT=0; -- Choose a branch with stock from 01-branches.sql.

IF @expected_database=N'REPLACE_WITH_TEST_DATABASE' OR DB_NAME()<>@expected_database
    THROW 51000, 'Select the expected benchmark database and set its name.', 1;
IF @branch_id=0 OR NOT EXISTS (SELECT 1 FROM dbo.BRANCH WHERE branch_id=@branch_id)
    THROW 51000, 'Set @branch_id to an existing branch.', 1;

SELECT DB_NAME() AS database_name,@branch_id AS branch_id,
       (SELECT COUNT_BIG(*) FROM dbo.STOCK) AS all_stock_rows,
       (SELECT COUNT_BIG(*) FROM dbo.STOCK WHERE branch_id=@branch_id) AS branch_stock_rows,
       (SELECT COUNT_BIG(*) FROM dbo.STOCK WHERE branch_id=@branch_id AND quantity<0) AS negative_quantities;

SET STATISTICS IO ON;
SET STATISTICS TIME ON;
/* Same columns, join, filter and order as inventoryRepository.getInventory. */
SELECT p.product_id,p.name,p.category,p.price,p.status,p.image_url,
       @branch_id AS branch_id,s.quantity,CAST(1 AS BIT) AS has_stock
FROM dbo.STOCK s
JOIN dbo.PRODUCT p ON p.product_id=s.product_id
WHERE s.branch_id=@branch_id
ORDER BY p.product_id DESC;
DECLARE @report_rows INT=@@ROWCOUNT;
SET STATISTICS IO OFF;
SET STATISTICS TIME OFF;
SELECT @report_rows AS report_rows;
