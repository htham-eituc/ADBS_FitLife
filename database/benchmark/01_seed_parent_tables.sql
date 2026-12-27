-- Clear temporary tables left by an earlier run in this SQL Server session.
DROP TABLE IF EXISTS #n, #branch, #service, #amenity, #plan, #member, #staff, #product;
GO
/* FitLife report data, part 1. Run only in an empty, dedicated database after
   migrations 001 and 002_finalize_schema.sql. All generated personal information is fictional.
   Part 2 must be run in the same calendar month as this script. */
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET ANSI_NULLS ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET ARITHABORT ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET QUOTED_IDENTIFIER ON;
SET NUMERIC_ROUNDABORT OFF;

IF OBJECT_ID(N'dbo.usp_GateCheckIn',N'P') IS NULL OR OBJECT_ID(N'dbo.MemberIdSequence',N'SO') IS NULL
    THROW 51000, 'Apply migrations 001 and 002_finalize_schema.sql first.', 1;
IF EXISTS (SELECT 1 FROM dbo.BRANCH) OR EXISTS (SELECT 1 FROM dbo.MEMBER)
 OR EXISTS (SELECT 1 FROM dbo.STAFF) OR EXISTS (SELECT 1 FROM dbo.SERVICE)
 OR EXISTS (SELECT 1 FROM dbo.TIER) OR EXISTS (SELECT 1 FROM dbo.PRODUCT)
 OR EXISTS (SELECT 1 FROM dbo.COMMISSION_RATE) OR EXISTS (SELECT 1 FROM dbo.AMENITY)
    THROW 51001, 'Seed requires an empty dedicated FitLife database. Do not mix with existing data.', 1;

BEGIN TRY
 BEGIN TRAN;
 DECLARE @anchor DATE=DATEADD(month,-6,DATEFROMPARTS(YEAR(GETDATE()),MONTH(GETDATE()),1));
 SELECT TOP (60000) CONVERT(INT,ROW_NUMBER() OVER (ORDER BY (SELECT NULL))) AS n
 INTO #n FROM sys.all_objects a CROSS JOIN sys.all_objects b;
 CREATE UNIQUE CLUSTERED INDEX ix_n ON #n(n);
 IF (SELECT COUNT(*) FROM #n)<>60000 THROW 51002, 'Insufficient rows to build tally.', 1;

 SELECT n, NEXT VALUE FOR dbo.BranchIdSequence AS id INTO #branch FROM #n WHERE n<=12;
 INSERT dbo.BRANCH(branch_id,name,street,ward,city,open_time,close_time,capacity,status)
 SELECT id,CONCAT(N'Benchmark branch ',n),N'Example street',N'Example ward',N'Ho Chi Minh City',
        '06:00','22:00',3000,N'Mở cửa' FROM #branch;
 INSERT dbo.BRANCH_PHONE(branch_id,phone)
 SELECT b.id,CONCAT('028',RIGHT(CONCAT('0000000',b.n*2+x.v),7))
 FROM #branch b CROSS JOIN (VALUES(0),(1)) x(v);
 SELECT n,NEXT VALUE FOR dbo.ServiceIdSequence AS id INTO #service FROM #n WHERE n<=5;
 INSERT dbo.SERVICE(service_id,name,description)
 SELECT id,CASE n WHEN 1 THEN N'Gym' WHEN 2 THEN N'Yoga' WHEN 3 THEN N'GroupX' WHEN 4 THEN N'PT' ELSE N'Spa' END,N'Benchmark service'
 FROM #service;
 INSERT dbo.BRANCH_SERVICE(branch_id,service_id) SELECT b.id,s.id FROM #branch b CROSS JOIN #service s;
 SELECT n,NEXT VALUE FOR dbo.AmenityIdSequence AS id INTO #amenity FROM #n WHERE n<=24;
 INSERT dbo.AMENITY(amenity_id,name,description) SELECT id,CONCAT(N'Benchmark amenity ',n),N'Synthetic' FROM #amenity;
 INSERT dbo.BRANCH_AMENITY(branch_id,amenity_id,quantity)
 SELECT b.id,a.id,1 FROM #branch b JOIN #amenity a ON a.n<=10;
 INSERT dbo.ACCESS_GATE(branch_id,gate_no) SELECT b.id,g.n FROM #branch b JOIN #n g ON g.n<=3;

 SELECT n,NEXT VALUE FOR dbo.ServicePlanCodeSequence AS id INTO #plan FROM #n WHERE n<=60;
 INSERT dbo.SERVICE_PLAN(plan_code,service_id,name,price,status)
 SELECT CONCAT('PLAN-',p.id),s.id,CONCAT(N'Benchmark plan ',p.n),
        CASE WHEN p.n<=24 THEN CASE p.n%3 WHEN 0 THEN 3000000 WHEN 1 THEN 6000000 ELSE 12000000 END WHEN p.n<=48 THEN 6000000 ELSE 200000 END,N'Đang bán'
 FROM #plan p JOIN #service s ON s.n=CASE WHEN p.n<=24 THEN 1 WHEN p.n<=48 THEN 4 ELSE 5 END;
 INSERT dbo.TERM_PLAN(plan_code,duration_months) SELECT CONCAT('PLAN-',id),12 FROM #plan WHERE n<=24;
 INSERT dbo.PT_PLAN(plan_code,duration_months,session_count) SELECT CONCAT('PLAN-',id),12,100 FROM #plan WHERE n BETWEEN 25 AND 48;
 INSERT dbo.SPA_TICKET(plan_code) SELECT CONCAT('PLAN-',id) FROM #plan WHERE n>48;
 INSERT dbo.TIER(tier_id,tier_name,min_annual_spend,discount_pct)
 VALUES(1,N'Silver',0,0),(2,N'Gold',10000000,5),(3,N'Platinum',20000000,10);

 SELECT n,NEXT VALUE FOR dbo.MemberIdSequence AS id INTO #member FROM #n;
 INSERT dbo.MEMBER(member_id,full_name,phone,email,national_id,gender,dob,reg_date,card_code)
 SELECT id,CONCAT(N'Benchmark member ',n),CONCAT('09',RIGHT(CONCAT('00000000',n),8)),
        CONCAT('benchmark',n,'@example.test'),RIGHT(CONCAT('000000000000',n),12),
        CASE WHEN n%2=0 THEN N'Nữ' ELSE N'Nam' END,'1990-01-01',
        CASE WHEN n<=51000 THEN DATEADD(month,-8,@anchor)
             ELSE DATEADD(month,(n-51001)/1500,@anchor) END,
        CONCAT('BENCH-CARD-',n)
 FROM #member;
 SELECT n,NEXT VALUE FOR dbo.StaffIdSequence AS id INTO #staff FROM #n WHERE n<=1200;
 INSERT dbo.STAFF(staff_id,full_name,phone)
 SELECT id,CONCAT(N'Benchmark staff ',n),CONCAT('08',RIGHT(CONCAT('00000000',n),8)) FROM #staff;
 INSERT dbo.TRAINER(staff_id,avg_rating) SELECT id,NULL FROM #staff WHERE n<=360;
 -- Two adjacent assignments; trainers move branch halfway through the workload.
 INSERT dbo.WORK_ASSIGNMENT(staff_id,start_date,branch_id,end_date,position)
 SELECT s.id,DATEADD(year,-1,@anchor),b.id,DATEADD(day,-1,DATEADD(month,3,@anchor)),
        CASE WHEN s.n<=360 THEN N'HLV' ELSE N'Nhân viên bán hàng' END
 FROM #staff s JOIN #branch b ON b.n=(s.n-1)%12+1
 UNION ALL
 SELECT s.id,DATEADD(month,3,@anchor),b.id,NULL,
        CASE WHEN s.n<=360 THEN N'HLV' ELSE N'Nhân viên bán hàng' END
 FROM #staff s JOIN #branch b ON b.n=CASE WHEN s.n<=360 THEN s.n%12+1 ELSE (s.n-1)%12+1 END;
 INSERT dbo.SALARY_HISTORY(staff_id,effective_date,base_salary)
 SELECT s.id,DATEADD(year,v.y,@anchor),10000000+(v.y+2)*1000000 FROM #staff s CROSS JOIN (VALUES(-2),(-1),(0))v(y);
 INSERT dbo.COMMISSION_RATE([year],[month],rate)
 SELECT YEAR(DATEADD(month,-n+1,DATEFROMPARTS(YEAR(GETDATE()),MONTH(GETDATE()),1))),MONTH(DATEADD(month,-n+1,DATEFROMPARTS(YEAR(GETDATE()),MONTH(GETDATE()),1))),100000 FROM #n WHERE n<=60;
 SELECT n,NEXT VALUE FOR dbo.ProductIdSequence AS id INTO #product FROM #n WHERE n<=500;
 INSERT dbo.PRODUCT(product_id,name,category,price,status)
 SELECT id,CONCAT(N'Benchmark product ',n),N'Phụ kiện',200000,N'Đang bán' FROM #product;
 INSERT dbo.STOCK(branch_id,product_id,quantity) SELECT b.id,p.id,0 FROM #branch b CROSS JOIN #product p;
 COMMIT;
 PRINT 'Parent seed completed. Run 02 in the same calendar month.';
END TRY
BEGIN CATCH
 IF XACT_STATE()<>0 ROLLBACK;
 THROW;
END CATCH;
