/* Read-only. Select the disposable benchmark database in SSMS before running. */
SET NOCOUNT ON;
SELECT DB_NAME() AS database_name, SYSDATETIME() AS server_time,
       (SELECT COUNT_BIG(*) FROM dbo.MEMBER) AS member_rows,
       (SELECT COUNT_BIG(*) FROM dbo.MEMBER_PLAN) AS member_plan_rows,
       CASE WHEN EXISTS (SELECT 1 FROM sys.indexes
                         WHERE object_id=OBJECT_ID(N'dbo.MEMBER_PLAN')
                           AND name=N'IX_MEMBER_PLAN_member_start')
            THEN 'PRESENT: stop, baseline is not clean' ELSE 'ABSENT: baseline' END AS proposed_index;

/* Choose one ID with an active plan; record it for both runs. */
SELECT TOP (10) member_id, COUNT(*) AS active_plans
FROM dbo.vw_MemberPlanStatus
WHERE status=N'Còn hiệu lực' AND start_date<=CONVERT(date,GETDATE())
GROUP BY member_id ORDER BY member_id;

/* The application labels members using this view and its current-date logic. */
SELECT COUNT_BIG(*) AS members_expiring_soon
FROM dbo.vw_MemberSummary WHERE status=N'Sắp hết hạn';
