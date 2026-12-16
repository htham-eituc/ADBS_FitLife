import { beforeAll,afterAll,describe,it,expect } from 'vitest';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import request from 'supertest';

const require=createRequire(import.meta.url);
const requested=process.env.npm_lifecycle_event==='test:checkout:db';
if(requested){
  require('dotenv').config({path:fileURLToPath(new URL('../.env.product-test',import.meta.url)),quiet:true});
  if(process.env.DB_NAME!=='fitline_hub_test')throw new Error('Checkout tests require fitline_hub_test.');
}

// Windows SQL administrator is used only for isolated fixtures and their cleanup.
// Every application request uses the restricted DB user from .env.product-test.
describe.runIf(requested)('Payment confirmation and branch stock integration',()=>{
  let app,pool,sql,memberId;
  const prefix='CHECKOUT-'+randomUUID().replaceAll('-','').slice(0,12);
  const phone='0'+String(Math.floor(100000000+Math.random()*900000000));
  const productIds=[];
  function admin(query){
    return execFileSync('sqlcmd',['-S',process.env.DB_SERVER+','+(process.env.DB_PORT||1433),
      '-d',process.env.DB_NAME,'-E','-C','-I','-b','-h','-1','-W','-w','65535','-Q','SET NOCOUNT ON; SET XACT_ABORT ON; '+query],
      {encoding:'utf8',windowsHide:true}).trim();
  }
  beforeAll(async()=>{
    app=require('../src/app');
    const database=require('../src/config/database');sql=database.sql;pool=await database.poolPromise;
    const rows=JSON.parse(admin(`BEGIN TRAN;
      DECLARE @id INT; SELECT @id=COALESCE(MAX(member_id),0)+1 FROM dbo.MEMBER WITH (TABLOCKX,HOLDLOCK);
      INSERT dbo.MEMBER VALUES(@id,N'${prefix}','${phone}','${prefix}@example.test','${prefix}',N'Nam','2000-01-01',CAST(GETDATE() AS DATE),'${prefix}');
      COMMIT; SELECT member_id FROM dbo.MEMBER WHERE email='${prefix}@example.test' FOR JSON PATH;`));
    memberId=rows[0].member_id;
  });
  afterAll(async()=>{
    try{
      if(memberId)admin(`IF EXISTS(SELECT 1 FROM dbo.MEMBER WHERE member_id=${memberId} AND email='${prefix}@example.test') BEGIN
        BEGIN TRAN;
        DELETE FROM dbo.POINT_TRANSACTION WHERE invoice_id IN(SELECT invoice_id FROM dbo.INVOICE WHERE member_id=${memberId});
        DELETE FROM dbo.PAYMENT_TXN WHERE invoice_id IN(SELECT invoice_id FROM dbo.INVOICE WHERE member_id=${memberId});
        DELETE FROM dbo.PRODUCT_LINE WHERE invoice_id IN(SELECT invoice_id FROM dbo.INVOICE WHERE member_id=${memberId});
        DELETE FROM dbo.PLAN_LINE WHERE invoice_id IN(SELECT invoice_id FROM dbo.INVOICE WHERE member_id=${memberId});
        DELETE FROM dbo.INVOICE_LINE WHERE invoice_id IN(SELECT invoice_id FROM dbo.INVOICE WHERE member_id=${memberId});
        DELETE FROM dbo.INVOICE WHERE member_id=${memberId};
        DELETE FROM dbo.MEMBER_PLAN WHERE member_id=${memberId};
        DELETE FROM dbo.MEMBER_YEAR_STAT WHERE member_id=${memberId};
        DELETE FROM dbo.MEMBER WHERE member_id=${memberId}; COMMIT; END;`);
      for(const id of productIds)admin(`IF EXISTS(SELECT 1 FROM dbo.PRODUCT WHERE product_id=${id} AND name LIKE '${prefix}%') BEGIN
        DELETE FROM dbo.STOCK WHERE product_id=${id}; DELETE FROM dbo.PRODUCT WHERE product_id=${id}; END;`);
    } finally{if(pool)await pool.close();}
  });
  async function product(quantity=5){
    const response=await request(app).post('/api/products').send({name:prefix+'-'+productIds.length,category:'Đồ uống',price:20000,status:'Đang bán',image_url:null});
    expect(response.status,response.body.message).toBe(201);const id=response.body.product_id;productIds.push(id);
    admin(`UPDATE dbo.STOCK SET quantity=${quantity} WHERE product_id=${id} AND branch_id=1;
      UPDATE dbo.STOCK SET quantity=7 WHERE product_id=${id} AND branch_id=2;`);
    return response.body;
  }
  async function order(lines,branch=1){
    const response=await request(app).post('/api/invoices').send({branch_id:branch,member_id:memberId,lines});
    expect(response.status,response.body.message).toBe(201);return response.body;
  }
  const pay=(invoice,method='Tiền mặt')=>request(app).post(`/api/invoices/${invoice.invoice_id}/confirm-payment`)
    .send({method,cash_received:invoice.total,expected_total:invoice.total,expected_prices:invoice.lines.map(line=>({line_no:line.line_no,unit_price:line.unit_price}))});
  async function stock(id,branch=1){
    return (await pool.request().input('id',sql.Int,id).input('branch',sql.Int,branch)
      .query('SELECT quantity FROM dbo.STOCK WHERE product_id=@id AND branch_id=@branch')).recordset[0].quantity;
  }
  const productInput=p=>({name:p.name,category:p.category,price:p.price,status:p.status,image_url:p.image_url});

  it('persists pending orders without reserving stock; confirmation subtracts only the invoice branch once',async()=>{
    const p=await product();const invoice=await order([{product_id:p.product_id,quantity:2}]);
    expect(invoice.status).toBe('Chờ thanh toán');expect(await stock(p.product_id)).toBe(5);
    const list=await request(app).get('/api/invoices?member_phone='+phone);
    expect(list.body.some(row=>row.invoice_id===invoice.invoice_id)).toBe(true);
    const paid=await pay(invoice,'Chuyển khoản');
    expect(paid.body.invoice.payment_method).toBe('Chuyển khoản');
    expect(paid.status,paid.body.message).toBe(200);expect(paid.body.invoice.status).toBe('Đã thanh toán');
    expect(await stock(p.product_id)).toBe(3);expect(await stock(p.product_id,2)).toBe(7);
    const repeat=await pay(invoice);
    expect(repeat.body.outcome).toBe('already_paid');expect(await stock(p.product_id)).toBe(3);
    expect(repeat.body.invoice.payments.filter(p=>p.result==='Thành công')).toHaveLength(1);
  });
  it('rechecks changed prices and requires acceptance before confirming payment',async()=>{
    const p=await product();const invoice=await order([{product_id:p.product_id,quantity:1}]);
    const updated=await request(app).put('/api/products/'+p.product_id).send({...productInput(p),price:30000});expect(updated.status,updated.body.message).toBe(200);
    const changed=await pay(invoice);expect(changed.status).toBe(200);expect(changed.body.outcome).toBe('price_changed');
    expect(changed.body.invoice.total).not.toBe(invoice.total);expect(changed.body.invoice.payments).toHaveLength(0);
    expect(await stock(p.product_id)).toBe(5);
    expect((await pay(changed.body.invoice)).body.outcome).toBe('paid');
  });
  it('rejects a product stopped after ordering without posting payment or reducing stock',async()=>{
    const p=await product();const invoice=await order([{product_id:p.product_id,quantity:1}]);
    expect((await request(app).put('/api/products/'+p.product_id).send({...productInput(p),status:'Ngừng bán'})).status).toBe(200);
    expect((await pay(invoice)).status).toBe(409);expect(await stock(p.product_id)).toBe(5);
    const list=(await request(app).get('/api/invoices?member_phone='+phone)).body;
    expect(list.find(row=>row.invoice_id===invoice.invoice_id).payments).toHaveLength(0);
    const availability=(await request(app).get('/api/products?branch_id=1')).body.find(row=>row.product_id===p.product_id);
    expect(availability.available).toBe(false);
  });
  it('rolls back all lines when one product no longer has enough stock',async()=>{
    const a=await product(),b=await product();
    const invoice=await order([{product_id:a.product_id,quantity:2},{product_id:b.product_id,quantity:2}]);
    admin(`UPDATE dbo.STOCK SET quantity=1 WHERE product_id=${b.product_id} AND branch_id=1;`);
    expect((await pay(invoice)).status).toBe(409);expect(await stock(a.product_id)).toBe(5);expect(await stock(b.product_id)).toBe(1);
    const saved=(await request(app).get('/api/invoices?member_phone='+phone)).body.find(row=>row.invoice_id===invoice.invoice_id);
    expect(saved.status).toBe('Chờ thanh toán');expect(saved.payments).toHaveLength(0);
  });
  it('serializes repeat payments and competing sales so stock never becomes negative',async()=>{
    const p=await product(1);
    const first=await order([{product_id:p.product_id,quantity:1}]);
    const second=await order([{product_id:p.product_id,quantity:1}]);
    const responses=await Promise.all([pay(first),pay(first),pay(second)]);
    expect(responses.filter(r=>r.body.outcome==='paid')).toHaveLength(1);
    expect(await stock(p.product_id)).toBe(0);
    const availability=(await request(app).get('/api/products?branch_id=1')).body.find(row=>row.product_id===p.product_id);
    expect(availability.available).toBe(false);
  });
  it('handles plan purchases and mixed invoices in the same payment transaction',async()=>{
    const plans=(await request(app).get('/api/service-plans')).body;
    const services=(await request(app).get('/api/services')).body;
    const plan=plans.find(p=>p.status==='Đang bán'&&services.some(s=>s.service_id===p.service_id&&s.branch_ids.includes(1)));
    expect(plan).toBeTruthy();const p=await product();
    const invoice=await order([{product_id:p.product_id,quantity:1},{plan_code:plan.plan_code,quantity:1}]);
    const response=await pay(invoice);expect(response.status,response.body.message).toBe(200);expect(response.body.outcome).toBe('paid');
    expect(await stock(p.product_id)).toBe(4);
    const owned=await pool.request().input('member',sql.Int,memberId).query('SELECT * FROM dbo.MEMBER_PLAN WHERE member_id=@member;');
    expect(owned.recordset).toHaveLength(1);expect(owned.recordset[0].plan_code).toBe(plan.plan_code);
  });
  it('validates branch and stock availability before creating invoices',async()=>{
    const p=await product(0);
    const unavailable=await request(app).post('/api/invoices').send({member_id:memberId,branch_id:1,lines:[{product_id:p.product_id,quantity:1}]});
    expect(unavailable.status).toBe(409);
    expect((await request(app).get('/api/products?branch_id=2147483647')).status).toBe(404);
    const options=(await request(app).get('/api/catalog/options')).body;
    const closed=options.branches.find(b=>b.status!=='Mở cửa');
    if(closed){
      const list=await request(app).get('/api/products?branch_id='+closed.branch_id);
      expect(list.body.every(p=>p.available===false)).toBe(true);
    }
  });
});
