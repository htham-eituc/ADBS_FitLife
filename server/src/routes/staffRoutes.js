const express = require('express');
const staffController = require('../controllers/staffController');
const { validateBody, validateStaffBranchQuery } = require('../middleware/validate');
const { validateStaff, validateBranchId } = require('../validators/staffValidator');
const AppError=require('../errors/AppError');

const router = express.Router();
const validId=(req,res,next)=>{const id=Number(req.params.id);if(!Number.isInteger(id)||id<1||id>2147483647)return next(new AppError(400,'Mã nhân viên không hợp lệ.'));next();};
const validDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const validText=(v,max)=>typeof v==='string'&&v.trim().length>0&&v.trim().length<=max;
const positions=['Quản lý chi nhánh','Lễ tân','Nhân viên bán hàng','HLV'];
const validUpdate=(req,res,next)=>{const v=req.body||{};if(!validText(v.full_name,150)||!validText(v.phone,20)||!/^\d[\d ]{7,19}$/.test(v.phone.trim())||(v.base_salary!=null&&(!Number.isFinite(v.base_salary)||v.base_salary<=0||!validDate(v.effective_date))))return next(new AppError(400,'Dữ liệu nhân viên không hợp lệ.'));next();};
const validTransfer=(req,res,next)=>{const v=req.body||{};if(!Number.isInteger(v.branch_id)||v.branch_id<1||!positions.includes(v.position)||!validDate(v.start_date))return next(new AppError(400,'Dữ liệu điều chuyển không hợp lệ.'));next();};
const validEnd=(req,res,next)=>{if(!validDate(req.body?.end_date))return next(new AppError(400,'Ngày nghỉ không hợp lệ.'));next();};
router.param('id',validId);

router.get('/staff', validateStaffBranchQuery(validateBranchId), staffController.getStaff);
router.post('/staff', validateBody(validateStaff), staffController.createStaff);
router.get('/staff/:id', staffController.getOne);
router.get('/staff/:id/history', staffController.history);
router.put('/staff/:id',validUpdate, staffController.update);
router.post('/staff/:id/transfer',validTransfer, staffController.transfer);
router.post('/staff/:id/end-assignment',validEnd, staffController.end);
router.delete('/staff/:id', staffController.remove);

module.exports = router;
