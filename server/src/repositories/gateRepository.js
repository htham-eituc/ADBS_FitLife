const { sql, poolPromise } = require('../config/database');

async function getGates(branchId) {
  const pool = await poolPromise;
  const request = pool.request();
  let where = '';

  if (branchId !== null) {
    request.input('branchId', sql.Int, branchId);
    where = 'WHERE branch_id = @branchId';
  }

  const result = await request.query(`
    SELECT * FROM dbo.vw_AccessGateSummary ${where}
    ORDER BY branch_id, gate_no;
  `);
  return result.recordset;
}

async function getGate(branchId, gateNo) {
  const pool = await poolPromise;
  const result = await pool.request()
    .input('branchId', sql.Int, branchId)
    .input('gateNo', sql.Int, gateNo)
    .query('SELECT * FROM dbo.vw_AccessGateSummary WHERE branch_id = @branchId AND gate_no = @gateNo;');
  return result.recordset[0] || null;
}

// Số cửa kế tiếp do stored procedure cấp.
async function createGate(gate) {
  const pool = await poolPromise;
  const result = await pool.request()
    .input('branch_id', sql.Int, gate.branch_id)
    .input('description', sql.NVarChar(100), gate.description ?? null)
    .execute('dbo.usp_CreateAccessGate');
  return result.recordset[0];
}

async function updateGate(branchId, gateNo, gate) {
  const pool = await poolPromise;
  const result = await pool.request()
    .input('branchId', sql.Int, branchId)
    .input('gateNo', sql.Int, gateNo)
    .input('status', sql.NVarChar(20), gate.status)
    .input('description', sql.NVarChar(100), gate.description?.trim() || null)
    .query(`
      UPDATE dbo.ACCESS_GATE
      SET status = @status, description = @description
      WHERE branch_id = @branchId AND gate_no = @gateNo;
    `);
  return result.rowsAffected[0] ? getGate(branchId, gateNo) : null;
}

async function deleteGate(branchId, gateNo) {
  const pool = await poolPromise;
  const result = await pool.request()
    .input('branchId', sql.Int, branchId)
    .input('gateNo', sql.Int, gateNo)
    .query('DELETE FROM dbo.ACCESS_GATE WHERE branch_id = @branchId AND gate_no = @gateNo;');
  return result.rowsAffected[0] > 0;
}

module.exports = { getGates, getGate, createGate, updateGate, deleteGate };
