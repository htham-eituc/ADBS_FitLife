const AppError = require('../errors/AppError');
const healthRepository = require('../repositories/healthRepository');

async function getHealth() {
  try {
    return await healthRepository.getDatabaseHealth();
  } catch (error) {
    throw new AppError(503, 'Database health check failed', {
      cause: error,
      responseBody: { status: 'error' },
    });
  }
}

module.exports = { getHealth };
