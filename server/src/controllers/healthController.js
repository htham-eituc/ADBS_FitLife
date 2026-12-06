const healthService = require('../services/healthService');

async function getHealth(req, res) {
  const databaseHealth = await healthService.getHealth();

  return res.json({
    status: 'ok',
    database: databaseHealth.databaseName,
    serverTime: databaseHealth.serverTime,
  });
}

module.exports = { getHealth };
