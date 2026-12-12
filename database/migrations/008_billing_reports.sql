/* Reporting indexes only. Apply after 001-007. Safe to rerun. */
SET XACT_ABORT ON;
BEGIN TRY
 BEGIN TRANSACTION;
 IF NOT EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.INVOICE') AND name='IX_INVOICE_report_paid')
  CREATE INDEX IX_INVOICE_report_paid ON dbo.INVOICE(status,paid_at,branch_id) INCLUDE(invoice_id,discount);
 IF NOT EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.INVOICE') AND name='IX_INVOICE_member_history')
  CREATE INDEX IX_INVOICE_member_history ON dbo.INVOICE(member_id,created_at) INCLUDE(branch_id,status);
 IF NOT EXISTS(SELECT 1 FROM sys.indexes WHERE object_id=OBJECT_ID('dbo.POINT_TRANSACTION') AND name='IX_POINT_TRANSACTION_history')
  CREATE INDEX IX_POINT_TRANSACTION_history ON dbo.POINT_TRANSACTION(invoice_id,created_at) INCLUDE(points);
 COMMIT;
END TRY
BEGIN CATCH
 IF XACT_STATE()<>0 ROLLBACK;
 THROW;
END CATCH;
