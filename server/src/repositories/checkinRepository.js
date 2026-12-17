const { sql, poolPromise } = require('../config/database');

async function getCheckins(filters) {
  const pool = await poolPromise;
  const request = pool.request().input('limit', sql.Int, filters.limit);
  const conditions = [];

  if (filters.branchId !== null) {
    request.input('branchId', sql.Int, filters.branchId);
    conditions.push('branch_id = @branchId');
  }

  if (filters.memberId !== null) {
    request.input('memberId', sql.Int, filters.memberId);
    conditions.push('member_id = @memberId');
  }

  if (filters.date !== null) {
    request.input('visitDate', sql.Char(10), filters.date);
    conditions.push('visit_date = @visitDate');
  }

  if (filters.fromHour !== null) {
    request.input('fromHour', sql.Int, filters.fromHour);
    conditions.push('DATEPART(hour, check_in_time) >= @fromHour');
  }

  if (filters.toHour !== null) {
    request.input('toHour', sql.Int, filters.toHour);
    conditions.push('DATEPART(hour, check_in_time) < @toHour');
  }

  if (filters.open !== null) {
    conditions.push(filters.open ? 'check_out_time IS NULL' : 'check_out_time IS NOT NULL');
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const result = await request.query(`
    SELECT TOP (@limit) * FROM dbo.vw_CheckinHistory ${where}
    ORDER BY check_in_time DESC, checkin_id DESC;
  `);
  return result.recordset;
}

async function getSummary(branchId) {
  const pool = await poolPromise;
  const result = await pool.request()
    .input('branchId', sql.Int, branchId)
    .query('SELECT * FROM dbo.vw_BranchOccupancy WHERE branch_id = @branchId;');
  return result.recordset[0] || null;
}

function scanInputs(request, scan) {
  return request
    .input('branch_id', sql.Int, scan.branch_id)
    .input('gate_no', sql.Int, scan.gate_no)
    .input('card_code', sql.VarChar(50), scan.card_code ?? null)
    .input('member_id', sql.Int, scan.member_id ?? null);
}

// Mọi điều kiện cho vào/ra nằm trong stored procedure.
async function checkIn(scan) {
  const pool = await poolPromise;
  const result = await scanInputs(pool.request(), scan).execute('dbo.usp_GateCheckIn');
  return result.recordset[0];
}

async function checkOut(scan) {
  const pool = await poolPromise;
  const result = await scanInputs(pool.request(), scan).execute('dbo.usp_GateCheckOut');
  return result.recordset[0];
}

module.exports = { getCheckins, getSummary, checkIn, checkOut };
