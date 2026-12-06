/*
  Small, fictional demonstration dataset for 001_create_schema.sql.
  Run ONCE in an empty test database after creating the schema. Select that
  database in SSMS; this script does not select or create a database.
  All dates are fixed in 2026, so plan statuses become historical over time.
  There are 5 services and 3 tiers because those domains are fixed. Other
  counts vary where relationships require more rows (notably stock).
*/
SET NOCOUNT ON;
SET XACT_ABORT ON;
SET ANSI_NULLS ON;
SET ANSI_PADDING ON;
SET ANSI_WARNINGS ON;
SET ARITHABORT ON;
SET CONCAT_NULL_YIELDS_NULL ON;
SET QUOTED_IDENTIFIER ON;
SET NUMERIC_ROUNDABORT OFF;

BEGIN TRY
    BEGIN TRANSACTION;

    -- The seed expects all project tables to be empty. Avoid mixing fixtures
    -- with existing data or silently changing existing records.
    IF EXISTS (SELECT 1 FROM dbo.BRANCH) OR EXISTS (SELECT 1 FROM dbo.SERVICE)
       OR EXISTS (SELECT 1 FROM dbo.MEMBER) OR EXISTS (SELECT 1 FROM dbo.STAFF)
       OR EXISTS (SELECT 1 FROM dbo.PRODUCT) OR EXISTS (SELECT 1 FROM dbo.TIER)
       OR EXISTS (SELECT 1 FROM dbo.AMENITY) OR EXISTS (SELECT 1 FROM dbo.COMMISSION_RATE)
        THROW 50001, 'Seed requires an empty project schema.', 1;

    DECLARE @n TABLE (n INT PRIMARY KEY);
    INSERT INTO @n (n) VALUES (1),(2),(3),(4),(5),(6),(7),(8),(9),(10);

    INSERT INTO dbo.BRANCH (branch_id, name, street, ward, city, open_time, close_time, capacity, status)
    SELECT n, CONCAT(N'FitLife chi nhánh ', n), CONCAT(N'Đường ', n),
           N'Phường mẫu', N'Thành phố Hồ Chí Minh', '06:00', '22:00', 100, N'Mở cửa'
    FROM @n;
    INSERT INTO dbo.BRANCH_PHONE (branch_id, phone)
    SELECT n, CONCAT('028', RIGHT(CONCAT('0000000', n), 7)) FROM @n;
    INSERT INTO dbo.SERVICE (service_id, name, description) VALUES
        (1,N'Gym',N'Dịch vụ tập luyện thể hình'),
        (2,N'Yoga',N'Lớp tập yoga'),
        (3,N'GroupX',N'Lớp tập nhóm'),
        (4,N'PT',N'Dịch vụ huấn luyện cá nhân'),
        (5,N'Spa',N'Dịch vụ chăm sóc và thư giãn');
    -- Every branch offers all five services.
    INSERT INTO dbo.BRANCH_SERVICE (branch_id, service_id)
    SELECT b.n, s.service_id FROM @n b CROSS JOIN dbo.SERVICE s;
    INSERT INTO dbo.AMENITY (amenity_id, name, description)
    SELECT n, CONCAT(N'Tiện ích ', n), CONCAT(N'Mô tả mẫu cho tiện ích ', n) FROM @n;
    INSERT INTO dbo.BRANCH_AMENITY (branch_id, amenity_id, quantity)
    SELECT n, n, 1 FROM @n;
    INSERT INTO dbo.ACCESS_GATE (branch_id, gate_no)
    SELECT n, 1 FROM @n;

    -- Three disjoint plan subtypes, ten examples each.
    INSERT INTO dbo.SERVICE_PLAN (plan_code, service_id, name, price, status)
    SELECT CONCAT('TERM', RIGHT(CONCAT('00',n),2)), 1, CONCAT(N'Gói Gym ',n), 300000, N'Đang bán' FROM @n
    UNION ALL SELECT CONCAT('PT', RIGHT(CONCAT('00',n),2)), 4, CONCAT(N'Gói PT ',n), 500000, N'Đang bán' FROM @n
    UNION ALL SELECT CONCAT('SPA', RIGHT(CONCAT('00',n),2)), 5, CONCAT(N'Vé Spa ',n), 100000, N'Đang bán' FROM @n;
    INSERT INTO dbo.TERM_PLAN (plan_code, duration_months)
    SELECT CONCAT('TERM', RIGHT(CONCAT('00',n),2)), 12 FROM @n;
    INSERT INTO dbo.PT_PLAN (plan_code, duration_months, session_count)
    SELECT CONCAT('PT', RIGHT(CONCAT('00',n),2)), 12, 10 FROM @n;
    INSERT INTO dbo.SPA_TICKET (plan_code)
    SELECT CONCAT('SPA', RIGHT(CONCAT('00',n),2)) FROM @n;

    INSERT INTO dbo.MEMBER (member_id, full_name, phone, email, national_id, gender, dob, reg_date, card_code)
    SELECT n, CONCAT(N'Hội viên ', n), CONCAT('09', RIGHT(CONCAT('00000000',n),8)),
           CONCAT('member',n,'@example.com'), RIGHT(CONCAT('000000000000',n),12),
           CASE WHEN n % 2 = 0 THEN N'Nữ' ELSE N'Nam' END,
           '1990-01-01', '2025-12-01', CONCAT('CARD', RIGHT(CONCAT('000',n),3)) FROM @n;
    INSERT INTO dbo.TIER (tier_id, tier_name, min_annual_spend, discount_pct) VALUES
        (1,N'Silver',0,0),(2,N'Gold',10000000,5),(3,N'Platinum',20000000,10);

    -- Each branch has a manager, trainer and sales employee.
    INSERT INTO dbo.STAFF (staff_id, full_name, phone)
    SELECT n, CONCAT(N'Quản lý ',n), CONCAT('08',RIGHT(CONCAT('00000000',n),8)) FROM @n
    UNION ALL SELECT n+10, CONCAT(N'Huấn luyện viên ',n), CONCAT('08',RIGHT(CONCAT('00000000',n+10),8)) FROM @n
    UNION ALL SELECT n+20, CONCAT(N'Nhân viên bán hàng ',n), CONCAT('08',RIGHT(CONCAT('00000000',n+20),8)) FROM @n;
    INSERT INTO dbo.TRAINER (staff_id, avg_rating) SELECT n+10, 5 FROM @n;
    INSERT INTO dbo.WORK_ASSIGNMENT (staff_id, start_date, branch_id, end_date, position)
    SELECT n, '2025-01-01', n, NULL, N'Quản lý chi nhánh' FROM @n
    UNION ALL SELECT n+10, '2025-01-01', n, NULL, N'HLV' FROM @n
    UNION ALL SELECT n+20, '2025-01-01', n, NULL, N'Nhân viên bán hàng' FROM @n;
    INSERT INTO dbo.SALARY_HISTORY (staff_id, effective_date, base_salary)
    SELECT staff_id, '2025-01-01', 10000000 FROM dbo.STAFF;
    INSERT INTO dbo.COMMISSION_RATE ([year], [month], rate)
    SELECT 2026, n, 100000 FROM @n
    UNION ALL SELECT 2026, 11, 100000 UNION ALL SELECT 2026, 12, 100000;

    INSERT INTO dbo.PRODUCT (product_id, name, category, price, status)
    SELECT n, CONCAT(N'Sản phẩm ',n), N'Phụ kiện', 100000, N'Đang bán' FROM @n;
    -- Every branch receives 20 of every product. Each branch sells one unit
    -- of its matching product, so the stock balance is 19 for that pair.
    INSERT INTO dbo.STOCK_RECEIPT (receipt_id, branch_id, staff_id, received_at)
    SELECT n, n, n+20, '2025-12-31T09:00:00' FROM @n;
    INSERT INTO dbo.STOCK_RECEIPT_LINE (receipt_id, line_no, product_id, quantity, import_price)
    SELECT b.n, p.n, p.n, 20, 50000 FROM @n b CROSS JOIN @n p;
    INSERT INTO dbo.STOCK (branch_id, product_id, quantity)
    SELECT b.n, p.n, CASE WHEN b.n = p.n THEN 19 ELSE 20 END FROM @n b CROSS JOIN @n p;

    -- Four fully paid invoices per member, all created before usage.
    -- IDs 1..10 sell term plans, 11..20 PT, 21..30 spa, 31..40 products.
    INSERT INTO dbo.INVOICE (invoice_id, member_id, branch_id, staff_id, applied_tier_id, created_at, status, payment_method, discount, paid_at)
    SELECT n + category.offset_id, n, n, n+20, 1, '2026-01-01T08:00:00', N'Đã thanh toán', N'Tiền mặt', 0, '2026-01-01T08:05:00'
    FROM @n CROSS JOIN (VALUES (0),(10),(20),(30)) category(offset_id);
    INSERT INTO dbo.INVOICE_LINE (invoice_id, line_no, quantity, unit_price, invoice_line_type)
    SELECT n, 1, 1, 300000, 'PLAN_LINE' FROM @n
    UNION ALL SELECT n+10, 1, 1, 500000, 'PLAN_LINE' FROM @n
    UNION ALL SELECT n+20, 1, 1, 100000, 'PLAN_LINE' FROM @n
    UNION ALL SELECT n+30, 1, 1, 100000, 'PRODUCT_LINE' FROM @n;
    INSERT INTO dbo.PLAN_LINE (invoice_id, line_no, plan_code)
    SELECT n, 1, CONCAT('TERM',RIGHT(CONCAT('00',n),2)) FROM @n
    UNION ALL SELECT n+10, 1, CONCAT('PT',RIGHT(CONCAT('00',n),2)) FROM @n
    UNION ALL SELECT n+20, 1, CONCAT('SPA',RIGHT(CONCAT('00',n),2)) FROM @n;
    INSERT INTO dbo.PRODUCT_LINE (invoice_id, line_no, product_id)
    SELECT n+30, 1, n FROM @n;
    INSERT INTO dbo.PAYMENT_TXN (txn_id, invoice_id, amount, result, txn_time)
    SELECT i.invoice_id, i.invoice_id, l.unit_price, N'Thành công', i.paid_at
    FROM dbo.INVOICE i JOIN dbo.INVOICE_LINE l ON l.invoice_id = i.invoice_id;
    INSERT INTO dbo.POINT_TRANSACTION (txn_id, invoice_id, points, created_at)
    SELECT i.invoice_id, i.invoice_id, CONVERT(BIGINT, FLOOR(l.unit_price / 100000)), i.paid_at
    FROM dbo.INVOICE i JOIN dbo.INVOICE_LINE l ON l.invoice_id = i.invoice_id;
    INSERT INTO dbo.MEMBER_YEAR_STAT (member_id, [year], points, spending)
    SELECT n, 2026, 10, 1000000 FROM @n;

    -- Ten term plans, ten PT plans (one session completed), ten spa tickets used.
    INSERT INTO dbo.MEMBER_PLAN (member_plan_id, member_id, plan_code, start_date, remaining_sessions, status)
    SELECT n, n, CONCAT('TERM',RIGHT(CONCAT('00',n),2)), '2026-01-01', NULL, N'Còn hiệu lực' FROM @n
    UNION ALL SELECT n+10, n, CONCAT('PT',RIGHT(CONCAT('00',n),2)), '2026-01-01', 9, N'Còn hiệu lực' FROM @n
    UNION ALL SELECT n+20, n, CONCAT('SPA',RIGHT(CONCAT('00',n),2)), '2026-01-01', 0, N'Đã dùng hết' FROM @n;
    -- PT visit covers the entire 09:00-10:00 appointment; spa visit is separate.
    INSERT INTO dbo.CHECKIN (checkin_id, member_id, branch_id, entry_gate_no, check_in_time, exit_gate_no, check_out_time)
    SELECT n, n, n, 1, '2026-01-10T08:50:00', 1, '2026-01-10T10:10:00' FROM @n
    UNION ALL SELECT n+10, n, n, 1, '2026-01-11T09:00:00', 1, '2026-01-11T10:00:00' FROM @n;
    INSERT INTO dbo.SPA_USAGE (member_plan_id, used_at)
    SELECT n+20, '2026-01-11T09:30:00' FROM @n;
    INSERT INTO dbo.PT_APPOINTMENT (appointment_id, member_plan_id, trainer_id, branch_id, appt_date, start_time, status, completed_at)
    SELECT n, n+10, n+10, n, '2026-01-10', '09:00', N'Đã hoàn thành', '2026-01-10T10:00:00' FROM @n;
    INSERT INTO dbo.TRAINER_REVIEW (appointment_id, rating, comment, reviewed_at)
    SELECT n, 5, N'Buổi tập tốt', '2026-01-11T10:00:00' FROM @n;

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
