const { sql, poolPromise } = require('../config/database');

async function getCheckins(filters) {
  const pool = await poolPromise;
  const result = await pool.request()
    .input('branch_id', sql.Int, filters.branchId)
    .input('member_id', sql.Int, filters.memberId)
    .input('visit_date', sql.Date, filters.date)
    .input('from_hour', sql.Int, filters.fromHour)
    .input('to_hour', sql.Int, filters.toHour)
    .input('is_open', sql.Bit, filters.open)
    .input('limit', sql.Int, filters.limit)
    .execute('dbo.usp_GetCheckins');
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
