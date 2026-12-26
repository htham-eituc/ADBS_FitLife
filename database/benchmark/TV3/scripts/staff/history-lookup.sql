/* Read-only lookup used by the history-plan screenshots.
   Select the benchmark database; change the sample ID/date for another dataset. */
SET NOCOUNT ON;
DECLARE @staff_id INT=7000, @as_of DATE='2026-12-25';
IF NOT EXISTS (SELECT 1 FROM dbo.STAFF WHERE staff_id=@staff_id)
    THROW 51000, 'Select an existing staff ID in the benchmark database.', 1;
SET STATISTICS IO ON;
SET STATISTICS TIME ON;
SELECT @staff_id AS staff_id,@as_of AS lookup_date,w.branch_id,h.base_salary
FROM (VALUES (1)) source(n)
OUTER APPLY (
    SELECT branch_id FROM dbo.WORK_ASSIGNMENT
    WHERE staff_id=@staff_id AND start_date<=@as_of
      AND (end_date IS NULL OR end_date>=@as_of)
) w
OUTER APPLY (
    SELECT TOP (1) base_salary FROM dbo.SALARY_HISTORY
    WHERE staff_id=@staff_id AND effective_date<=@as_of
    ORDER BY effective_date DESC
) h;
SET STATISTICS IO OFF;
SET STATISTICS TIME OFF;
