/* Read-only: select the benchmark database in SSMS. */
SET NOCOUNT ON;
SELECT DB_NAME() AS database_name, COUNT_BIG(*) AS total_stock_rows
FROM dbo.STOCK;

SELECT b.branch_id,b.name,COUNT(s.product_id) AS stock_rows
FROM dbo.BRANCH b
LEFT JOIN dbo.STOCK s ON s.branch_id=b.branch_id
GROUP BY b.branch_id,b.name
ORDER BY b.branch_id;
