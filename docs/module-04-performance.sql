-- Select your development database in SSMS before running.
SET STATISTICS IO ON;
SET STATISTICS TIME ON;
SET STATISTICS XML ON;
SELECT i.branch_id,SUM(x.subtotal-i.discount) AS revenue
FROM dbo.INVOICE i
CROSS APPLY (SELECT SUM(CONVERT(decimal(19,2),quantity)*unit_price) AS subtotal
 FROM dbo.INVOICE_LINE WHERE invoice_id=i.invoice_id) x
WHERE i.status=N'Đã thanh toán'
 AND i.paid_at>='2026-01-01' AND i.paid_at<'2027-01-01'
GROUP BY i.branch_id;
SET STATISTICS XML OFF;
SET STATISTICS TIME OFF;
SET STATISTICS IO OFF;
