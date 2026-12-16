const { sql, poolPromise } = require('../config/database');
async function request(filters) {
  const pool = await poolPromise;
  return pool.request().input('branch', sql.Int, filters.branchId).input('member', sql.Int, filters.memberId)
    .input('from', sql.Date, filters.from).input('to', sql.Date, filters.to).input('year', sql.Int, filters.year).input('grain', sql.VarChar(7), filters.grain || 'day');
}
async function finance(filters) {
  const r = await request(filters);
  const result = await r.query(`
    SELECT i.invoice_id,i.branch_id,b.name AS branch_name,i.paid_at,i.discount,
      totals.subtotal,totals.subtotal-i.discount AS revenue
    INTO #paid FROM dbo.INVOICE i JOIN dbo.BRANCH b ON b.branch_id=i.branch_id
    CROSS APPLY (SELECT COALESCE(SUM(CONVERT(decimal(19,2),quantity)*unit_price),0) AS subtotal FROM dbo.INVOICE_LINE WHERE invoice_id=i.invoice_id) totals
    WHERE i.status=N'Đã thanh toán' AND (@branch IS NULL OR i.branch_id=@branch)
      AND (@from IS NULL OR i.paid_at>=@from) AND (@to IS NULL OR i.paid_at<DATEADD(day,1,@to));
    SELECT COUNT(*) AS invoices,COALESCE(SUM(revenue),0) AS revenue,COALESCE(SUM(discount),0) AS discount FROM #paid;
    SELECT branch_id,branch_name,COUNT(*) AS invoices,SUM(revenue) AS revenue FROM #paid GROUP BY branch_id,branch_name ORDER BY revenue DESC,branch_id;
    SELECT CASE WHEN @grain='quarter' THEN CONCAT(YEAR(paid_at),'-Q',DATEPART(quarter,paid_at)) ELSE LEFT(CONVERT(char(10),paid_at,23),CASE @grain WHEN 'month' THEN 7 WHEN 'year' THEN 4 ELSE 10 END) END AS day,SUM(revenue) AS revenue FROM #paid GROUP BY CASE WHEN @grain='quarter' THEN CONCAT(YEAR(paid_at),'-Q',DATEPART(quarter,paid_at)) ELSE LEFT(CONVERT(char(10),paid_at,23),CASE @grain WHEN 'month' THEN 7 WHEN 'year' THEN 4 ELSE 10 END) END ORDER BY day;
    SELECT CASE WHEN pl.product_id IS NOT NULL THEN 'product' ELSE 'plan' END AS kind,
      COALESCE(CONVERT(varchar(30),pl.product_id),sp.plan_code) AS item_id,COALESCE(p.name,s.name) AS name,
      SUM(CONVERT(bigint,l.quantity)) AS quantity,SUM(CONVERT(decimal(19,2),l.quantity)*l.unit_price) AS gross_revenue
    FROM #paid i JOIN dbo.INVOICE_LINE l ON l.invoice_id=i.invoice_id
    LEFT JOIN dbo.PRODUCT_LINE pl ON pl.invoice_id=l.invoice_id AND pl.line_no=l.line_no
    LEFT JOIN dbo.PRODUCT p ON p.product_id=pl.product_id
    LEFT JOIN dbo.PLAN_LINE sp ON sp.invoice_id=l.invoice_id AND sp.line_no=l.line_no
    LEFT JOIN dbo.SERVICE_PLAN s ON s.plan_code=sp.plan_code
    GROUP BY CASE WHEN pl.product_id IS NOT NULL THEN 'product' ELSE 'plan' END,COALESCE(CONVERT(varchar(30),pl.product_id),sp.plan_code),COALESCE(p.name,s.name)
    ORDER BY quantity DESC,gross_revenue DESC,item_id;
    SELECT t.tier_id,t.tier_name,t.min_annual_spend,t.discount_pct,COUNT(m.member_id) AS members
    FROM dbo.TIER t LEFT JOIN (SELECT m.member_id,chosen.tier_id FROM dbo.MEMBER m
      OUTER APPLY (SELECT TOP (1) tier_id FROM dbo.TIER WHERE min_annual_spend<=COALESCE((SELECT spending FROM dbo.MEMBER_YEAR_STAT WHERE member_id=m.member_id AND [year]=@year),0) ORDER BY min_annual_spend DESC) chosen) m ON m.tier_id=t.tier_id
    GROUP BY t.tier_id,t.tier_name,t.min_annual_spend,t.discount_pct ORDER BY t.min_annual_spend;
    SELECT p.txn_id,p.invoice_id,i.member_id,m.full_name AS member_name,b.name AS branch_name,
      p.amount,p.result,CONVERT(varchar(19),p.txn_time,126) AS txn_time,i.payment_method
    FROM dbo.PAYMENT_TXN p JOIN dbo.INVOICE i ON i.invoice_id=p.invoice_id
    JOIN dbo.MEMBER m ON m.member_id=i.member_id JOIN dbo.BRANCH b ON b.branch_id=i.branch_id
    WHERE (@branch IS NULL OR i.branch_id=@branch) AND (@from IS NULL OR p.txn_time>=@from)
      AND (@to IS NULL OR p.txn_time<DATEADD(day,1,@to))
    ORDER BY p.txn_time DESC,p.txn_id DESC;
    SELECT sp.plan_code, s.name, SUM(CONVERT(bigint,l.quantity)) AS quantity,
      SUM(CONVERT(decimal(19,2),l.quantity)*l.unit_price) AS gross_revenue
    FROM dbo.INVOICE i JOIN dbo.INVOICE_LINE l ON l.invoice_id=i.invoice_id
    JOIN dbo.PLAN_LINE sp ON sp.invoice_id=l.invoice_id AND sp.line_no=l.line_no
    JOIN dbo.SERVICE_PLAN s ON s.plan_code=sp.plan_code
    WHERE i.status=N'Đã thanh toán' AND i.paid_at>=DATEADD(month,-6,SYSDATETIME())
      AND i.paid_at<=SYSDATETIME() AND (@branch IS NULL OR i.branch_id=@branch)
    GROUP BY sp.plan_code,s.name ORDER BY gross_revenue DESC,sp.plan_code;
    DROP TABLE #paid;
  `);
  return { summary: result.recordsets[0][0], branches: result.recordsets[1], daily: result.recordsets[2], popular: result.recordsets[3], tiers: result.recordsets[4], payments: result.recordsets[5], topPlansSixMonths: result.recordsets[6] };
}
async function operations(filters) {
  const r = await request(filters);
  const result = await r.query(`
    DECLARE @date date=COALESCE(@from,CAST(GETDATE() AS date));
    SELECT b.branch_id,b.name AS branch_name,b.capacity,h.hour,
      (SELECT COUNT(*) FROM dbo.CHECKIN c WHERE c.branch_id=b.branch_id
       AND c.check_in_time < DATEADD(hour,h.hour+1,CAST(@date AS datetime2))
       AND c.check_in_time >= DATEADD(hour,h.hour,CAST(@date AS datetime2))) AS entries,
      (SELECT COUNT(*) FROM dbo.CHECKIN c WHERE c.branch_id=b.branch_id
       AND c.check_in_time <= DATEADD(hour,h.hour,CAST(@date AS datetime2))
       AND (c.check_out_time IS NULL OR c.check_out_time > DATEADD(hour,h.hour,CAST(@date AS datetime2)))) AS inside_at_start
    FROM dbo.BRANCH b CROSS JOIN (VALUES(0),(1),(2),(3),(4),(5),(6),(7),(8),(9),(10),(11),(12),(13),(14),(15),(16),(17),(18),(19),(20),(21),(22),(23)) h(hour)
    WHERE @branch IS NULL OR b.branch_id=@branch ORDER BY b.branch_id,h.hour;
    SELECT b.branch_id,b.name AS branch_name,p.product_id,p.name,p.status,s.quantity
    FROM dbo.STOCK s JOIN dbo.BRANCH b ON b.branch_id=s.branch_id JOIN dbo.PRODUCT p ON p.product_id=s.product_id
    WHERE @branch IS NULL OR b.branch_id=@branch ORDER BY b.branch_id,s.quantity,p.name;
    SELECT a.branch_id,b.name AS branch_name,a.trainer_id,s.full_name AS trainer_name,
      COUNT(*) AS completed_sessions,AVG(CONVERT(decimal(10,2),r.rating)) AS average_rating
    FROM dbo.PT_APPOINTMENT a JOIN dbo.BRANCH b ON b.branch_id=a.branch_id JOIN dbo.STAFF s ON s.staff_id=a.trainer_id
    LEFT JOIN dbo.TRAINER_REVIEW r ON r.appointment_id=a.appointment_id
    WHERE a.status=N'Đã hoàn thành' AND (@branch IS NULL OR a.branch_id=@branch)
      AND (@from IS NULL OR a.appt_date>=@from) AND (@to IS NULL OR a.appt_date<=@to)
    GROUP BY a.branch_id,b.name,a.trainer_id,s.full_name ORDER BY b.name,s.full_name;
  `);
  return { occupancy: result.recordsets[0], inventory: result.recordsets[1], trainers: result.recordsets[2] };
}
async function loyalty(filters) {
  const r = await request(filters);
  const result = await r.query(`
    SELECT m.member_id,m.full_name,COALESCE(y.points,0) AS points,COALESCE(y.spending,0) AS spending,
      currentTier.tier_name,currentTier.discount_pct,nextTier.tier_name AS next_tier,nextTier.min_annual_spend AS next_threshold
    FROM dbo.MEMBER m LEFT JOIN dbo.MEMBER_YEAR_STAT y ON y.member_id=m.member_id AND y.[year]=@year
    OUTER APPLY (SELECT TOP (1) * FROM dbo.TIER WHERE min_annual_spend<=COALESCE(y.spending,0) ORDER BY min_annual_spend DESC) currentTier
    OUTER APPLY (SELECT TOP (1) * FROM dbo.TIER WHERE min_annual_spend>COALESCE(y.spending,0) ORDER BY min_annual_spend) nextTier
    WHERE m.member_id=@member;
    SELECT p.txn_id,p.invoice_id,p.points,CONVERT(varchar(19),p.created_at,126) AS created_at,b.name AS branch_name
    FROM dbo.POINT_TRANSACTION p JOIN dbo.INVOICE i ON i.invoice_id=p.invoice_id JOIN dbo.BRANCH b ON b.branch_id=i.branch_id
    WHERE i.member_id=@member AND p.created_at>=DATEFROMPARTS(@year,1,1) AND p.created_at<DATEFROMPARTS(@year+1,1,1)
    ORDER BY p.created_at DESC,p.txn_id DESC;
    SELECT tier_id,tier_name,min_annual_spend,discount_pct FROM dbo.TIER ORDER BY min_annual_spend;
  `);
  return { member: result.recordsets[0][0] || null, history: result.recordsets[1], tiers: result.recordsets[2], year: filters.year };
}
module.exports = { finance, loyalty, operations };
