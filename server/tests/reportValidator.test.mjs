import { describe,it,expect } from 'vitest';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const { filters }=require('../src/validators/reportValidator');
const { validateInvoiceFilters }=require('../src/validators/invoiceValidator');
describe('Financial report filters',()=>{
 it('accepts leap days and inclusive date bounds',()=>expect(filters({from:'2024-02-29',to:'2024-03-01',branch_id:'2',year:'2024'})).toMatchObject({from:'2024-02-29',to:'2024-03-01',branchId:2,year:2024}));
 for(const query of [{from:'2025-02-29'},{from:'2026-04-31'},{from:'2026-1-01'},{from:'bad'},{to:'9999-12-31'},{from:['2026-01-01']},{from:'2026-02-01',to:'2026-01-01'},{branch_id:'0'},{branch_id:'1 OR 1=1'},{member_id:'2147483648'},{year:'0'},{year:'9999'},{year:'2026.5'},{branch_id:['1','2']}]) {
  it('rejects '+JSON.stringify(query),()=>expect(()=>filters(query)).toThrow());
 }
 it('accepts an empty filter set',()=>expect(filters({})).toMatchObject({branchId:null,memberId:null,from:null,to:null}));
 it('rejects unknown invoice statuses',()=>expect(validateInvoiceFilters({status:'invalid'}).error).toBeTruthy());
 it('rejects invalid invoice date bounds',()=>expect(validateInvoiceFilters({from:'2026-12-01',to:'2026-01-01'}).error).toBeTruthy());
});
