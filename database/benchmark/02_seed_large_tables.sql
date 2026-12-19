-- This script owns these session-local tables. Clear leftovers from a previous
-- execution before the next batch is compiled; parent-seed temp tables are separate.
DROP TABLE IF EXISTS #b02_n, #b02_member, #b02_branch, #b02_staff, #b02_plan,
    #b02_product, #b02_ptplan, #b02_receipt, #b02_invoice, #b02_totals, #b02_appt;
GO
/* Part 2: run once after 01 in the same calendar month, on the same database.
   Six complete months precede the current month. Existing plans are opening
   balances; sales are independent synthetic transactions. See README. */
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET ANSI_NULLS ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET ARITHABORT ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET QUOTED_IDENTIFIER ON;
SET NUMERIC_ROUNDABORT OFF;
DECLARE @anchor DATE=DATEADD(month,-6,DATEFROMPARTS(YEAR(GETDATE()),MONTH(GETDATE()),1));
IF (SELECT COUNT(*) FROM dbo.MEMBER)<>60000 OR (SELECT COUNT(*) FROM dbo.BRANCH)<>12
 OR NOT EXISTS (SELECT 1 FROM dbo.MEMBER WHERE card_code='BENCH-CARD-1' AND reg_date=DATEADD(month,-8,@anchor))
 OR EXISTS (SELECT 1 FROM dbo.MEMBER_PLAN) OR EXISTS (SELECT 1 FROM dbo.INVOICE)
 OR EXISTS (SELECT 1 FROM dbo.CHECKIN) OR EXISTS (SELECT 1 FROM dbo.STOCK_RECEIPT)
 OR EXISTS (SELECT 1 FROM dbo.PT_APPOINTMENT)
    THROW 51100, 'Run part 1 once in this empty benchmark database, then part 2 in the same calendar month.', 1;
BEGIN TRY
 BEGIN TRAN;
 SELECT TOP (360000) CONVERT(INT,ROW_NUMBER() OVER (ORDER BY (SELECT NULL))) n
 INTO #b02_n FROM sys.all_objects a CROSS JOIN sys.all_objects b;
 CREATE UNIQUE CLUSTERED INDEX ix_n ON #b02_n(n);
 IF (SELECT COUNT(*) FROM #b02_n)<>360000 THROW 51101,'Insufficient rows to build tally.',1;
 -- Recover the logical numbers written by part 1; do not assume sequence order.
 SELECT CONVERT(INT,SUBSTRING(card_code,12,20)) n,member_id id,reg_date INTO #b02_member FROM dbo.MEMBER;
 CREATE UNIQUE CLUSTERED INDEX ix_member ON #b02_member(n);
 SELECT CONVERT(INT,SUBSTRING(name,18,20)) n,branch_id id INTO #b02_branch FROM dbo.BRANCH;
 CREATE UNIQUE CLUSTERED INDEX ix_branch ON #b02_branch(n);
 SELECT CONVERT(INT,SUBSTRING(full_name,17,20)) n,staff_id id INTO #b02_staff FROM dbo.STAFF;
 CREATE UNIQUE CLUSTERED INDEX ix_staff ON #b02_staff(n);
 SELECT CONVERT(INT,SUBSTRING(name,16,20)) n,plan_code id INTO #b02_plan FROM dbo.SERVICE_PLAN;
 CREATE UNIQUE CLUSTERED INDEX ix_plan ON #b02_plan(n);
 SELECT CONVERT(INT,SUBSTRING(name,19,20)) n,product_id id,price INTO #b02_product FROM dbo.PRODUCT;
 CREATE UNIQUE CLUSTERED INDEX ix_product ON #b02_product(n);
 IF (SELECT COUNT(*) FROM #b02_member)<>60000 OR (SELECT COUNT(*) FROM #b02_plan)<>60
    THROW 51102,'Unexpected benchmark parent rows.',1;
 IF (SELECT COUNT(*) FROM dbo.TRAINER t JOIN #b02_staff s ON s.id=t.staff_id WHERE s.n<=360)<>360
  OR (SELECT COUNT(*) FROM dbo.TERM_PLAN t JOIN #b02_plan p ON p.id=t.plan_code WHERE p.n<=24)<>24
  OR (SELECT COUNT(*) FROM dbo.PT_PLAN t JOIN #b02_plan p ON p.id=t.plan_code WHERE p.n BETWEEN 25 AND 48)<>24
  OR (SELECT COUNT(*) FROM dbo.SPA_TICKET t JOIN #b02_plan p ON p.id=t.plan_code WHERE p.n>48)<>12
    THROW 51103,'Parent ids are not in the expected order.',1;

 -- Every member has a term plan; 45k also have a PT plan, 15k a spa ticket.
 -- Members 1-1000 expire within the next 1-30 days; the rest started 2-3.5 months before the first visit month.
 INSERT dbo.MEMBER_PLAN(member_id,plan_code,start_date,remaining_sessions,status)
 SELECT m.id,p.id,CASE WHEN m.n<=1000 THEN DATEADD(day,1+m.n%30,DATEADD(year,-1,CONVERT(DATE,GETDATE())))
                       WHEN m.n<=51000 THEN DATEADD(day,-((m.n*13)%45),DATEADD(month,-2,@anchor)) ELSE m.reg_date END,
        NULL,N'Còn hiệu lực' FROM #b02_member m JOIN #b02_plan p ON p.n=(m.n-1)%24+1;
 INSERT dbo.MEMBER_PLAN(member_id,plan_code,start_date,remaining_sessions,status)
 SELECT m.id,p.id,DATEADD(day,-((m.n*17)%40),DATEADD(month,-2,@anchor)),100,N'Còn hiệu lực'
 FROM #b02_member m JOIN #b02_plan p ON p.n=25+(m.n-1)%24 WHERE m.n<=45000;
 INSERT dbo.MEMBER_PLAN(member_id,plan_code,start_date,remaining_sessions,status)
 SELECT m.id,p.id,m.reg_date,0,N'Đã dùng hết' FROM #b02_member m JOIN #b02_plan p ON p.n=49+(m.n-45001)%12 WHERE m.n>45000;
 INSERT dbo.SPA_USAGE(member_plan_id,used_at)
 SELECT mp.member_plan_id,DATEADD(minute,540+(mp.member_plan_id*37)%600,CONVERT(DATETIME2(0),mp.start_date))
 FROM dbo.MEMBER_PLAN mp JOIN dbo.SPA_TICKET st ON st.plan_code=mp.plan_code;
 SELECT m.n,mp.member_plan_id id INTO #b02_ptplan FROM #b02_member m
 JOIN dbo.MEMBER_PLAN mp ON mp.member_id=m.id JOIN dbo.PT_PLAN p ON p.plan_code=mp.plan_code;
 CREATE UNIQUE CLUSTERED INDEX ix_ptplan ON #b02_ptplan(n);

 -- Opening stock receipts: 500 per branch, three different products per receipt.
 -- Receipt dates spread over the 3.5 weeks before the first sales month; quantities and margins vary.
 SELECT n.n,NEXT VALUE FOR dbo.StockReceiptIdSequence OVER (ORDER BY n.n) id INTO #b02_receipt FROM #b02_n n WHERE n.n<=6000;
 INSERT dbo.STOCK_RECEIPT(receipt_id,branch_id,staff_id,received_at)
 SELECT r.id,b.id,s.id,DATEADD(minute,480+(r.n*37)%540,CONVERT(DATETIME2(0),DATEADD(day,-1-((r.n*7)%25),@anchor)))
 FROM #b02_receipt r JOIN #b02_branch b ON b.n=(r.n-1)/500+1 JOIN #b02_staff s ON s.n=360+b.n;
 INSERT dbo.STOCK_RECEIPT_LINE(receipt_id,line_no,product_id,quantity,import_price)
 SELECT r.id,x.line,p.id,150+((r.n*x.line*37)%850),ROUND(p.price*(55+(r.n+x.line)%16)/100.0,-3)
 FROM #b02_receipt r CROSS JOIN (VALUES(1),(2),(3)) x(line)
 JOIN #b02_product p ON p.n=((r.n-1)%500+x.line-1)%500+1;

 -- 15,000 invoices/month, 95% paid. Each has two lines; 60% of lines are plans.
 SELECT n.n,NEXT VALUE FOR dbo.InvoiceIdSequence OVER (ORDER BY n.n) id INTO #b02_invoice FROM #b02_n n WHERE n.n<=90000;
 ALTER TABLE #b02_invoice ADD month_no INT NULL, branch_no INT NULL, created DATETIME2(0) NULL;
 -- Same day spread as before; time of day now follows a realistic curve (morning, lunch, big evening peak).
 UPDATE #b02_invoice SET month_no=(n-1)/15000,branch_no=(n-1)%12+1,
   created=DATEADD(minute,
     (CASE WHEN (n*7919)%100<20 THEN 7+n%3 WHEN (n*7919)%100<45 THEN 10+n%6 ELSE 16+n%5 END)*60+(n*13)%60,
     DATEADD(day,((n-1)%15000)/540,CONVERT(DATETIME2(0),DATEADD(month,(n-1)/15000,@anchor))));
 INSERT dbo.INVOICE(invoice_id,member_id,branch_id,staff_id,applied_tier_id,created_at,status,payment_method,discount,paid_at)
 SELECT i.id,m.id,b.id,s.id,1,i.created,
   CASE WHEN i.n%20=0 THEN N'Chờ thanh toán' ELSE N'Đã thanh toán' END,
   CASE WHEN i.n%20=0 THEN NULL WHEN (i.n*7919)%20<6 THEN N'Tiền mặt' WHEN (i.n*7919)%20<15 THEN N'Chuyển khoản' ELSE N'Mô phỏng' END,0,
   CASE WHEN i.n%20=0 THEN NULL ELSE DATEADD(minute,3+i.n%14,i.created) END
 FROM #b02_invoice i JOIN #b02_member m ON m.n=(i.n-1)%45000+1
 JOIN #b02_branch b ON b.n=i.branch_no JOIN #b02_staff s ON s.n=360+b.n;
 -- Plan lines keep the plan price; product lines now use the real catalogue price and 1-3 units.
 INSERT dbo.INVOICE_LINE(invoice_id,line_no,quantity,unit_price,invoice_line_type)
 SELECT i.id,x.line,
   CASE WHEN x.line=1 OR i.n%5=0 THEN 1 WHEN i.n%7=0 THEN 3 WHEN i.n%3=0 THEN 2 ELSE 1 END,
   CASE WHEN x.line=1 OR i.n%5=0
   THEN CASE (((i.n-1+x.line)%24+1)%3) WHEN 0 THEN 3000000 WHEN 1 THEN 6000000 ELSE 12000000 END ELSE pr.price END,
   CASE WHEN x.line=1 OR i.n%5=0 THEN 'PLAN_LINE' ELSE 'PRODUCT_LINE' END
 FROM #b02_invoice i CROSS JOIN (VALUES(1),(2)) x(line)
 JOIN #b02_product pr ON pr.n=(i.n-1)%500+1;
 INSERT dbo.PLAN_LINE(invoice_id,line_no,plan_code)
 SELECT i.id,l.line_no,p.id FROM #b02_invoice i JOIN dbo.INVOICE_LINE l ON l.invoice_id=i.id AND l.invoice_line_type='PLAN_LINE'
 JOIN #b02_plan p ON p.n=(i.n-1+l.line_no)%24+1;
 INSERT dbo.PRODUCT_LINE(invoice_id,line_no,product_id)
 SELECT i.id,l.line_no,p.id FROM #b02_invoice i JOIN dbo.INVOICE_LINE l ON l.invoice_id=i.id AND l.invoice_line_type='PRODUCT_LINE'
 JOIN #b02_product p ON p.n=(i.n-1)%500+1;
 SELECT l.invoice_id,SUM(l.quantity*l.unit_price) amount INTO #b02_totals FROM dbo.INVOICE_LINE l GROUP BY l.invoice_id;
 CREATE UNIQUE CLUSTERED INDEX ix_totals ON #b02_totals(invoice_id);
 -- The second invoice is three months after the first. Its applied tier and
 -- discount reflect the first paid invoice in the same calendar year.
 UPDATE current_invoice SET applied_tier_id=tier.tier_id,
     discount=ROUND(current_total.amount*tier.discount_pct/100,2)
 FROM #b02_invoice f JOIN #b02_invoice previous_f ON previous_f.n=f.n-45000
 JOIN dbo.INVOICE current_invoice ON current_invoice.invoice_id=f.id
 JOIN dbo.INVOICE previous_invoice ON previous_invoice.invoice_id=previous_f.id
 JOIN #b02_totals previous_total ON previous_total.invoice_id=previous_invoice.invoice_id
 JOIN #b02_totals current_total ON current_total.invoice_id=current_invoice.invoice_id
 CROSS APPLY (SELECT TOP (1) tier_id,discount_pct FROM dbo.TIER
              WHERE min_annual_spend<=previous_total.amount ORDER BY min_annual_spend DESC) tier
 WHERE f.n>45000 AND previous_invoice.status=N'Đã thanh toán'
   AND YEAR(previous_invoice.paid_at)=YEAR(current_invoice.created_at);
 INSERT dbo.PAYMENT_TXN(invoice_id,amount,result,txn_time)
 SELECT i.invoice_id,t.amount-i.discount,N'Thành công',i.paid_at FROM dbo.INVOICE i JOIN #b02_totals t ON t.invoice_id=i.invoice_id WHERE i.status=N'Đã thanh toán';
 -- 4,500 pending failures + 4,500 failed attempts on subsequently paid invoices.
 INSERT dbo.PAYMENT_TXN(invoice_id,amount,result,txn_time)
 SELECT i.invoice_id,t.amount-i.discount,N'Thất bại',DATEADD(minute,1,i.created_at)
 FROM #b02_invoice f JOIN dbo.INVOICE i ON i.invoice_id=f.id JOIN #b02_totals t ON t.invoice_id=i.invoice_id
 WHERE f.n%20 IN (0,1);
 INSERT dbo.POINT_TRANSACTION(invoice_id,points,created_at)
 SELECT i.invoice_id,CONVERT(BIGINT,FLOOR((t.amount-i.discount)/100000)),i.paid_at FROM dbo.INVOICE i
 JOIN #b02_totals t ON t.invoice_id=i.invoice_id WHERE i.status=N'Đã thanh toán';
 INSERT dbo.MEMBER_YEAR_STAT(member_id,[year],points,spending)
 SELECT m.id,YEAR(GETDATE())+y.offset_year,COALESCE(a.points,0),COALESCE(a.spending,0)
 FROM #b02_member m CROSS JOIN (VALUES(-2),(-1),(0)) y(offset_year)
 OUTER APPLY (SELECT SUM(pt.points) points,SUM(t.amount-i.discount) spending FROM dbo.INVOICE i
 JOIN #b02_totals t ON t.invoice_id=i.invoice_id JOIN dbo.POINT_TRANSACTION pt ON pt.invoice_id=i.invoice_id
 WHERE i.member_id=m.id AND YEAR(i.paid_at)=YEAR(GETDATE())+y.offset_year) a;

 -- Reconcile stock to opening receipts less paid product sales.
 ;WITH received AS (SELECT r.branch_id,l.product_id,SUM(l.quantity) qty FROM dbo.STOCK_RECEIPT r JOIN dbo.STOCK_RECEIPT_LINE l ON l.receipt_id=r.receipt_id GROUP BY r.branch_id,l.product_id),
 sold AS (SELECT i.branch_id,p.product_id,SUM(l.quantity) qty FROM dbo.INVOICE i JOIN dbo.PRODUCT_LINE p ON p.invoice_id=i.invoice_id JOIN dbo.INVOICE_LINE l ON l.invoice_id=p.invoice_id AND l.line_no=p.line_no WHERE i.status=N'Đã thanh toán' GROUP BY i.branch_id,p.product_id)
 UPDATE s SET quantity=r.qty-COALESCE(x.qty,0) FROM dbo.STOCK s JOIN received r ON r.branch_id=s.branch_id AND r.product_id=s.product_id LEFT JOIN sold x ON x.branch_id=s.branch_id AND x.product_id=s.product_id;

 -- 360,000 visits per complete month. Last 120 are currently open, one per member.
 -- Visit time: ~58% evening peak 17-19h, the rest spread over early morning, mid-morning, lunch and afternoon.
 -- Stay is 30-89 minutes, gates 1-3, and ~20% of visits are at a branch other than the member's home branch.
 -- Each member's repeated visits in a month use distinct days.
 INSERT dbo.CHECKIN(member_id,branch_id,entry_gate_no,check_in_time,exit_gate_no,check_out_time)
 SELECT m.id,b.id,(n.n+mon.m)%3+1,
 CASE WHEN mon.m=5 AND n.n>359880 THEN DATEADD(minute,-n.n%120,CONVERT(DATETIME2(0),GETDATE())) ELSE dt.at_time END,
 CASE WHEN mon.m=5 AND n.n>359880 THEN NULL ELSE (n.n*7+mon.m)%3+1 END,
 CASE WHEN mon.m=5 AND n.n>359880 THEN NULL ELSE DATEADD(minute,30+h.dur,dt.at_time) END
 FROM #b02_n n CROSS JOIN (VALUES(0),(1),(2),(3),(4),(5)) mon(m)
 JOIN #b02_member m ON m.n=(n.n-1)%51000+1
 CROSS APPLY (SELECT (CHECKSUM(n.n,mon.m,7)&2147483647)%100 r,
                     (CHECKSUM(n.n,mon.m,8)&2147483647)%60 mi,
                     (CHECKSUM(n.n,mon.m,9)&2147483647)%60 dur,
                     (CHECKSUM(n.n,mon.m,10)&2147483647)%100 pick) h
 JOIN #b02_branch b ON b.n=CASE WHEN h.pick<80 THEN (n.n-1)%12+1 ELSE ((n.n-1)+1+h.pick%11)%12+1 END
 CROSS APPLY (SELECT DATEADD(minute,
     (CASE WHEN h.r<10 THEN 6+h.r%3 WHEN h.r<20 THEN 9+h.r%3 WHEN h.r<30 THEN 12+h.r%3
           WHEN h.r<42 THEN 15+h.r%2 ELSE 17+h.r%3 END)*60+h.mi,
     DATEADD(day,((m.n-1)+((n.n-1)/51000)*3)%28,CONVERT(DATETIME2(0),DATEADD(month,mon.m,@anchor)))) at_time) dt;

 -- Guard the generated workload before committing it.
 IF EXISTS (SELECT 1 FROM (SELECT check_out_time, LEAD(check_in_time) OVER
     (PARTITION BY member_id ORDER BY check_in_time,checkin_id) next_start
     FROM dbo.CHECKIN) v WHERE v.next_start IS NOT NULL
       AND (v.check_out_time IS NULL OR v.check_out_time>v.next_start))
     THROW 51104,'Generated check-in visits overlap; transaction rolled back.',1;

 -- 3,000 appointments/month, each with distinct trainer/date/hour slot.
 SELECT n.n,NEXT VALUE FOR dbo.PtAppointmentIdSequence OVER (ORDER BY n.n) id INTO #b02_appt FROM #b02_n n WHERE n.n<=18000;
 INSERT dbo.PT_APPOINTMENT(appointment_id,member_plan_id,trainer_id,branch_id,appt_date,start_time,status,completed_at)
 SELECT a.id,mp.id,s.id,b.id,d.appt_date,TIMEFROMPARTS(8+((a.n-1)%3000)/360%8,0,0,0,0),
   CASE WHEN a.n%10<8 THEN N'Đã hoàn thành' WHEN a.n%10=8 THEN N'Hủy' ELSE N'Đã đặt' END,
   CASE WHEN a.n%10<8 THEN DATEADD(minute,(8+((a.n-1)%3000)/360%8)*60+50+(a.n*7)%20,CONVERT(DATETIME2(0),d.appt_date)) ELSE NULL END
 FROM #b02_appt a JOIN #b02_ptplan mp ON mp.n=a.n JOIN #b02_staff s ON s.n=(a.n-1)%360+1
 CROSS APPLY (SELECT (a.n-1)/3000 mo) z
 CROSS APPLY (SELECT CASE WHEN a.n%10=9
     THEN DATEADD(day,z.mo*2+((a.n-1)%3000)/2880,DATEADD(month,7,@anchor))
     ELSE DATEADD(day,((a.n-1)%3000)/2880,DATEADD(month,z.mo,@anchor)) END appt_date) d
 JOIN #b02_branch b ON b.n=CASE WHEN d.appt_date<DATEADD(month,3,@anchor) THEN (s.n-1)%12+1 ELSE s.n%12+1 END;
 -- Ratings are skewed (mostly 4-5, a few 1-2) with a per-trainer bias; comments match the rating.
 INSERT dbo.TRAINER_REVIEW(appointment_id,rating,comment,reviewed_at)
 SELECT p.appointment_id,CONVERT(TINYINT,q.rating),
   CASE q.rating
     WHEN 5 THEN CHOOSE(1+q.h%4,N'HLV nhiệt tình, giáo án rõ ràng, rất hài lòng.',N'Tập xong thấy tiến bộ rõ, sẽ gia hạn gói.',
                        N'Chuyên nghiệp, sửa tư thế rất kỹ.',N'Buổi tập vui, nhiều động lực.')
     WHEN 4 THEN CHOOSE(1+q.h%4,N'Buổi tập tốt, mong có thêm bài đa dạng hơn.',N'HLV thân thiện, đúng giờ.',
                        N'Hài lòng, chỉ hơi đông ở khu tạ.',N'Giáo án ổn, cần theo dõi dinh dưỡng kỹ hơn.')
     WHEN 3 THEN CHOOSE(1+q.h%3,N'Tạm ổn, buổi tập hơi vội.',N'Bình thường, cần trao đổi mục tiêu nhiều hơn.',
                        N'Chưa thấy khác biệt nhiều sau vài buổi.')
     WHEN 2 THEN CHOOSE(1+q.h%2,N'HLV hay xem điện thoại trong buổi tập.',N'Giáo án chưa phù hợp thể trạng.')
     ELSE CHOOSE(1+q.h%2,N'HLV đến muộn và rút ngắn buổi tập.',N'Không đúng như tư vấn lúc đăng ký.') END,
   DATEADD(minute,30+(a.n*13)%1400,p.completed_at)
 FROM #b02_appt a JOIN dbo.PT_APPOINTMENT p ON p.appointment_id=a.id
 CROSS APPLY (SELECT (CHECKSUM(a.n,3)&2147483647)%100+((((a.n-1)%360+1)*31)%21)-10 score,
                     (CHECKSUM(a.n,4)&2147483647)%12 h) z
 CROSS APPLY (SELECT CASE WHEN z.score<3 THEN 1 WHEN z.score<9 THEN 2 WHEN z.score<22 THEN 3 WHEN z.score<55 THEN 4 ELSE 5 END rating,
                     z.h h) q
 WHERE p.status=N'Đã hoàn thành' AND a.n%4<>0;
 UPDATE mp SET remaining_sessions=remaining_sessions-1 FROM dbo.MEMBER_PLAN mp
 JOIN dbo.PT_APPOINTMENT p ON p.member_plan_id=mp.member_plan_id AND p.status=N'Đã hoàn thành';
 UPDATE t SET avg_rating=r.avg_rating FROM dbo.TRAINER t
 JOIN (SELECT p.trainer_id,CONVERT(DECIMAL(4,2),AVG(CONVERT(DECIMAL(8,2),r.rating))) avg_rating
       FROM dbo.PT_APPOINTMENT p JOIN dbo.TRAINER_REVIEW r ON r.appointment_id=p.appointment_id GROUP BY p.trainer_id) r ON r.trainer_id=t.staff_id;
 COMMIT;
 PRINT 'Transaction seed completed. Run 03_validate_data.sql.';
END TRY
BEGIN CATCH
 IF XACT_STATE()<>0 ROLLBACK;
 THROW;
END CATCH;
