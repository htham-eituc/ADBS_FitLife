const express=require('express');
const controller=require('../controllers/branchController');
const {validateBody}=require('../middleware/validate');
const {validateBranch}=require('../validators/branchValidator');
const {validateCatalogId}=require('../validators/catalogRules');
const AppError=require('../errors/AppError');
const router=express.Router();
router.param('branchId',(req,res,next,value)=>{
  const result=validateCatalogId(value);
  if(result.error)return next(new AppError(400,result.error));
  req.branchId=result.value;return next();
});
router.get('/branches',controller.getBranches);
router.get('/branches/:branchId',controller.getBranch);
router.post('/branches',validateBody(validateBranch),controller.createBranch);
router.put('/branches/:branchId',validateBody(validateBranch),controller.updateBranch);
router.delete('/branches/:branchId',controller.deleteBranch);
module.exports=router;
