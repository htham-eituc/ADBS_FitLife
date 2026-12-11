const { sql, poolPromise } = require('../config/database');

async function transaction(work) {
  const pool = await poolPromise;
  const databaseTransaction = new sql.Transaction(pool);
  await databaseTransaction.begin(sql.ISOLATION_LEVEL.SERIALIZABLE);
  try {
    const result = await work(databaseTransaction);
    await databaseTransaction.commit();
    return result;
  } catch (error) {
    try {
      await databaseTransaction.rollback();
    } catch {
      // SQL Server may already have rolled back the transaction after a trigger error.
    }

    throw error;
  }
}

module.exports = { transaction };
