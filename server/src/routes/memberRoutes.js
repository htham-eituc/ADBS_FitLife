const express = require('express');
const memberController = require('../controllers/memberController');
const { validateBody } = require('../middleware/validate');
const { validateMember, validateMemberId } = require('../validators/memberValidator');
const AppError = require('../errors/AppError');

const router = express.Router();

router.param('memberId', (req, res, next, value) => {
  const result = validateMemberId(value);
  if (result.error) {
    return next(new AppError(400, result.error));
  }

  req.memberId = result.value;
  return next();
});

router.get('/members', memberController.getMembers);
router.get('/members/inactive', memberController.getInactiveMembers);
router.get('/members/:memberId', memberController.getMember);
router.post('/members', validateBody(validateMember), memberController.createMember);
router.put('/members/:memberId', validateBody(validateMember), memberController.updateMember);
router.delete('/members/:memberId', memberController.deleteMember);
router.get('/members/:memberId/plans', memberController.getMemberPlans);

module.exports = router;
