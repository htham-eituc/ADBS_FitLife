const { sql, poolPromise } = require('../config/database');
async function context(branchId) {
 const pool=await poolPromise;
 const result=await pool.request().input('branch_id',sql.Int,branchId).execute('dbo.usp_GetGateContext');
 return {...result.recordsets[0][0],gates:result.recordsets[1]};
}
async function visits(branchId,memberId) {
 const pool=await poolPromise;
 return (await pool.request().input('branch_id',sql.Int,branchId).input('member_id',sql.Int,memberId).execute('dbo.usp_ListCheckins')).recordset;
}
async function scan(input) {
 const pool=await poolPromise;
 return (await pool.request().input('branch_id',sql.Int,input.branch_id).input('gate_no',sql.Int,input.gate_no)
  .input('card_code',sql.VarChar(50),input.card_code.trim()).input('direction',sql.VarChar(3),input.direction).execute('dbo.usp_ScanGate')).recordset[0];
}
async function saveGate(branchId,gateNo,remove=false) {
 const pool=await poolPromise;
 await pool.request().input('branch_id',sql.Int,branchId).input('gate_no',sql.Int,gateNo).input('remove',sql.Bit,remove).execute('dbo.usp_SaveAccessGate');
}
async function useSpa(memberId,planId) {
 const pool=await poolPromise;
 return (await pool.request().input('member_id',sql.Int,memberId).input('member_plan_id',sql.Int,planId).execute('dbo.usp_UseSpaTicket')).recordset[0];
}
module.exports={context,visits,scan,saveGate,useSpa};
