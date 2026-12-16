const staffService = require('../services/staffService');

async function getStaff(req, res) {
  const staff = await staffService.getStaff(req.branchId);
  return res.json(staff);
}

async function createStaff(req, res) {
  const staff = await staffService.createStaff(req.body);
  return res.status(201).json(staff);
}

const getOne=async(req,res)=>res.json(await staffService.getOne(Number(req.params.id)));
const history=async(req,res)=>res.json(await staffService.getHistory(Number(req.params.id)));
const update=async(req,res)=>res.json(await staffService.updateStaff(Number(req.params.id),req.body));
const transfer=async(req,res)=>res.json(await staffService.transfer(Number(req.params.id),req.body));
const end=async(req,res)=>res.json(await staffService.endAssignment(Number(req.params.id),req.body.end_date));
const remove=async(req,res)=>{await staffService.remove(Number(req.params.id));res.status(204).end();};
module.exports = { getStaff, createStaff,getOne,history,update,transfer,end,remove };
