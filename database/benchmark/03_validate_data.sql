-- Remove temporary validation tables left by a previous run in this session.
DROP TABLE IF EXISTS #eligible, #received, #sold;
GO
/* Read-only validation of the report dataset. Run after parts 01 and 02. */
SET NOCOUNT ON;
SET ANSI_NULLS ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET ARITHABORT ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET QUOTED_IDENTIFIER ON;
SET NUMERIC_ROUNDABORT OFF;

DECLARE @counts TABLE(table_name SYSNAME PRIMARY KEY, actual BIGINT, expected BIGINT);
INSERT @counts VALUES
 ('BRANCH',(SELECT COUNT_BIG(*) FROM dbo.BRANCH),12),
 ('SERVICE',(SELECT COUNT_BIG(*) FROM dbo.SERVICE),5),
 ('AMENITY',(SELECT COUNT_BIG(*) FROM dbo.AMENITY),24),
 ('ACCESS_GATE',(SELECT COUNT_BIG(*) FROM dbo.ACCESS_GATE),36),
 ('SERVICE_PLAN',(SELECT COUNT_BIG(*) FROM dbo.SERVICE_PLAN),60),
 ('MEMBER',(SELECT COUNT_BIG(*) FROM dbo.MEMBER),60000),
 ('MEMBER_PLAN',(SELECT COUNT_BIG(*) FROM dbo.MEMBER_PLAN),120000),
 ('MEMBER_YEAR_STAT',(SELECT COUNT_BIG(*) FROM dbo.MEMBER_YEAR_STAT),180000),
 ('STAFF',(SELECT COUNT_BIG(*) FROM dbo.STAFF),1200),
 ('TRAINER',(SELECT COUNT_BIG(*) FROM dbo.TRAINER),360),
 ('WORK_ASSIGNMENT',(SELECT COUNT_BIG(*) FROM dbo.WORK_ASSIGNMENT),2400),
 ('SALARY_HISTORY',(SELECT COUNT_BIG(*) FROM dbo.SALARY_HISTORY),3600),
 ('COMMISSION_RATE',(SELECT COUNT_BIG(*) FROM dbo.COMMISSION_RATE),60),
 ('PRODUCT',(SELECT COUNT_BIG(*) FROM dbo.PRODUCT),500),
 ('STOCK',(SELECT COUNT_BIG(*) FROM dbo.STOCK),6000),
 ('STOCK_RECEIPT',(SELECT COUNT_BIG(*) FROM dbo.STOCK_RECEIPT),6000),
 ('STOCK_RECEIPT_LINE',(SELECT COUNT_BIG(*) FROM dbo.STOCK_RECEIPT_LINE),18000),
 ('INVOICE',(SELECT COUNT_BIG(*) FROM dbo.INVOICE),90000),
 ('INVOICE_LINE',(SELECT COUNT_BIG(*) FROM dbo.INVOICE_LINE),180000),
 ('PLAN_LINE',(SELECT COUNT_BIG(*) FROM dbo.PLAN_LINE),108000),
 ('PRODUCT_LINE',(SELECT COUNT_BIG(*) FROM dbo.PRODUCT_LINE),72000),
 ('PAYMENT_TXN',(SELECT COUNT_BIG(*) FROM dbo.PAYMENT_TXN),94500),
 ('POINT_TRANSACTION',(SELECT COUNT_BIG(*) FROM dbo.POINT_TRANSACTION),85500),
 ('CHECKIN',(SELECT COUNT_BIG(*) FROM dbo.CHECKIN),2160000),
 ('SPA_USAGE',(SELECT COUNT_BIG(*) FROM dbo.SPA_USAGE),15000),
 ('PT_APPOINTMENT',(SELECT COUNT_BIG(*) FROM dbo.PT_APPOINTMENT),18000),
 ('TRAINER_REVIEW',(SELECT COUNT_BIG(*) FROM dbo.TRAINER_REVIEW),10800);
SELECT table_name,actual,expected,CASE WHEN actual=expected THEN 'OK' ELSE 'FAIL' END result FROM @counts ORDER BY table_name;
IF EXISTS(SELECT 1 FROM @counts WHERE actual<>expected) THROW 51200,'Unexpected row count.',1;
IF EXISTS(SELECT 1 FROM sys.foreign_keys WHERE is_disabled=1 OR is_not_trusted=1)
 OR EXISTS(SELECT 1 FROM sys.check_constraints WHERE is_disabled=1 OR is_not_trusted=1)
 THROW 51201,'Disabled or untrusted FK/CHECK constraint detected.',1;

IF EXISTS (SELECT 1 FROM dbo.INVOICE_LINE l LEFT JOIN dbo.PLAN_LINE p ON p.invoice_id=l.invoice_id AND p.line_no=l.line_no
 LEFT JOIN dbo.PRODUCT_LINE x ON x.invoice_id=l.invoice_id AND x.line_no=l.line_no
 WHERE (l.invoice_line_type='PLAN_LINE' AND (p.invoice_id IS NULL OR x.invoice_id IS NOT NULL))
    OR (l.invoice_line_type='PRODUCT_LINE' AND (x.invoice_id IS NULL OR p.invoice_id IS NOT NULL)))
 THROW 51202,'Invoice line subtype mismatch.',1;
IF EXISTS (SELECT 1 FROM dbo.INVOICE i
 OUTER APPLY (SELECT SUM(l.quantity*l.unit_price) amount FROM dbo.INVOICE_LINE l WHERE l.invoice_id=i.invoice_id) x
 OUTER APPLY (SELECT COUNT(*) cnt,MAX(amount) amount FROM dbo.PAYMENT_TXN p WHERE p.invoice_id=i.invoice_id AND p.result=N'Thành công') p
 LEFT JOIN dbo.POINT_TRANSACTION pt ON pt.invoice_id=i.invoice_id
 WHERE (i.status=N'Đã thanh toán' AND (p.cnt<>1 OR p.amount<>x.amount-i.discount OR pt.invoice_id IS NULL OR pt.points<>FLOOR((x.amount-i.discount)/100000)))
 OR (i.status=N'Chờ thanh toán' AND (p.cnt<>0 OR pt.invoice_id IS NOT NULL)))
 THROW 51203,'Invoice, payment or loyalty points mismatch.',1;
IF EXISTS (SELECT 1 FROM dbo.MEMBER_YEAR_STAT y OUTER APPLY (
 SELECT SUM(pt.points) points,SUM(l.amount-i.discount) spending FROM dbo.INVOICE i
 JOIN dbo.POINT_TRANSACTION pt ON pt.invoice_id=i.invoice_id
 CROSS APPLY (SELECT SUM(quantity*unit_price) amount FROM dbo.INVOICE_LINE WHERE invoice_id=i.invoice_id) l
 WHERE i.member_id=y.member_id AND YEAR(i.paid_at)=y.[year]) a
 WHERE y.points<>COALESCE(a.points,0) OR y.spending<>COALESCE(a.spending,0))
 THROW 51204,'Yearly spending or loyalty points do not reconcile.',1;
SELECT r.branch_id,l.product_id,SUM(l.quantity) qty INTO #received FROM dbo.STOCK_RECEIPT r
JOIN dbo.STOCK_RECEIPT_LINE l ON l.receipt_id=r.receipt_id GROUP BY r.branch_id,l.product_id;
CREATE UNIQUE CLUSTERED INDEX ix_received ON #received(branch_id,product_id);
SELECT i.branch_id,p.product_id,SUM(l.quantity) qty INTO #sold FROM dbo.INVOICE i
JOIN dbo.PRODUCT_LINE p ON p.invoice_id=i.invoice_id
JOIN dbo.INVOICE_LINE l ON l.invoice_id=p.invoice_id AND l.line_no=p.line_no
WHERE i.status=N'Đã thanh toán' GROUP BY i.branch_id,p.product_id;
CREATE UNIQUE CLUSTERED INDEX ix_sold ON #sold(branch_id,product_id);
IF EXISTS (SELECT 1 FROM dbo.STOCK s LEFT JOIN #received a ON a.branch_id=s.branch_id AND a.product_id=s.product_id
 LEFT JOIN #sold b ON b.branch_id=s.branch_id AND b.product_id=s.product_id
 WHERE s.quantity<>COALESCE(a.qty,0)-COALESCE(b.qty,0))
 THROW 51205,'Stock does not reconcile with receipts and paid sales.',1;
IF EXISTS (SELECT 1 FROM dbo.PT_APPOINTMENT p JOIN dbo.MEMBER_PLAN mp ON mp.member_plan_id=p.member_plan_id
 LEFT JOIN dbo.PT_PLAN pp ON pp.plan_code=mp.plan_code
 WHERE pp.plan_code IS NULL OR p.appt_date<mp.start_date OR p.appt_date>=DATEADD(month,pp.duration_months,mp.start_date)
 OR NOT EXISTS(SELECT 1 FROM dbo.WORK_ASSIGNMENT w WHERE w.staff_id=p.trainer_id AND w.branch_id=p.branch_id AND w.position=N'HLV' AND w.start_date<=p.appt_date AND (w.end_date IS NULL OR w.end_date>=p.appt_date)))
 THROW 51206,'PT appointment plan or trainer assignment mismatch.',1;
IF EXISTS (SELECT 1 FROM dbo.WORK_ASSIGNMENT a JOIN dbo.WORK_ASSIGNMENT b ON a.staff_id=b.staff_id AND a.start_date<b.start_date AND (a.end_date IS NULL OR a.end_date>=b.start_date))
 THROW 51207,'Overlapping staff assignments.',1;
IF EXISTS (SELECT 1 FROM dbo.TRAINER_REVIEW r JOIN dbo.PT_APPOINTMENT p ON p.appointment_id=r.appointment_id WHERE p.status<>N'Đã hoàn thành' OR r.reviewed_at<p.completed_at)
 THROW 51208,'Review is not after a completed appointment.',1;
SELECT mp.member_id,mp.start_date,DATEADD(month,tp.duration_months,mp.start_date) end_exclusive,sp.service_id
INTO #eligible FROM dbo.MEMBER_PLAN mp JOIN dbo.TERM_PLAN tp ON tp.plan_code=mp.plan_code
JOIN dbo.SERVICE_PLAN sp ON sp.plan_code=mp.plan_code;
CREATE CLUSTERED INDEX ix_eligible ON #eligible(member_id,start_date);
IF EXISTS (SELECT 1 FROM dbo.CHECKIN c WHERE NOT EXISTS (
 SELECT 1 FROM #eligible e JOIN dbo.BRANCH_SERVICE bs ON bs.branch_id=c.branch_id AND bs.service_id=e.service_id
 WHERE e.member_id=c.member_id AND e.start_date<=CONVERT(DATE,c.check_in_time)
 AND CONVERT(DATE,c.check_in_time)<e.end_exclusive))
 THROW 51209,'Check-in lacks an eligible term plan and branch service.',1;
IF EXISTS (SELECT 1 FROM (SELECT member_id,check_in_time,LAG(check_out_time) OVER(PARTITION BY member_id ORDER BY check_in_time,checkin_id) previous_out FROM dbo.CHECKIN) c WHERE previous_out>check_in_time)
 THROW 51210,'A member has overlapping visits.',1;

PRINT 'Business checks passed. DBCC CHECKCONSTRAINTS output should contain no rows.';
DBCC CHECKCONSTRAINTS WITH ALL_CONSTRAINTS;
SELECT status,COUNT_BIG(*) rows_count FROM dbo.INVOICE GROUP BY status;
SELECT status,COUNT_BIG(*) rows_count FROM dbo.PT_APPOINTMENT GROUP BY status;
SELECT DATEFROMPARTS(YEAR(check_in_time),MONTH(check_in_time),1) month_start,COUNT_BIG(*) rows_count
 FROM dbo.CHECKIN GROUP BY DATEFROMPARTS(YEAR(check_in_time),MONTH(check_in_time),1) ORDER BY month_start;
SELECT COUNT_BIG(*) open_visits FROM dbo.CHECKIN WHERE check_out_time IS NULL;
