const AppError=require('../errors/AppError');
const repo=require('../repositories/staffRepository');
const map=e=>{
 if(e instanceof AppError)return e;
 if(e.number===50001)return new AppError(400,e.message);
 if([50002,2601,2627,547].includes(e.number))return new AppError(409,e.message);
 if(e.number===50004)return new AppError(404,e.message);
 return new AppError(500,'Không thể xử lý nhân viên.',{cause:e});
};
async function run(fn){try{return await fn();}catch(e){throw map(e);}}
const required=async id=>{const row=await repo.getOne(id);if(!row)throw new AppError(404,'Không tìm thấy nhân viên.');return row;};
module.exports={
 getStaff:id=>run(()=>repo.getStaff(id)),
 getOne:id=>run(()=>required(id)),
 getHistory:id=>run(async()=>{await required(id);return repo.getHistory(id);}),
 createStaff:v=>run(()=>repo.createStaff(v)),
 updateStaff:(id,v)=>run(()=>repo.updateStaff(id,v)),
 transfer:(id,v)=>run(()=>repo.transfer(id,v)),
 endAssignment:(id,date)=>run(()=>repo.endAssignment(id,date)),
 remove:(id)=>run(()=>repo.remove(id)),
};
