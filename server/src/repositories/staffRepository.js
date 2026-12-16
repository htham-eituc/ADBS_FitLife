const { sql, poolPromise } = require('../config/database');
const detailSql = `SELECT s.staff_id,s.full_name,s.phone,t.avg_rating,w.branch_id,b.name AS branch_name,w.position,
 CONVERT(char(10),w.start_date,23) AS start_date,
 (SELECT TOP 1 h.base_salary FROM dbo.SALARY_HISTORY h WHERE h.staff_id=s.staff_id ORDER BY h.effective_date DESC) AS base_salary
 FROM dbo.STAFF s LEFT JOIN dbo.TRAINER t ON t.staff_id=s.staff_id
 OUTER APPLY (SELECT TOP 1 * FROM dbo.WORK_ASSIGNMENT w WHERE w.staff_id=s.staff_id AND w.end_date IS NULL ORDER BY w.start_date DESC) w
 LEFT JOIN dbo.BRANCH b ON b.branch_id=w.branch_id`;
const req = async () => (await poolPromise).request();
const idReq = async id => (await req()).input('staff_id',sql.Int,id);
async function getStaff(branchId) {
 const r=await (await req()).input('branch_id',sql.Int,branchId).query(`${detailSql} WHERE @branch_id IS NULL OR w.branch_id=@branch_id ORDER BY s.staff_id`);
 return r.recordset;
}
async function getOne(id) {
 const r=await (await idReq(id)).query(`${detailSql} WHERE s.staff_id=@staff_id`);
 return r.recordset[0] ?? null;
}
async function getHistory(id) {
 const r=await (await idReq(id)).query(`SELECT w.branch_id,b.name AS branch_name,w.position,CONVERT(char(10),w.start_date,23) AS start_date,CONVERT(char(10),w.end_date,23) AS end_date
 FROM dbo.WORK_ASSIGNMENT w JOIN dbo.BRANCH b ON b.branch_id=w.branch_id WHERE w.staff_id=@staff_id ORDER BY w.start_date DESC;
 SELECT CONVERT(char(10),effective_date,23) AS effective_date,base_salary FROM dbo.SALARY_HISTORY WHERE staff_id=@staff_id ORDER BY effective_date DESC`);
 return {assignments:r.recordsets[0],salaries:r.recordsets[1]};
}
async function createStaff(v) {
 const r=await (await req()).input('full_name',sql.NVarChar(150),v.full_name).input('phone',sql.VarChar(20),v.phone)
 .input('branch_id',sql.Int,v.branch_id).input('position',sql.NVarChar(30),v.position)
 .input('start_date',sql.Date,v.start_date).input('base_salary',sql.Decimal(19,2),v.base_salary).execute('dbo.usp_CreateStaff');
 return getOne(r.recordset[0].staff_id);
}
async function updateStaff(id,v) {
 await (await idReq(id)).input('full_name',sql.NVarChar(150),v.full_name).input('phone',sql.VarChar(20),v.phone)
 .input('base_salary',sql.Decimal(19,2),v.base_salary ?? null).input('effective_date',sql.Date,v.effective_date ?? null).execute('dbo.usp_UpdateStaff');
 return getOne(id);
}
async function transfer(id,v) {
 await (await idReq(id)).input('branch_id',sql.Int,v.branch_id).input('position',sql.NVarChar(30),v.position).input('start_date',sql.Date,v.start_date).execute('dbo.usp_TransferStaff');
 return getOne(id);
}
async function endAssignment(id,endDate) {
 await (await idReq(id)).input('end_date',sql.Date,endDate).execute('dbo.usp_EndStaffAssignment');
 return getOne(id);
}
async function remove(id) {await (await idReq(id)).execute('dbo.usp_DeleteStaff');}
module.exports={getStaff,getOne,getHistory,createStaff,updateStaff,transfer,endAssignment,remove};
