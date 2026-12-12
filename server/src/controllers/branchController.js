const service = require('../services/branchService');
async function getBranches(req,res) { return res.json(await service.getBranches()); }
async function getBranch(req,res) { return res.json(await service.getBranch(req.branchId)); }
async function createBranch(req,res) { return res.status(201).json(await service.saveBranch(null,req.body)); }
async function updateBranch(req,res) { return res.json(await service.saveBranch(req.branchId,req.body)); }
async function deleteBranch(req,res) { await service.deleteBranch(req.branchId); return res.status(204).end(); }
module.exports = { getBranches, getBranch, createBranch, updateBranch, deleteBranch };
