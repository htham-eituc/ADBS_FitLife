const memberService = require('../services/memberService');

async function getMembers(req, res) {
  const members = await memberService.getMembers();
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
  getMember,
  createMember,
  updateMember,
  deleteMember,
  getMemberPlans,
};
