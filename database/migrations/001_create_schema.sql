/*
  FitLife Hub initial schema. Run once in the intended EMPTY database,
  selected in SSMS before execution. This script does not create or select a database.
  IDs are supplied by the application; monetary values use DECIMAL(19,2).
  Unicode text and Vietnamese status values require this file to be saved as UTF-8.
  Cross-table, temporal, concurrency and reconciliation rules need additional logic.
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

    CREATE TABLE dbo.BRANCH (
        branch_id INT NOT NULL CONSTRAINT PK_BRANCH PRIMARY KEY,
        name NVARCHAR(150) NOT NULL, street NVARCHAR(200) NOT NULL,
        ward NVARCHAR(100) NOT NULL, city NVARCHAR(100) NOT NULL,
        open_time TIME(0) NOT NULL, close_time TIME(0) NOT NULL,
        capacity INT NOT NULL, status NVARCHAR(20) NOT NULL,
        CONSTRAINT CK_BRANCH_hours CHECK (open_time < close_time),
        CONSTRAINT CK_BRANCH_capacity CHECK (capacity > 0),
        CONSTRAINT CK_BRANCH_status CHECK (status IN (N'Mở cửa', N'Tạm đóng'))
    );
    CREATE TABLE dbo.SERVICE (
        service_id INT NOT NULL CONSTRAINT PK_SERVICE PRIMARY KEY,
        description NVARCHAR(300),
        name NVARCHAR(30) NOT NULL CONSTRAINT UQ_SERVICE_name UNIQUE,
        CONSTRAINT CK_SERVICE_name CHECK (name IN (N'Gym', N'Yoga', N'GroupX', N'PT', N'Spa'))
    );
    CREATE TABLE dbo.AMENITY (
        amenity_id INT NOT NULL CONSTRAINT PK_AMENITY PRIMARY KEY,
        name NVARCHAR(150) NOT NULL,
        description NVARCHAR(300)
    );
    CREATE TABLE dbo.BRANCH_PHONE (
        branch_id INT NOT NULL, phone VARCHAR(20) NOT NULL,
        CONSTRAINT PK_BRANCH_PHONE PRIMARY KEY (branch_id, phone),
        CONSTRAINT FK_BRANCH_PHONE_BRANCH FOREIGN KEY (branch_id) REFERENCES dbo.BRANCH(branch_id)
    );
    CREATE TABLE dbo.BRANCH_SERVICE (
        branch_id INT NOT NULL, service_id INT NOT NULL,
        CONSTRAINT PK_BRANCH_SERVICE PRIMARY KEY (branch_id, service_id),
        CONSTRAINT FK_BRANCH_SERVICE_BRANCH FOREIGN KEY (branch_id) REFERENCES dbo.BRANCH(branch_id),
        CONSTRAINT FK_BRANCH_SERVICE_SERVICE FOREIGN KEY (service_id) REFERENCES dbo.SERVICE(service_id)
    );
    CREATE TABLE dbo.BRANCH_AMENITY (
        branch_id INT NOT NULL, amenity_id INT NOT NULL,
        quantity INT NOT NULL,
        CONSTRAINT PK_BRANCH_AMENITY PRIMARY KEY (branch_id, amenity_id),
        CONSTRAINT FK_BRANCH_AMENITY_BRANCH FOREIGN KEY (branch_id) REFERENCES dbo.BRANCH(branch_id),
        CONSTRAINT FK_BRANCH_AMENITY_AMENITY FOREIGN KEY (amenity_id) REFERENCES dbo.AMENITY(amenity_id)
    );
    CREATE TABLE dbo.ACCESS_GATE (
        branch_id INT NOT NULL, gate_no INT NOT NULL,
        CONSTRAINT PK_ACCESS_GATE PRIMARY KEY (branch_id, gate_no),
        CONSTRAINT FK_ACCESS_GATE_BRANCH FOREIGN KEY (branch_id) REFERENCES dbo.BRANCH(branch_id)
    );
    CREATE TABLE dbo.SERVICE_PLAN (
        plan_code VARCHAR(30) NOT NULL CONSTRAINT PK_SERVICE_PLAN PRIMARY KEY,
        service_id INT NOT NULL, name NVARCHAR(150) NOT NULL,
        price DECIMAL(19,2) NOT NULL, status NVARCHAR(20) NOT NULL,
        CONSTRAINT FK_SERVICE_PLAN_SERVICE FOREIGN KEY (service_id) REFERENCES dbo.SERVICE(service_id),
        CONSTRAINT CK_SERVICE_PLAN_price CHECK (price > 0),
        CONSTRAINT CK_SERVICE_PLAN_status CHECK (status IN (N'Đang bán', N'Ngừng bán'))
    );
    CREATE TABLE dbo.TERM_PLAN (
        plan_code VARCHAR(30) NOT NULL CONSTRAINT PK_TERM_PLAN PRIMARY KEY,
        duration_months INT NOT NULL,
        CONSTRAINT FK_TERM_PLAN_PLAN FOREIGN KEY (plan_code) REFERENCES dbo.SERVICE_PLAN(plan_code),
        CONSTRAINT CK_TERM_PLAN_duration CHECK (duration_months IN (3, 6, 12))
    );
    CREATE TABLE dbo.PT_PLAN (
        plan_code VARCHAR(30) NOT NULL CONSTRAINT PK_PT_PLAN PRIMARY KEY,
        duration_months INT NOT NULL, session_count INT NOT NULL,
        CONSTRAINT FK_PT_PLAN_PLAN FOREIGN KEY (plan_code) REFERENCES dbo.SERVICE_PLAN(plan_code),
        CONSTRAINT CK_PT_PLAN_duration CHECK (duration_months > 0),
        CONSTRAINT CK_PT_PLAN_sessions CHECK (session_count > 0)
    );
    CREATE TABLE dbo.SPA_TICKET (
        plan_code VARCHAR(30) NOT NULL CONSTRAINT PK_SPA_TICKET PRIMARY KEY,
        CONSTRAINT FK_SPA_TICKET_PLAN FOREIGN KEY (plan_code) REFERENCES dbo.SERVICE_PLAN(plan_code)
    );
    CREATE TABLE dbo.MEMBER (
        member_id INT NOT NULL CONSTRAINT PK_MEMBER PRIMARY KEY,
        full_name NVARCHAR(150) NOT NULL,
        phone VARCHAR(20) NOT NULL CONSTRAINT UQ_MEMBER_phone UNIQUE,
        email VARCHAR(254) NOT NULL CONSTRAINT UQ_MEMBER_email UNIQUE,
        national_id VARCHAR(30) NOT NULL CONSTRAINT UQ_MEMBER_national_id UNIQUE,
        gender NVARCHAR(10) NOT NULL, dob DATE NOT NULL, reg_date DATE NOT NULL,
        card_code VARCHAR(50) NOT NULL CONSTRAINT UQ_MEMBER_card UNIQUE,
        CONSTRAINT CK_MEMBER_gender CHECK (gender IN (N'Nam', N'Nữ', N'Khác')),
        CONSTRAINT CK_MEMBER_age CHECK (dob <= DATEADD(year, -16, reg_date))
    );
    CREATE TABLE dbo.MEMBER_PLAN (
        member_plan_id INT NOT NULL CONSTRAINT PK_MEMBER_PLAN PRIMARY KEY,
        member_id INT NOT NULL, plan_code VARCHAR(30) NOT NULL,
        start_date DATE NOT NULL, remaining_sessions INT NULL, status NVARCHAR(20) NOT NULL,
        CONSTRAINT FK_MEMBER_PLAN_MEMBER FOREIGN KEY (member_id) REFERENCES dbo.MEMBER(member_id),
        CONSTRAINT FK_MEMBER_PLAN_PLAN FOREIGN KEY (plan_code) REFERENCES dbo.SERVICE_PLAN(plan_code),
        CONSTRAINT CK_MEMBER_PLAN_sessions CHECK (remaining_sessions IS NULL OR remaining_sessions >= 0),
        CONSTRAINT CK_MEMBER_PLAN_status CHECK (status IN (N'Còn hiệu lực', N'Đã dùng hết', N'Hết hạn'))
    );
    CREATE TABLE dbo.TIER (
        tier_id INT NOT NULL CONSTRAINT PK_TIER PRIMARY KEY,
        tier_name NVARCHAR(20) NOT NULL CONSTRAINT UQ_TIER_name UNIQUE,
        min_annual_spend DECIMAL(19,2) NOT NULL CONSTRAINT UQ_TIER_threshold UNIQUE,
        discount_pct DECIMAL(5,2) NOT NULL,
        CONSTRAINT CK_TIER_name CHECK (tier_name IN (N'Silver', N'Gold', N'Platinum')),
        CONSTRAINT CK_TIER_threshold CHECK ((tier_name = N'Silver' AND min_annual_spend = 0) OR (tier_name IN (N'Gold', N'Platinum') AND min_annual_spend > 0)),
        CONSTRAINT CK_TIER_discount CHECK (discount_pct BETWEEN 0 AND 100)
    );
    CREATE TABLE dbo.MEMBER_YEAR_STAT (
        member_id INT NOT NULL, [year] SMALLINT NOT NULL,
        points BIGINT NOT NULL, spending DECIMAL(19,2) NOT NULL,
        CONSTRAINT PK_MEMBER_YEAR_STAT PRIMARY KEY (member_id, [year]),
        CONSTRAINT FK_MEMBER_YEAR_STAT_MEMBER FOREIGN KEY (member_id) REFERENCES dbo.MEMBER(member_id),
        CONSTRAINT CK_MEMBER_YEAR_STAT_year CHECK ([year] BETWEEN 1 AND 9999),
        CONSTRAINT CK_MEMBER_YEAR_STAT_values CHECK (points >= 0 AND spending >= 0)
    );
    CREATE TABLE dbo.STAFF (
        staff_id INT NOT NULL CONSTRAINT PK_STAFF PRIMARY KEY,
        full_name NVARCHAR(150) NOT NULL, phone VARCHAR(20) NOT NULL
    );
    CREATE TABLE dbo.TRAINER (
        staff_id INT NOT NULL CONSTRAINT PK_TRAINER PRIMARY KEY,
        avg_rating DECIMAL(4,2) NULL,
        CONSTRAINT FK_TRAINER_STAFF FOREIGN KEY (staff_id) REFERENCES dbo.STAFF(staff_id),
        CONSTRAINT CK_TRAINER_rating CHECK (avg_rating IS NULL OR avg_rating BETWEEN 1 AND 5)
    );
    CREATE TABLE dbo.WORK_ASSIGNMENT (
        staff_id INT NOT NULL, start_date DATE NOT NULL, branch_id INT NOT NULL,
        end_date DATE NULL, position NVARCHAR(30) NOT NULL,
        CONSTRAINT PK_WORK_ASSIGNMENT PRIMARY KEY (staff_id, start_date),
        CONSTRAINT FK_WORK_ASSIGNMENT_STAFF FOREIGN KEY (staff_id) REFERENCES dbo.STAFF(staff_id),
        CONSTRAINT FK_WORK_ASSIGNMENT_BRANCH FOREIGN KEY (branch_id) REFERENCES dbo.BRANCH(branch_id),
        CONSTRAINT CK_WORK_ASSIGNMENT_dates CHECK (end_date IS NULL OR end_date >= start_date),
        CONSTRAINT CK_WORK_ASSIGNMENT_position CHECK (position IN (N'Quản lý chi nhánh', N'Lễ tân', N'Nhân viên bán hàng', N'HLV'))
    );
    CREATE TABLE dbo.SALARY_HISTORY (
        staff_id INT NOT NULL, effective_date DATE NOT NULL, base_salary DECIMAL(19,2) NOT NULL,
        CONSTRAINT PK_SALARY_HISTORY PRIMARY KEY (staff_id, effective_date),
        CONSTRAINT FK_SALARY_HISTORY_STAFF FOREIGN KEY (staff_id) REFERENCES dbo.STAFF(staff_id),
        CONSTRAINT CK_SALARY_HISTORY_salary CHECK (base_salary > 0)
    );
    CREATE TABLE dbo.COMMISSION_RATE (
        [year] SMALLINT NOT NULL, [month] TINYINT NOT NULL, rate DECIMAL(19,2) NOT NULL,
        CONSTRAINT PK_COMMISSION_RATE PRIMARY KEY ([year], [month]),
        CONSTRAINT CK_COMMISSION_RATE_year CHECK ([year] BETWEEN 1 AND 9999),
        CONSTRAINT CK_COMMISSION_RATE_month CHECK ([month] BETWEEN 1 AND 12),
        CONSTRAINT CK_COMMISSION_RATE_rate CHECK (rate >= 0)
    );
    CREATE TABLE dbo.PRODUCT (
        product_id INT NOT NULL CONSTRAINT PK_PRODUCT PRIMARY KEY,
        name NVARCHAR(150) NOT NULL, category NVARCHAR(100) NOT NULL,
        price DECIMAL(19,2) NOT NULL, status NVARCHAR(20) NOT NULL,
        CONSTRAINT CK_PRODUCT_price CHECK (price > 0),
        CONSTRAINT CK_PRODUCT_status CHECK (status IN (N'Đang bán', N'Ngừng bán'))
    );
    CREATE TABLE dbo.STOCK (
        branch_id INT NOT NULL, product_id INT NOT NULL, quantity INT NOT NULL,
        CONSTRAINT PK_STOCK PRIMARY KEY (branch_id, product_id),
        CONSTRAINT FK_STOCK_BRANCH FOREIGN KEY (branch_id) REFERENCES dbo.BRANCH(branch_id),
        CONSTRAINT FK_STOCK_PRODUCT FOREIGN KEY (product_id) REFERENCES dbo.PRODUCT(product_id),
        CONSTRAINT CK_STOCK_quantity CHECK (quantity >= 0)
    );
    CREATE TABLE dbo.INVOICE (
        invoice_id INT NOT NULL CONSTRAINT PK_INVOICE PRIMARY KEY,
        member_id INT NOT NULL, branch_id INT NOT NULL, staff_id INT NOT NULL,
        applied_tier_id INT NOT NULL, created_at DATETIME2(0) NOT NULL,
        status NVARCHAR(20) NOT NULL, payment_method NVARCHAR(20) NULL,
        discount DECIMAL(19,2) NOT NULL, paid_at DATETIME2(0) NULL,
        CONSTRAINT FK_INVOICE_MEMBER FOREIGN KEY (member_id) REFERENCES dbo.MEMBER(member_id),
        CONSTRAINT FK_INVOICE_BRANCH FOREIGN KEY (branch_id) REFERENCES dbo.BRANCH(branch_id),
        CONSTRAINT FK_INVOICE_STAFF FOREIGN KEY (staff_id) REFERENCES dbo.STAFF(staff_id),
        CONSTRAINT FK_INVOICE_TIER FOREIGN KEY (applied_tier_id) REFERENCES dbo.TIER(tier_id),
        CONSTRAINT CK_INVOICE_discount CHECK (discount >= 0),
        CONSTRAINT CK_INVOICE_payment CHECK (
            (status = N'Chờ thanh toán' AND payment_method IS NULL AND paid_at IS NULL) OR
            (status = N'Đã thanh toán' AND payment_method IS NOT NULL AND payment_method IN (N'Tiền mặt', N'Mô phỏng') AND paid_at IS NOT NULL AND paid_at >= created_at)
        )
    );
    CREATE TABLE dbo.PAYMENT_TXN (
        txn_id INT NOT NULL CONSTRAINT PK_PAYMENT_TXN PRIMARY KEY,
        invoice_id INT NOT NULL, amount DECIMAL(19,2) NOT NULL,
        result NVARCHAR(20) NOT NULL, txn_time DATETIME2(0) NOT NULL,
        CONSTRAINT FK_PAYMENT_TXN_INVOICE FOREIGN KEY (invoice_id) REFERENCES dbo.INVOICE(invoice_id),
        CONSTRAINT CK_PAYMENT_TXN_amount CHECK (amount >= 0),
        CONSTRAINT CK_PAYMENT_TXN_result CHECK (result IN (N'Thành công', N'Thất bại'))
    );
    CREATE UNIQUE INDEX UX_PAYMENT_TXN_success ON dbo.PAYMENT_TXN(invoice_id) WHERE result = N'Thành công';
    CREATE TABLE dbo.INVOICE_LINE (
        invoice_id INT NOT NULL, line_no INT NOT NULL, quantity INT NOT NULL,
        unit_price DECIMAL(19,2) NOT NULL, invoice_line_type VARCHAR(20) NOT NULL,
        CONSTRAINT PK_INVOICE_LINE PRIMARY KEY (invoice_id, line_no),
        CONSTRAINT FK_INVOICE_LINE_INVOICE FOREIGN KEY (invoice_id) REFERENCES dbo.INVOICE(invoice_id),
        CONSTRAINT CK_INVOICE_LINE_quantity CHECK (quantity > 0),
        CONSTRAINT CK_INVOICE_LINE_price CHECK (unit_price > 0),
        CONSTRAINT CK_INVOICE_LINE_type CHECK (invoice_line_type IN ('PLAN_LINE', 'PRODUCT_LINE'))
    );
    CREATE TABLE dbo.PLAN_LINE (
        invoice_id INT NOT NULL, line_no INT NOT NULL, plan_code VARCHAR(30) NOT NULL,
        CONSTRAINT PK_PLAN_LINE PRIMARY KEY (invoice_id, line_no),
        CONSTRAINT FK_PLAN_LINE_LINE FOREIGN KEY (invoice_id, line_no) REFERENCES dbo.INVOICE_LINE(invoice_id, line_no),
        CONSTRAINT FK_PLAN_LINE_PLAN FOREIGN KEY (plan_code) REFERENCES dbo.SERVICE_PLAN(plan_code)
    );
    CREATE TABLE dbo.PRODUCT_LINE (
        invoice_id INT NOT NULL, line_no INT NOT NULL, product_id INT NOT NULL,
        CONSTRAINT PK_PRODUCT_LINE PRIMARY KEY (invoice_id, line_no),
        CONSTRAINT FK_PRODUCT_LINE_LINE FOREIGN KEY (invoice_id, line_no) REFERENCES dbo.INVOICE_LINE(invoice_id, line_no),
        CONSTRAINT FK_PRODUCT_LINE_PRODUCT FOREIGN KEY (product_id) REFERENCES dbo.PRODUCT(product_id)
    );
    CREATE TABLE dbo.POINT_TRANSACTION (
        txn_id INT NOT NULL CONSTRAINT PK_POINT_TRANSACTION PRIMARY KEY,
        invoice_id INT NOT NULL CONSTRAINT UQ_POINT_TRANSACTION_invoice UNIQUE,
        points BIGINT NOT NULL, created_at DATETIME2(0) NOT NULL,
        CONSTRAINT FK_POINT_TRANSACTION_INVOICE FOREIGN KEY (invoice_id) REFERENCES dbo.INVOICE(invoice_id),
        CONSTRAINT CK_POINT_TRANSACTION_points CHECK (points >= 0)
    );
    CREATE TABLE dbo.STOCK_RECEIPT (
        receipt_id INT NOT NULL CONSTRAINT PK_STOCK_RECEIPT PRIMARY KEY,
        branch_id INT NOT NULL, staff_id INT NOT NULL, received_at DATETIME2(0) NOT NULL,
        CONSTRAINT FK_STOCK_RECEIPT_BRANCH FOREIGN KEY (branch_id) REFERENCES dbo.BRANCH(branch_id),
        CONSTRAINT FK_STOCK_RECEIPT_STAFF FOREIGN KEY (staff_id) REFERENCES dbo.STAFF(staff_id)
    );
    CREATE TABLE dbo.STOCK_RECEIPT_LINE (
        receipt_id INT NOT NULL, line_no INT NOT NULL, product_id INT NOT NULL,
        quantity INT NOT NULL, import_price DECIMAL(19,2) NOT NULL,
        CONSTRAINT PK_STOCK_RECEIPT_LINE PRIMARY KEY (receipt_id, line_no),
        CONSTRAINT FK_STOCK_RECEIPT_LINE_RECEIPT FOREIGN KEY (receipt_id) REFERENCES dbo.STOCK_RECEIPT(receipt_id),
        CONSTRAINT FK_STOCK_RECEIPT_LINE_PRODUCT FOREIGN KEY (product_id) REFERENCES dbo.PRODUCT(product_id),
        CONSTRAINT CK_STOCK_RECEIPT_LINE_values CHECK (quantity > 0 AND import_price > 0)
    );
    CREATE TABLE dbo.CHECKIN (
        checkin_id INT NOT NULL CONSTRAINT PK_CHECKIN PRIMARY KEY,
        member_id INT NOT NULL, branch_id INT NOT NULL, entry_gate_no INT NOT NULL,
        check_in_time DATETIME2(0) NOT NULL, exit_gate_no INT NULL, check_out_time DATETIME2(0) NULL,
        CONSTRAINT FK_CHECKIN_MEMBER FOREIGN KEY (member_id) REFERENCES dbo.MEMBER(member_id),
        CONSTRAINT FK_CHECKIN_ENTRY FOREIGN KEY (branch_id, entry_gate_no) REFERENCES dbo.ACCESS_GATE(branch_id, gate_no),
        CONSTRAINT FK_CHECKIN_EXIT FOREIGN KEY (branch_id, exit_gate_no) REFERENCES dbo.ACCESS_GATE(branch_id, gate_no),
        CONSTRAINT CK_CHECKIN_exit CHECK ((exit_gate_no IS NULL AND check_out_time IS NULL) OR
            (exit_gate_no IS NOT NULL AND check_out_time IS NOT NULL AND check_out_time >= check_in_time))
    );
    CREATE UNIQUE INDEX UX_CHECKIN_open_member ON dbo.CHECKIN(member_id) WHERE check_out_time IS NULL;
    CREATE TABLE dbo.SPA_USAGE (
        member_plan_id INT NOT NULL CONSTRAINT PK_SPA_USAGE PRIMARY KEY,
        used_at DATETIME2(0) NOT NULL,
        CONSTRAINT FK_SPA_USAGE_MEMBER_PLAN FOREIGN KEY (member_plan_id) REFERENCES dbo.MEMBER_PLAN(member_plan_id)
    );
    CREATE TABLE dbo.PT_APPOINTMENT (
        appointment_id INT NOT NULL CONSTRAINT PK_PT_APPOINTMENT PRIMARY KEY,
        member_plan_id INT NOT NULL, trainer_id INT NOT NULL, branch_id INT NOT NULL,
        appt_date DATE NOT NULL, start_time TIME(0) NOT NULL,
        status NVARCHAR(20) NOT NULL, completed_at DATETIME2(0) NULL,
        CONSTRAINT FK_PT_APPOINTMENT_PLAN FOREIGN KEY (member_plan_id) REFERENCES dbo.MEMBER_PLAN(member_plan_id),
        CONSTRAINT FK_PT_APPOINTMENT_TRAINER FOREIGN KEY (trainer_id) REFERENCES dbo.TRAINER(staff_id),
        CONSTRAINT FK_PT_APPOINTMENT_BRANCH FOREIGN KEY (branch_id) REFERENCES dbo.BRANCH(branch_id),
        CONSTRAINT CK_PT_APPOINTMENT_start CHECK (DATEPART(minute, start_time) = 0 AND DATEPART(second, start_time) = 0),
        CONSTRAINT CK_PT_APPOINTMENT_status CHECK (
            (status IN (N'Đã đặt', N'Hủy') AND completed_at IS NULL) OR
            (status = N'Đã hoàn thành' AND completed_at IS NOT NULL))
    );
    CREATE UNIQUE INDEX UX_PT_APPOINTMENT_trainer_slot ON dbo.PT_APPOINTMENT(trainer_id, appt_date, start_time) WHERE status <> N'Hủy';
    CREATE TABLE dbo.TRAINER_REVIEW (
        appointment_id INT NOT NULL CONSTRAINT PK_TRAINER_REVIEW PRIMARY KEY,
        rating TINYINT NOT NULL, comment NVARCHAR(2000) NULL, reviewed_at DATETIME2(0) NOT NULL,
        CONSTRAINT FK_TRAINER_REVIEW_APPOINTMENT FOREIGN KEY (appointment_id) REFERENCES dbo.PT_APPOINTMENT(appointment_id),
        CONSTRAINT CK_TRAINER_REVIEW_rating CHECK (rating BETWEEN 1 AND 5)
    );

    COMMIT TRANSACTION;
END TRY
BEGIN CATCH
    IF XACT_STATE() <> 0 ROLLBACK TRANSACTION;
    THROW;
END CATCH;
