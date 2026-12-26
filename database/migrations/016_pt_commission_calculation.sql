/* Apply after 015. Shared S5 calculation for API and benchmark; safe to rerun.
   Dates are inclusive to support December 9999 without DATEADD overflow. */
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO
CREATE OR ALTER PROCEDURE dbo.usp_GetPtCommissions
    @from_date date,
    @to_date date,
    @branch_id int = NULL
AS
BEGIN
    SET NOCOUNT ON;
    IF @from_date IS NULL OR @to_date IS NULL OR @from_date>@to_date
        THROW 50001, N'Khoảng ngày tính hoa hồng không hợp lệ.', 1;
    IF @branch_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM dbo.BRANCH WHERE branch_id=@branch_id)
        THROW 50004, N'Không tìm thấy chi nhánh.', 1;

    -- Materialize once so validation and aggregation use the same captured rows.
    -- Validate the whole period before branch filtering: an unassigned session
    -- cannot safely be classified as belonging to some other branch.
    SELECT a.appointment_id, a.trainer_id, a.appt_date,
           x.assignment_count, x.branch_id, cr.rate
    INTO #commission_sessions
    FROM dbo.PT_APPOINTMENT a
    OUTER APPLY (
        SELECT COUNT(*) AS assignment_count, MIN(w.branch_id) AS branch_id
        FROM dbo.WORK_ASSIGNMENT w
        WHERE w.staff_id=a.trainer_id AND w.position=N'HLV'
          AND w.start_date<=a.appt_date
          AND (w.end_date IS NULL OR w.end_date>=a.appt_date)
    ) x
    LEFT JOIN dbo.COMMISSION_RATE cr
      ON cr.[year]=YEAR(a.appt_date) AND cr.[month]=MONTH(a.appt_date)
    WHERE a.status=N'Đã hoàn thành' AND a.appt_date>=@from_date AND a.appt_date<=@to_date;

    IF EXISTS (SELECT 1 FROM #commission_sessions WHERE assignment_count<>1)
        THROW 50002, N'Không thể tính hoa hồng: buổi PT thiếu hoặc có nhiều phân công HLV có hiệu lực.', 1;
    IF EXISTS (SELECT 1 FROM #commission_sessions WHERE rate IS NULL)
        THROW 50002, N'Không thể tính hoa hồng: chưa đặt mức hoa hồng cho tháng có buổi PT hoàn thành.', 1;

    SELECT c.trainer_id, s.full_name AS trainer_name, c.branch_id, b.name AS branch_name,
           YEAR(c.appt_date) AS [year], MONTH(c.appt_date) AS [month],
           COUNT(*) AS completed_sessions, c.rate, SUM(c.rate) AS commission
    FROM #commission_sessions c
    JOIN dbo.STAFF s ON s.staff_id=c.trainer_id
    JOIN dbo.BRANCH b ON b.branch_id=c.branch_id
    WHERE @branch_id IS NULL OR c.branch_id=@branch_id
    GROUP BY c.trainer_id, s.full_name, c.branch_id, b.name,
             YEAR(c.appt_date), MONTH(c.appt_date), c.rate
    ORDER BY [year], [month], s.full_name, b.name, c.trainer_id, c.branch_id;
END;
GO
