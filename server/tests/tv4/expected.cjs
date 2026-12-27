// Read-only reference data for the browser tests. Use the same connection as Express.
const { poolPromise } = require('../../src/config/database');

async function main() {
  const pool = await poolPromise;
  try {
    const { recordsets } = await pool.request().query(`
      SET NOCOUNT ON;
      DECLARE @member int, @year int, @now datetime2 = SYSDATETIME();
      SELECT TOP 1 @member=i.member_id, @year=YEAR(p.created_at)
      FROM dbo.POINT_TRANSACTION p JOIN dbo.INVOICE i ON i.invoice_id=p.invoice_id
      GROUP BY i.member_id,YEAR(p.created_at)
      ORDER BY COUNT(*) DESC, YEAR(p.created_at) DESC, i.member_id;

      SELECT DB_NAME() db, @member member_id, @year yr;
      SELECT i.invoice_id, CONVERT(char(10),i.paid_at,23) paid, b.branch_id, b.name,
             SUM(l.quantity*l.unit_price)-i.discount net
      FROM dbo.INVOICE i JOIN dbo.BRANCH b ON b.branch_id=i.branch_id
      JOIN dbo.INVOICE_LINE l ON l.invoice_id=i.invoice_id
      WHERE i.status=N'Đã thanh toán'
      GROUP BY i.invoice_id,i.paid_at,b.branch_id,b.name,i.discount;

      SELECT s.plan_code, s.name, SUM(l.quantity) qty, SUM(l.quantity*l.unit_price) gross,
             SUM(CASE WHEN i.paid_at BETWEEN DATEADD(month,-6,@now) AND @now THEN l.quantity END) recent_qty,
             SUM(CASE WHEN i.paid_at BETWEEN DATEADD(month,-6,@now) AND @now THEN l.quantity*l.unit_price END) recent
      FROM dbo.PLAN_LINE p JOIN dbo.SERVICE_PLAN s ON s.plan_code=p.plan_code
      JOIN dbo.INVOICE_LINE l ON l.invoice_id=p.invoice_id AND l.line_no=p.line_no
      JOIN dbo.INVOICE i ON i.invoice_id=l.invoice_id
      WHERE i.status=N'Đã thanh toán'
      GROUP BY s.plan_code,s.name ORDER BY qty DESC,gross DESC,s.plan_code;

      SELECT s.name, SUM(l.quantity) qty, SUM(l.quantity*l.unit_price) gross
      FROM dbo.PRODUCT_LINE p JOIN dbo.PRODUCT s ON s.product_id=p.product_id
      JOIN dbo.INVOICE_LINE l ON l.invoice_id=p.invoice_id AND l.line_no=p.line_no
      JOIN dbo.INVOICE i ON i.invoice_id=l.invoice_id
      WHERE i.status=N'Đã thanh toán'
      GROUP BY s.product_id,s.name ORDER BY qty DESC,gross DESC,CONVERT(varchar(30),s.product_id);

      SELECT tier_name, min_annual_spend minimum, discount_pct pct
      FROM dbo.TIER ORDER BY min_annual_spend;
      SELECT m.member_id,COALESCE(y.spending,0) spending,COALESCE(y.points,0) points
      FROM dbo.MEMBER m LEFT JOIN dbo.MEMBER_YEAR_STAT y
      ON y.member_id=m.member_id AND y.[year]=@year;

      SELECT CONVERT(varchar(10),p.created_at,103) stamp,b.name,p.points,i.invoice_id
      FROM dbo.POINT_TRANSACTION p JOIN dbo.INVOICE i ON i.invoice_id=p.invoice_id
      JOIN dbo.BRANCH b ON b.branch_id=i.branch_id
      WHERE i.member_id=@member AND YEAR(p.created_at)=@year
      ORDER BY p.created_at DESC,p.txn_id DESC;
    `);
    process.stdout.write(JSON.stringify(recordsets));
  } finally {
    await pool.close();
  }
}

main().catch(error => { console.error(error.message); process.exitCode = 1; });
