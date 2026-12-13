import { describe,it,expect } from 'vitest';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
const {
  validateInvoice,
  validatePaymentConfirmation,
  validateInvoiceId,
  validateInvoiceFilters,
  normalizePhone,
}=require('../src/validators/invoiceValidator');
const invoice={branch_id:1,member_phone:'0900 000 001',lines:[{product_id:1,quantity:2}]};
const payment={method:'Tiền mặt',cash_received:10000,expected_total:10000,expected_prices:[{line_no:1,unit_price:5000}]};

describe('Invoice and payment confirmation validation',()=>{
  it('normalizes query filters without depending on the Inventory module',()=>{
    expect(validateInvoiceFilters({})).toEqual({error:null,value:{}});
    expect(validateInvoiceFilters({branch_id:'2',member_phone:'0900 000 001'}))
      .toEqual({error:null,value:{branchId:2,memberPhone:'0900000001'}});
    expect(validateInvoiceId('42')).toEqual({error:null,value:42});
  });
  it('rejects malformed filter values before querying the database',()=>{
    for(const branch_id of ['0','01','2x','2147483648',['1','2']]){
      expect(validateInvoiceFilters({branch_id}).error).toBeTruthy();
    }
    expect(validateInvoiceFilters({member_phone:['0900000001','0900000002']}).error).toBeTruthy();
    expect(validateInvoiceId('1e2').error).toBeTruthy();
  });
  it('accepts real member identifiers and mixed product/plan lines',()=>{
    expect(validateInvoice(invoice).error).toBeNull();
    expect(validateInvoice({...invoice,member_id:1,lines:[...invoice.lines,{plan_code:'GYM-3M',quantity:1}]}).error).toBeNull();
    expect(normalizePhone(invoice.member_phone)).toBe('0900000001');
  });
  it.each([null,{}, {...invoice,branch_id:0},{...invoice,member_phone:'bad'},
    {...invoice,lines:[]},{...invoice,lines:[{product_id:1,quantity:0}]},
    {...invoice,lines:[{product_id:1,quantity:1.5}]},
    {...invoice,lines:[{product_id:1,quantity:2147483648}]},
    {...invoice,lines:[{product_id:1,plan_code:'GYM',quantity:1}]},
    {...invoice,lines:[{product_id:-1,plan_code:'GYM',quantity:1}]},
    {...invoice,lines:[{plan_code:'GYM',quantity:101}]},
    {...invoice,lines:[{plan_code:'bad code',quantity:1}]},
    {...invoice,lines:[invoice.lines[0],invoice.lines[0]]},
  ])('rejects invalid identity, quantities and ambiguous/repeated items (%#)',input=>{
    expect(validateInvoice(input).error).toBeTruthy();
  });
  it('accepts cash and bank transfer confirmations',()=>{
    expect(validatePaymentConfirmation(payment).error).toBeNull();
    expect(validatePaymentConfirmation({...payment,method:'Chuyển khoản'}).error).toBeNull();
    expect(validatePaymentConfirmation({...payment,method:'Mô phỏng',simulated_result:'failure'}).error).toBeNull();
  });
  it.each([null,{}, {...payment,method:'Mô phỏng'},{...payment,method:undefined},{...payment,cash_received:undefined},
    {...payment,expected_total:-1},{...payment,expected_total:'10000'},
    {...payment,expected_prices:[]},
    {...payment,expected_prices:[{line_no:0,unit_price:1}]},
    {...payment,expected_prices:[payment.expected_prices[0],payment.expected_prices[0]]},
  ])('rejects invalid payment confirmations or missing accepted prices (%#)',input=>{
    expect(validatePaymentConfirmation(input).error).toBeTruthy();
  });
});
