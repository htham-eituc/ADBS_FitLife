import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { randomUUID,randomInt } from 'node:crypto';
import request from 'supertest';
const require=createRequire(import.meta.url);
const requested=process.env.npm_lifecycle_event==='test:module02:db';
if(requested){require('dotenv').config({path:fileURLToPath(new URL('../.env.product-test',import.meta.url)),quiet:true});if(process.env.DB_NAME!=='fitline_hub_test')throw Error('Module 02 tests require fitline_hub_test.');}
describe.runIf(requested)('Module 02 gates, plans and Spa API to SQL Server',()=>{
 let app,pool,A,B,F,C,O,plans,services;
 const prefix='M02-TEST-'+randomUUID().slice(0,8),branches=[],members=[],staffIds=[];
 const admin=query=>execFileSync('sqlcmd',['-S',process.env.DB_SERVER+','+(process.env.DB_PORT||1433),'-d',process.env.DB_NAME,'-E','-C','-I','-b','-f','65001','-h','-1','-W','-w','65535','-Q','SET NOCOUNT ON; SET XACT_ABORT ON; '+query],{encoding:'utf8',windowsHide:true}).trim();
 const number=query=>Number(admin(query));
 async function branch(label,patch={}){
  const body={name:prefix+'-'+label,street:'1 Test',ward:'Test',city:'Test',open_time:'00:00:00',close_time:'23:59:59',capacity:100,status:'Mở cửa',phones:[],service_ids:services.map(s=>s.service_id),amenities:[],...patch};
  const r=await request(app).post('/api/branches').send(body);expect(r.status,r.body.message).toBe(201);branches.push(r.body.branch_id);
  const staff=JSON.parse(admin(`SELECT staff_id FROM dbo.WORK_ASSIGNMENT WHERE branch_id=${r.body.branch_id} FOR JSON PATH;`));staffIds.push(...staff.map(s=>s.staff_id));
  for(const gate_no of [1,2])expect((await request(app).post('/api/branches/'+r.body.branch_id+'/gates').send({gate_no})).status).toBe(201);
  return r.body;
 }
 async function member(type='term',when='today',sessions=10){
  const digits=String(randomInt(100000000,1000000000));
  const r=await request(app).post('/api/members').send({full_name:prefix+'-'+type,phone:'0'+digits,email:prefix+digits+'@example.test',national_id:'777'+digits,gender:'Khác',dob:'2000-01-01'});
  expect(r.status,r.body.message).toBe(201);members.push(r.body.member_id);
  let planId=null;
  if(type!=='none'){
   const plan=plans.find(p=>type==='term'?p.service_name==='Gym':type==='pt'?p.service_name==='PT':p.service_name==='Spa');expect(plan).toBeTruthy();
   const date=when==='expired'?"DATEADD(year,-3,CAST(GETDATE() AS DATE))":when==='future'?"DATEADD(day,1,CAST(GETDATE() AS DATE))":"CAST(GETDATE() AS DATE)";
   const remaining=type==='term'?'NULL':type==='spa'?'1':String(sessions);
   planId=number(`DECLARE @ids TABLE(id INT); INSERT dbo.MEMBER_PLAN(member_id,plan_code,start_date,remaining_sessions,status) OUTPUT INSERTED.member_plan_id INTO @ids VALUES(${r.body.member_id},'${plan.plan_code}',${date},${remaining},N'Còn hiệu lực'); SELECT id FROM @ids;`);
  }
  return {...r.body,planId};
 }
 const scan=(m,b,direction='in',gate_no=1)=>request(app).post('/api/gate-scans').send({branch_id:b.branch_id,gate_no,card_code:m.card_code,direction});
 beforeAll(async()=>{
  app=require('../src/app');pool=await require('../src/config/database').poolPromise;
  services=(await request(app).get('/api/services')).body;plans=(await request(app).get('/api/service-plans')).body;
  A=await branch('A');B=await branch('B',{service_ids:[services.find(s=>s.name==='Yoga').service_id]});
  F=await branch('full',{capacity:1});C=await branch('closed',{status:'Tạm đóng'});O=await branch('outside',{open_time:'00:00:00',close_time:'00:00:01'});
 },30000);
 afterAll(async()=>{
  try{
   for(const id of members)admin(`DELETE FROM dbo.SPA_USAGE WHERE member_plan_id IN(SELECT member_plan_id FROM dbo.MEMBER_PLAN WHERE member_id=${id}); DELETE FROM dbo.CHECKIN WHERE member_id=${id}; DELETE FROM dbo.POINT_TRANSACTION WHERE invoice_id IN(SELECT invoice_id FROM dbo.INVOICE WHERE member_id=${id}); DELETE FROM dbo.PAYMENT_TXN WHERE invoice_id IN(SELECT invoice_id FROM dbo.INVOICE WHERE member_id=${id}); DELETE FROM dbo.PLAN_LINE WHERE invoice_id IN(SELECT invoice_id FROM dbo.INVOICE WHERE member_id=${id}); DELETE FROM dbo.INVOICE_LINE WHERE invoice_id IN(SELECT invoice_id FROM dbo.INVOICE WHERE member_id=${id}); DELETE FROM dbo.INVOICE WHERE member_id=${id}; DELETE FROM dbo.MEMBER_PLAN WHERE member_id=${id}; DELETE FROM dbo.MEMBER_YEAR_STAT WHERE member_id=${id}; DELETE FROM dbo.MEMBER WHERE member_id=${id} AND full_name LIKE '${prefix}%';`);
   for(const id of branches)admin(`DELETE FROM dbo.ACCESS_GATE WHERE branch_id=${id}; DELETE FROM dbo.WORK_ASSIGNMENT WHERE branch_id=${id}; DELETE FROM dbo.BRANCH_PHONE WHERE branch_id=${id}; DELETE FROM dbo.BRANCH_SERVICE WHERE branch_id=${id}; DELETE FROM dbo.BRANCH_AMENITY WHERE branch_id=${id}; DELETE FROM dbo.STOCK WHERE branch_id=${id}; DELETE FROM dbo.BRANCH WHERE branch_id=${id} AND name LIKE '${prefix}%';`);
   for(const id of staffIds)admin(`DELETE FROM dbo.STAFF WHERE staff_id=${id} AND full_name LIKE N'%${prefix}%';`);
  }finally{if(pool)await pool.close();}
 },30000);
 it('lists real gates, server clock, occupancy and rejects duplicate gates',async()=>{
  const r=await request(app).get('/api/gate-context?branch_id='+A.branch_id);expect(r.status).toBe(200);expect(r.body.gates.map(g=>g.gate_no)).toEqual([1,2]);expect(r.body.present_count).toBe(0);expect(r.body.server_time).toBeTruthy();
  expect((await request(app).post('/api/branches/'+A.branch_id+'/gates').send({gate_no:1})).status).toBe(409);
 });
 it('persists entry/exit and lists real history without changing plan sessions',async()=>{
  const m=await member('pt');let r=await scan(m,A);expect(r.status,r.body.message).toBe(201);expect(r.body.check_out_time).toBeNull();
  expect((await request(app).get('/api/gate-context?branch_id='+A.branch_id)).body.present_count).toBe(1);
  r=await scan(m,A,'out',2);expect(r.status,r.body.message).toBe(201);expect(r.body.exit_gate_no).toBe(2);expect(r.body.check_out_time>=r.body.check_in_time).toBe(true);
  expect((await request(app).get('/api/check-ins?member_id='+m.member_id)).body).toHaveLength(1);
  expect(number(`SELECT remaining_sessions FROM dbo.MEMBER_PLAN WHERE member_plan_id=${m.planId};`)).toBe(10);
 });
 it.each([['none','today',10],['term','expired',10],['term','future',10],['pt','today',0],['pt','expired',10]])('rejects no/expired/future/exhausted eligibility: %s %s',async(type,when,sessions)=>{
  const m=await member(type,when,sessions);const r=await scan(m,A);expect(r.status,r.body.message).toBe(409);expect(number(`SELECT COUNT(*) FROM dbo.CHECKIN WHERE member_id=${m.member_id};`)).toBe(0);
 });
 it('rejects unknown card, invalid gate, malformed direction and client-supplied time',async()=>{
  const m=await member();expect((await scan({card_code:'MISSING-CARD'},A)).status).toBe(404);expect((await scan(m,A,'in',99999)).status).toBe(404);
  expect((await request(app).post('/api/gate-scans').send({branch_id:A.branch_id,gate_no:1,card_code:m.card_code,direction:'bad'})).status).toBe(400);
  expect((await request(app).post('/api/gate-scans').send({branch_id:A.branch_id,gate_no:1,card_code:m.card_code,direction:'in',scan_time:'2000-01-01'})).status).toBe(400);
 });
 it('allows any qualifying package at another branch and rejects a second open visit globally',async()=>{
  const m=await member();expect((await scan(m,B)).status).toBe(201);expect((await scan(m,A)).status).toBe(409);expect((await scan(m,A,'out')).status).toBe(409);
  expect((await scan(m,B,'out',2)).status).toBe(201);
 });
 it('rejects closed and outside-hours entry but allows exit after temporary closure',async()=>{
  const m=await member();expect((await scan(m,C)).status).toBe(409);expect((await scan(m,O)).status).toBe(409);
  expect((await scan(m,C,'out')).status).toBe(409);
  admin(`UPDATE dbo.BRANCH SET status=N'Mở cửa' WHERE branch_id=${C.branch_id};`);
  expect((await scan(m,C)).status).toBe(201);
  admin(`UPDATE dbo.BRANCH SET status=N'Tạm đóng' WHERE branch_id=${C.branch_id};`);
  expect((await scan(m,C,'out',2)).status).toBe(201);
 });
 it('allows checkout outside opening hours without requiring an active package',async()=>{
  const m=await member();expect((await scan(m,A)).status).toBe(201);
  admin(`UPDATE dbo.BRANCH SET open_time='00:00:00',close_time='00:00:01' WHERE branch_id=${A.branch_id}; UPDATE dbo.MEMBER_PLAN SET status=N'Hết hạn' WHERE member_id=${m.member_id};`);
  try{expect((await scan(m,A,'out')).status).toBe(201);}finally{admin(`UPDATE dbo.BRANCH SET close_time='23:59:59' WHERE branch_id=${A.branch_id};`);}
 });
 it('serializes simultaneous scans for the same member across branches',async()=>{
  const m=await member();const results=await Promise.all([scan(m,A),scan(m,B)]);expect(results.map(r=>r.status).sort()).toEqual([201,409]);
  expect(number(`SELECT COUNT(*) FROM dbo.CHECKIN WHERE member_id=${m.member_id} AND check_out_time IS NULL;`)).toBe(1);
  const entered=results.find(r=>r.status===201).body.branch_id;expect((await scan(m,{branch_id:entered},'out')).status).toBe(201);
 });
 it('never overfills the last place when two members enter concurrently',async()=>{
  const a=await member(),b=await member();const results=await Promise.all([scan(a,F),scan(b,F)]);expect(results.map(r=>r.status).sort()).toEqual([201,409]);
  expect((await request(app).get('/api/gate-context?branch_id='+F.branch_id)).body.present_count).toBe(1);
  const index=results.findIndex(r=>r.status===201);expect((await scan(index===0?a:b,F,'out')).status).toBe(201);
 });
 it('does not consume Spa at the gate and consumes a ticket at most once under concurrent requests',async()=>{
  const m=await member('spa'),other=await member('none');expect((await scan(m,A)).status).toBe(201);expect((await scan(m,A,'out')).status).toBe(201);
  expect(number(`SELECT remaining_sessions FROM dbo.MEMBER_PLAN WHERE member_plan_id=${m.planId};`)).toBe(1);
  expect((await request(app).post('/api/members/'+other.member_id+'/spa-usage').send({member_plan_id:m.planId})).status).toBe(404);
  const use=()=>request(app).post('/api/members/'+m.member_id+'/spa-usage').send({member_plan_id:m.planId});
  const results=await Promise.all([use(),use()]);expect(results.map(r=>r.status).sort()).toEqual([201,409]);
  expect(number(`SELECT COUNT(*) FROM dbo.SPA_USAGE WHERE member_plan_id=${m.planId};`)).toBe(1);expect(number(`SELECT remaining_sessions FROM dbo.MEMBER_PLAN WHERE member_plan_id=${m.planId};`)).toBe(0);
  expect((await scan(m,A)).status).toBe(409);
 });
 it('shows future plans as not started without persisting an invalid stored status',async()=>{
  const m=await member('term','future');const response=await request(app).get('/api/members/'+m.member_id+'/plans');expect(response.status).toBe(200);expect(response.body[0].status).toBe('Chưa bắt đầu');
  expect((await request(app).get('/api/members/'+m.member_id)).body.status).toBe('Chưa bắt đầu');
  expect(number(`SELECT COUNT(*) FROM dbo.MEMBER_PLAN WHERE member_plan_id=${m.planId} AND status=N'Còn hiệu lực';`)).toBe(1);
 });
 it('prevents deleting a gate that has check-in history',async()=>{
  const m=await member();expect((await scan(m,A)).status).toBe(201);expect((await scan(m,A,'out')).status).toBe(201);
  expect((await request(app).delete('/api/branches/'+A.branch_id+'/gates/1')).status).toBe(409);
 });
 it('grants packages only after payment and renews term packages without overlapping dates',async()=>{
  const m=await member('none');const plan=plans.find(p=>p.service_name==='Gym'&&p.status==='Đang bán');
  const create=async()=>{const r=await request(app).post('/api/invoices').send({branch_id:A.branch_id,member_id:m.member_id,lines:[{plan_code:plan.plan_code,quantity:1}]});expect(r.status,r.body.message).toBe(201);return r.body;};
  const pay=invoice=>request(app).post('/api/invoices/'+invoice.invoice_id+'/confirm-payment').send({method:'Tiền mặt',expected_total:invoice.total,expected_prices:invoice.lines.map(l=>({line_no:l.line_no,unit_price:l.unit_price}))});
  const first=await create();expect((await request(app).get('/api/members/'+m.member_id+'/plans')).body).toHaveLength(0);expect((await pay(first)).status).toBe(200);expect((await pay(first)).status).toBe(200);
  const second=await create();expect((await pay(second)).status).toBe(200);
  const owned=(await request(app).get('/api/members/'+m.member_id+'/plans')).body.sort((a,b)=>a.start_date.localeCompare(b.start_date));expect(owned).toHaveLength(2);expect(owned[1].start_date>owned[0].end_date).toBe(true);expect(owned[1].status).toBe('Chưa bắt đầu');
  expect((await scan(m,A)).status).toBe(201);expect((await scan(m,A,'out')).status).toBe(201);
 });
});
