/* Apply after 011. Reapply after 003 if the members/plans schema is recreated. */
SET ANSI_NULLS ON;
SET QUOTED_IDENTIFIER ON;
GO
CREATE OR ALTER VIEW dbo.vw_MemberPlanStatus
AS
SELECT
    mp.member_plan_id,
    mp.member_id,
    mp.plan_code,
    sp.name AS plan_name,
    s.name AS service_name,
    CASE
        WHEN tp.plan_code IS NOT NULL THEN N'Gói thời hạn'
        WHEN pt.plan_code IS NOT NULL THEN N'Gói PT'
        WHEN st.plan_code IS NOT NULL THEN N'Vé Spa'
        ELSE N'Khác'
    END AS plan_type,
    mp.start_date,
    d.duration_months,
    DATEADD(day, -1, DATEADD(month, d.duration_months, mp.start_date)) AS end_date,
    mp.remaining_sessions,
    mp.status AS stored_status,
    CASE
        WHEN mp.status <> N'Còn hiệu lực' THEN mp.status
        WHEN mp.start_date > CAST(GETDATE() AS DATE) THEN N'Chưa bắt đầu'
        WHEN mp.remaining_sessions = 0 THEN N'Đã dùng hết'
        WHEN st.plan_code IS NOT NULL AND EXISTS (
            SELECT 1 FROM dbo.SPA_USAGE u WHERE u.member_plan_id = mp.member_plan_id
        ) THEN N'Đã dùng hết'
        WHEN d.duration_months IS NOT NULL
             AND CAST(GETDATE() AS DATE) >= DATEADD(month, d.duration_months, mp.start_date)
            THEN N'Hết hạn'
        ELSE N'Còn hiệu lực'
    END AS status
FROM dbo.MEMBER_PLAN mp
JOIN dbo.SERVICE_PLAN sp ON sp.plan_code = mp.plan_code
JOIN dbo.SERVICE s ON s.service_id = sp.service_id
LEFT JOIN dbo.TERM_PLAN tp ON tp.plan_code = mp.plan_code
LEFT JOIN dbo.PT_PLAN pt ON pt.plan_code = mp.plan_code
LEFT JOIN dbo.SPA_TICKET st ON st.plan_code = mp.plan_code
CROSS APPLY (SELECT COALESCE(tp.duration_months, pt.duration_months) AS duration_months) d;
GO

CREATE OR ALTER PROCEDURE dbo.usp_RefreshMemberPlanStatus
    @member_id INT = NULL
AS
BEGIN
    SET NOCOUNT ON;

    UPDATE mp
    SET status = v.status
    FROM dbo.MEMBER_PLAN mp
    JOIN dbo.vw_MemberPlanStatus v ON v.member_plan_id = mp.member_plan_id
    WHERE mp.status = N'Còn hiệu lực'
      AND v.status IN (N'Hết hạn',N'Đã dùng hết')
      AND (@member_id IS NULL OR mp.member_id = @member_id);
END;
GO


CREATE OR ALTER VIEW dbo.vw_MemberSummary
AS
SELECT
    m.member_id,
    m.full_name,
    m.phone,
    m.email,
    m.national_id,
    m.gender,
    CONVERT(CHAR(10), m.dob, 23) AS dob,
    CONVERT(CHAR(10), m.reg_date, 23) AS reg_date,
    m.card_code,
    t.tier_name,
    t.discount_pct,
    COALESCE(ys.spending, 0) AS year_spending,
    COALESCE(ys.points, 0) AS year_points,
    COALESCE(p.plan_count, 0) AS plan_count,
    COALESCE(p.active_plan_count, 0) AS active_plan_count,
    p.active_plan_names,
    CONVERT(CHAR(10), p.next_end_date, 23) AS next_end_date,
    c.last_check_in,
    CASE
        WHEN COALESCE(p.active_plan_count, 0) = 0 AND COALESCE(p.future_plan_count, 0) > 0 THEN N'Chưa bắt đầu'
        WHEN COALESCE(p.active_plan_count, 0) = 0 AND COALESCE(p.plan_count, 0) > 0 THEN N'Hết hạn'
        WHEN COALESCE(p.active_plan_count, 0) = 0 THEN N'Chưa có gói'
        WHEN p.next_end_date < DATEADD(day, 14, CAST(GETDATE() AS DATE)) THEN N'Sắp hết hạn'
        ELSE N'Còn hiệu lực'
    END AS status
FROM dbo.MEMBER m
OUTER APPLY (
    SELECT spending, points
    FROM dbo.MEMBER_YEAR_STAT
    WHERE member_id = m.member_id AND [year] = YEAR(GETDATE())
) ys
CROSS APPLY (
    SELECT TOP (1) tier_name, discount_pct
    FROM dbo.TIER
    WHERE min_annual_spend <= COALESCE(ys.spending, 0)
    ORDER BY min_annual_spend DESC
) t
OUTER APPLY (
    SELECT
        COUNT(*) AS plan_count,
        SUM(CASE WHEN v.status = N'Chưa bắt đầu' THEN 1 ELSE 0 END) AS future_plan_count,
        SUM(CASE WHEN v.status = N'Còn hiệu lực' THEN 1 ELSE 0 END) AS active_plan_count,
        STRING_AGG(CASE WHEN v.status = N'Còn hiệu lực' THEN v.plan_name END, N', ') AS active_plan_names,
        MIN(CASE WHEN v.status = N'Còn hiệu lực' THEN v.end_date END) AS next_end_date
    FROM dbo.vw_MemberPlanStatus v
    WHERE v.member_id = m.member_id
) p
OUTER APPLY (
    SELECT MAX(check_in_time) AS last_check_in
    FROM dbo.CHECKIN
    WHERE member_id = m.member_id
) c;
GO

