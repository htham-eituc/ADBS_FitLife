import { beforeAll,afterAll,describe,it,expect } from 'vitest';
import { createRequire } from 'node:module';
import request from 'supertest';
const require=createRequire(import.meta.url);
const enabled=process.env.TEST_REPORTS_DB==='1';
describe.runIf(enabled)('Read-only financial reporting against configured database',()=>{
 let app,pool;
 beforeAll(async()=>{require('dotenv').config({quiet:true});app=require('../src/app');pool=await require('../src/config/database').poolPromise;});
 afterAll(async()=>{if(pool)await pool.close();});
 it('serves branch options required by both financial report screens',async()=>{
  const r=await request(app).get('/api/catalog/options');expect(r.status).toBe(200);expect(Array.isArray(r.body.branches)).toBe(true);expect(Array.isArray(r.body.staff)).toBe(true);
 });
 it('groups quarterly revenue consistently and exposes the six-month ranking',async()=>{
  const r=await request(app).get('/api/reports/finance?grain=quarter');
  expect(r.status).toBe(200);
  expect(r.body.daily.reduce((sum,row)=>sum+row.revenue,0)).toBeCloseTo(r.body.summary.revenue,2);
  expect(r.body.daily.every(row=>/^\d{4}-Q[1-4]$/.test(row.day))).toBe(true);
  expect(Array.isArray(r.body.topPlansSixMonths)).toBe(true);
 });
 it('returns hourly occupancy, inventory and trainer aggregates',async()=>{
  const r=await request(app).get('/api/reports/operations?branch_id=1&from=2026-01-10');
  expect(r.status).toBe(200);
  expect(r.body.occupancy).toHaveLength(24);
  expect(r.body.occupancy.every(row=>row.branch_id===1&&row.inside_at_start>=0)).toBe(true);
  expect(r.body.inventory.every(row=>row.branch_id===1)).toBe(true);
  expect(r.body.trainers.every(row=>row.branch_id===1)).toBe(true);
 });
 it('reconciles revenue with independent invoice-line totals and both breakdowns',async()=>{
  const r=await request(app).get('/api/reports/finance');expect(r.status).toBe(200);
  const expected=await pool.request().query(`SELECT COALESCE(SUM(x.total-i.discount),0) AS revenue,COUNT(*) AS invoices FROM dbo.INVOICE i CROSS APPLY (SELECT COALESCE(SUM(CONVERT(decimal(19,2),quantity)*unit_price),0) total FROM dbo.INVOICE_LINE WHERE invoice_id=i.invoice_id) x WHERE i.status=N'\u0110\u00e3 thanh to\u00e1n'`);
  expect(r.body.summary).toMatchObject(expected.recordset[0]);
  expect(r.body.branches.reduce((sum,x)=>sum+x.revenue,0)).toBeCloseTo(r.body.summary.revenue,2);
  expect(r.body.daily.reduce((sum,x)=>sum+x.revenue,0)).toBeCloseTo(r.body.summary.revenue,2);
  const members=await pool.request().query('SELECT COUNT(*) AS count FROM dbo.MEMBER');
  expect(r.body.tiers.reduce((sum,x)=>sum+x.members,0)).toBe(members.recordset[0].count);
 });
 it('counts discounts once and excludes pending invoices, with all changes rolled back',async()=>{
  const sql=require('mssql');const tx=new sql.Transaction(pool);await tx.begin();
  const original=pool.request;pool.request=()=>new sql.Request(tx);
  try {
   const fixture=await pool.request().query(`SELECT TOP (1) i.invoice_id,x.subtotal-i.discount AS revenue FROM dbo.INVOICE i CROSS APPLY (SELECT SUM(CONVERT(decimal(19,2),quantity)*unit_price) subtotal FROM dbo.INVOICE_LINE WHERE invoice_id=i.invoice_id) x WHERE i.status=N'\u0110\u00e3 thanh to\u00e1n' AND x.subtotal-i.discount>1 ORDER BY i.invoice_id`);
   if(!fixture.recordset.length)throw new Error('Discount test needs one paid invoice with positive revenue');
   const invoice=fixture.recordset[0];
   const before=(await request(app).get('/api/reports/finance')).body;
   await pool.request().input('id',invoice.invoice_id).query('UPDATE dbo.INVOICE SET discount=discount+1 WHERE invoice_id=@id');
   const discounted=(await request(app).get('/api/reports/finance')).body;
   expect(discounted.summary.revenue).toBeCloseTo(before.summary.revenue-1,2);
   expect(discounted.popular).toEqual(before.popular);
   await pool.request().input('id',invoice.invoice_id).query("UPDATE dbo.INVOICE SET status=N'Ch\u1edd thanh to\u00e1n',payment_method=NULL,paid_at=NULL WHERE invoice_id=@id");
   const pending=(await request(app).get('/api/reports/finance')).body;
   expect(pending.summary.invoices).toBe(before.summary.invoices-1);
   expect(pending.summary.revenue).toBeCloseTo(before.summary.revenue-invoice.revenue,2);
  } finally {pool.request=original;await tx.rollback();}
 });
 it('reconciles monthly and yearly buckets',async()=>{
  const all=(await request(app).get('/api/reports/finance')).body;
  for(const grain of ['month','year']){const r=await request(app).get('/api/reports/finance?grain='+grain);expect(r.status).toBe(200);expect(r.body.daily.reduce((s,x)=>s+x.revenue,0)).toBeCloseTo(all.summary.revenue,2);for(const row of r.body.daily)expect(row.day.length).toBe(grain==='month'?7:4);}
 });
 it('returns all payment results and preserves transaction branch/date filters',async()=>{
  const expected=await pool.request().query('SELECT COUNT(*) AS count FROM dbo.PAYMENT_TXN');
  const r=await request(app).get('/api/reports/finance');expect(r.body.payments.length).toBe(expected.recordset[0].count);
  const future=await request(app).get('/api/reports/finance?from=9998-01-01');expect(future.body.payments).toEqual([]);
 });
 it('has enabled reporting indexes',async()=>{
  const r=await pool.request().query("SELECT name FROM sys.indexes WHERE name IN ('IX_INVOICE_report_paid','IX_INVOICE_member_history','IX_POINT_TRANSACTION_history') AND is_disabled=0");expect(r.recordset).toHaveLength(3);
 });
 it('handles branches without invoices and empty date ranges',async()=>{
  for(const query of ['branch_id=2147483647','from=9998-01-01&to=9998-12-31']){
   const r=await request(app).get('/api/reports/finance?'+query);expect(r.status).toBe(200);expect(r.body.summary.revenue).toBe(0);expect(r.body.summary.invoices).toBe(0);expect(r.body.popular).toEqual([]);
  }
 });
 it('includes the entire final day and isolates branches',async()=>{
  const all=(await request(app).get('/api/reports/finance')).body;
  if(all.daily.length){const day=all.daily[0];const r=await request(app).get('/api/reports/finance?from='+day.day+'&to='+day.day);expect(r.body.summary.revenue).toBeCloseTo(day.revenue,2);}
  for(const b of all.branches){const r=await request(app).get('/api/reports/finance?branch_id='+b.branch_id);expect(r.body.summary.revenue).toBeCloseTo(b.revenue,2);expect(r.body.branches).toHaveLength(1);}
 });
 it('matches loyalty stats and links every history row to the requested member',async()=>{
  const members=await pool.request().query('SELECT TOP (3) member_id FROM dbo.MEMBER ORDER BY member_id');
  for(const m of members.recordset){
   const r=await request(app).get('/api/loyalty?member_id='+m.member_id+'&year=2026');expect(r.status).toBe(200);
   const expected=await pool.request().input('id',m.member_id).query('SELECT points,spending FROM dbo.MEMBER_YEAR_STAT WHERE member_id=@id AND [year]=2026; SELECT p.txn_id FROM dbo.POINT_TRANSACTION p JOIN dbo.INVOICE i ON i.invoice_id=p.invoice_id WHERE i.member_id=@id AND YEAR(p.created_at)=2026 ORDER BY p.txn_id;');
   expect(Number(r.body.member.points)).toBe(Number(expected.recordsets[0][0]?.points??0));expect(r.body.member.spending).toBe(expected.recordsets[0][0]?.spending??0);
   expect(r.body.history.map(x=>x.txn_id).sort((a,b)=>a-b)).toEqual(expected.recordsets[1].map(x=>x.txn_id));
  }
 });
 it('returns zero loyalty for a year without stats',async()=>{
  const m=await pool.request().query('SELECT TOP (1) member_id FROM dbo.MEMBER');if(!m.recordset.length)return;
  const r=await request(app).get('/api/loyalty?member_id='+m.recordset[0].member_id+'&year=9998');expect(r.status).toBe(200);expect(Number(r.body.member.points)).toBe(0);expect(r.body.history).toEqual([]);
 });
 it('handles missing members and bad requests without database errors',async()=>{
  expect((await request(app).get('/api/loyalty')).status).toBe(400);
  expect((await request(app).get('/api/loyalty?member_id=2147483647')).status).toBe(404);
  expect((await request(app).get('/api/reports/finance?from=2026-02-30')).status).toBe(400);
  expect((await request(app).get('/api/invoices?status=invalid')).status).toBe(400);
 });
 it('invoice filters preserve member isolation and date/status constraints',async()=>{
  const rows=(await request(app).get('/api/invoices')).body;expect(Array.isArray(rows)).toBe(true);
  if(!rows.length)return;const row=rows[0];
  const r=await request(app).get('/api/invoices').query({member_phone:row.phone,status:row.status,from:row.created_at.slice(0,10),to:row.created_at.slice(0,10)});expect(r.status).toBe(200);
  expect(r.body.some(i=>i.invoice_id===row.invoice_id)).toBe(true);
  for(const i of r.body){expect(i.phone).toBe(row.phone);expect(i.status).toBe(row.status);expect(i.created_at.slice(0,10)).toBe(row.created_at.slice(0,10));}
 });
});
