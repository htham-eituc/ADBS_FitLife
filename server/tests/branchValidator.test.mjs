import { describe,it,expect } from 'vitest';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const {validateBranch}=require('../src/validators/branchValidator');
const valid=()=>({name:'Chi nhánh mới',street:'1 Nguyễn Trãi',ward:'Phường 1',city:'TP.HCM',open_time:'06:00',close_time:'22:00',capacity:100,status:'Tạm đóng',phones:['02812345678'],service_ids:[1],amenities:[{amenity_id:1,quantity:2}]});
describe('Branch input validation',()=>{
 it('accepts a complete branch and normalized landline/mobile phones',()=>expect(validateBranch({...valid(),phones:['028 1234 5678','+84 901 234 567']}).error).toBeNull());
 it.each([{open_time:'22:00',close_time:'06:00'},{open_time:'25:00'},{open_time:'06:00:30',close_time:'06:00:20'},{capacity:0},{capacity:1.5},{status:'Đã xóa'},{service_ids:[1,1]},{service_ids:[1.2]},{amenities:[{amenity_id:1,quantity:0}]},{amenities:[{amenity_id:1,quantity:1},{amenity_id:1,quantity:2}]},{phones:['02812345678','028 1234 5678']},{phones:['bad']},{branch_id:1},{confirm_service_removal:'yes'}])('rejects invalid branch input %j',patch=>expect(validateBranch({...valid(),...patch}).error).toBeTruthy());
});
