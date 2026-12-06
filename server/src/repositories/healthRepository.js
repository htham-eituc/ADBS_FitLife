const { poolPromise } = require('../config/database');

async function getDatabaseHealth() {
  const pool = await poolPromise;
  const result = await pool.request().query(`
    SELECT
      DB_NAME() AS databaseName,
      GETDATE() AS serverTime
  `);

  return result.recordset[0];
}

module.exports = { getDatabaseHealth };
