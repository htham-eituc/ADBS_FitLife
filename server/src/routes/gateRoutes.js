const express=require('express');
const AppError=require('../errors/AppError');
const service=require('../services/gateService');
const validator=require('../validators/gateValidator');
const {isPositiveId,isObject}=require('../validators/validationRules');
const router=express.Router();
const parseId=value=>{if(!validator.id(value))throw new AppError(400,'Mã chi nhánh hoặc hội viên không hợp lệ.');return Number(value);};
router.get('/gate-context',async(req,res)=>res.json(await service.context(parseId(req.query.branch_id))));
router.get('/check-ins',async(req,res)=>{
 const branch=req.query.branch_id===undefined?null:parseId(req.query.branch_id);
 const member=req.query.member_id===undefined?null:parseId(req.query.member_id);
 if(branch===null&&member===null)throw new AppError(400,'Chọn chi nhánh hoặc hội viên.');
 res.json(await service.visits(branch,member));
});
router.post('/gate-scans',async(req,res)=>{
 const result=validator.scan(req.body);if(result.error)throw new AppError(400,result.error);
 res.status(201).json(await service.scan(req.body));
});
router.post('/branches/:branchId/gates',async(req,res)=>{
 const branch=parseId(req.params.branchId);
 if(!isObject(req.body)||!isPositiveId(req.body.gate_no)||Object.keys(req.body).some(key=>key!=='gate_no'))throw new AppError(400,'Số cửa phải là số nguyên dương.');
 await service.saveGate(branch,req.body.gate_no);res.status(201).json({branch_id:branch,gate_no:req.body.gate_no});
});
router.delete('/branches/:branchId/gates/:gateNo',async(req,res)=>{await service.saveGate(parseId(req.params.branchId),parseId(req.params.gateNo),true);res.status(204).end();});
router.post('/members/:memberId/spa-usage',async(req,res)=>{
 if(!isObject(req.body)||!isPositiveId(req.body.member_plan_id)||Object.keys(req.body).some(key=>key!=='member_plan_id'))throw new AppError(400,'Chọn vé Spa hợp lệ.');
 res.status(201).json(await service.useSpa(parseId(req.params.memberId),req.body.member_plan_id));
});
module.exports=router;
