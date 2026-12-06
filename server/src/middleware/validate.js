const AppError = require('../errors/AppError');

function validateBody(validator) {
  return (req, res, next) => {
    const { error } = validator(req.body || {});

    if (error) {
      return next(new AppError(400, error));
    }

    return next();
  };
}

function validateStaffBranchQuery(validator) {
  return (req, res, next) => {
    const { error, value } = validator(req.query.branch_id);

    if (error) {
      return next(new AppError(400, error));
    }

    req.branchId = value;
    return next();
  };
}

module.exports = { validateBody, validateStaffBranchQuery };
