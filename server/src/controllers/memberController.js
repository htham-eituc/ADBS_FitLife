const AppError = require('../errors/AppError');
const memberService = require('../services/memberService');

async function getMembers(req, res) {
  const members = await memberService.getMembers();
  return res.json(members);
}

async function getInactiveMembers(req, res) {
  const days = Number(req.query.days ?? 30);
  if (!Number.isInteger(days) || days < 1 || days > 3650) {
    throw new AppError(400, 'Số ngày phải là số nguyên từ 1 đến 3650.');
  }

  const members = await memberService.getInactiveMembers(days);
  return res.json(members);
}

async function getMember(req, res) {
  const member = await memberService.getMember(req.memberId);
  return res.json(member);
}

async function createMember(req, res) {
  const member = await memberService.createMember(req.body);
  return res.status(201).json(member);
}

async function updateMember(req, res) {
  const member = await memberService.updateMember(req.memberId, req.body);
  return res.json(member);
}

async function deleteMember(req, res) {
  await memberService.deleteMember(req.memberId);
  return res.status(204).end();
}

async function getMemberPlans(req, res) {
  const plans = await memberService.getMemberPlans(req.memberId);
  return res.json(plans);
}

module.exports = {
  getMembers,
  getInactiveMembers,
  getMember,
  createMember,
  updateMember,
  deleteMember,
  getMemberPlans,
};
