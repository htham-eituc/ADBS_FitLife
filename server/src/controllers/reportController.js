const service = require('../services/reportService');
const { filters } = require('../validators/reportValidator');
const handler = operation => async (req,res,next) => {
  try { res.json(await service[operation](filters(req.query))); } catch(error) { next(error); }
};
module.exports = { finance: handler('finance'), operations: handler('operations'), loyalty: handler('loyalty') };
