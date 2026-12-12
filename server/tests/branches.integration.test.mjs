import { beforeAll,afterAll,describe,it,expect } from 'vitest';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import request from 'supertest';
const require=createRequire(import.meta.url);
const requested=process.env.npm_lifecycle_event==='test:branches:db';
if(requested){require('dotenv').config({path:fileURLToPath(new URL('../.env.product-test',import.meta.url)),quiet:true});if(process.env.DB_NAME!=='fitline_hub_test')throw Error('Branch integration tests require fitline_hub_test.');}
describe.runIf(requested)('Branch/services/amenities API to SQL Server',()=>{
 let app,pool,gym,pt,amenity,member,product;
 const branches=[],staffIds=[],planIds=[],appointmentIds=[];
 const prefix='BRANCH-TEST-'+randomUUID().replaceAll('-','').slice(0,10);
 const digits=String(Date.now()).slice(-9);
 let originalPairs;
 const admin=query=>execFileSync('sqlcmd',['-S',process.env.DB_SERVER+','+(process.env.DB_PORT||1433),'-d',process.env.DB_NAME,'-E','-C','-I','-b','-f','65001','-h','-1','-W','-w','65535','-Q','SET NOCOUNT ON; SET XACT_ABORT ON; '+query],{encoding:'utf8',windowsHide:true}).trim();
 const count=query=>Number(admin(query));
 const input=(label='branch')=>({name:prefix+'-'+label,street:'1 Đường thử nghiệm',ward:'Phường thử',city:'TP.HCM',open_time:'06:00',close_time:'22:00',capacity:100,status:'Tạm đóng',phones:['02812345678'],service_ids:[gym.service_id,pt.service_id],amenities:[{amenity_id:amenity.amenity_id,quantity:2}]});
 const body=branch=>({name:branch.name,street:branch.street,ward:branch.ward,city:branch.city,open_time:branch.open_time,close_time:branch.close_time,capacity:branch.capacity,status:branch.status,phones:branch.phones,service_ids:branch.service_ids,amenities:branch.amenities.map(({amenity_id,quantity})=>({amenity_id,quantity}))});
 async function create(label='branch',patch={}) {const r=await request(app).post('/api/branches').send({...input(label),...patch});expect(r.status,r.body.message).toBe(201);branches.push(r.body.branch_id);return r.body;}
 async function update(branch,patch={}) {return request(app).put('/api/branches/'+branch.branch_id).send({...body(branch),...patch});}
 function addManager(id){const data=JSON.parse(admin(`BEGIN TRAN; DECLARE @id INT; SELECT @id=COALESCE(MAX(staff_id),0)+1 FROM dbo.STAFF WITH(TABLOCKX,HOLDLOCK); INSERT dbo.STAFF(staff_id,full_name,phone) VALUES(@id,N'${prefix}','029${digits}'); INSERT dbo.WORK_ASSIGNMENT(staff_id,start_date,branch_id,position) VALUES(@id,CAST(GETDATE() AS DATE),${id},N'Quản lý chi nhánh'); COMMIT; SELECT @id AS id FOR JSON PATH;`));staffIds.push(data[0].id);return data[0].id;}
 async function openBranch(label,serviceIds){let branch=await create(label,{service_ids:serviceIds??[gym.service_id,pt.service_id]});admin(`INSERT dbo.ACCESS_GATE(branch_id,gate_no) VALUES(${branch.branch_id},1);`);addManager(branch.branch_id);const r=await update(branch,{status:'Mở cửa'});expect(r.status,r.body.message).toBe(200);return r.body;}
 beforeAll(async()=>{
  app=require('../src/app');pool=await require('../src/config/database').poolPromise;
  originalPairs=admin('SELECT branch_id,service_id FROM dbo.BRANCH_SERVICE ORDER BY branch_id,service_id FOR JSON PATH;');
  const services=await request(app).get('/api/services');expect(services.status).toBe(200);gym=services.body.find(x=>x.name==='Gym');pt=services.body.find(x=>x.name==='PT');expect(gym).toBeTruthy();expect(pt).toBeTruthy();
  let r=await request(app).post('/api/amenities').send({name:prefix,description:'Test fixture',branches:[]});expect(r.status,r.body.message).toBe(201);amenity=r.body;
  r=await request(app).post('/api/products').send({name:prefix,category:'Phụ kiện',price:10000,status:'Đang bán',image_url:null});expect(r.status,r.body.message).toBe(201);product=r.body;
  r=await request(app).post('/api/members').send({full_name:prefix,phone:'0'+digits,email:prefix+'@example.test',national_id:'888'+digits,gender:'Nam',dob:'2000-01-01'});expect(r.status,r.body.message).toBe(201);member=r.body;
  const rows=JSON.parse(admin(`INSERT dbo.MEMBER_PLAN(member_id,plan_code,start_date,remaining_sessions,status) VALUES(${member.member_id},'TERM01',CAST(GETDATE() AS DATE),NULL,N'Còn hiệu lực'); SELECT member_plan_id AS id FROM dbo.MEMBER_PLAN WHERE member_id=${member.member_id} FOR JSON PATH;`).split('\n').at(-1));planIds.push(...rows.map(x=>x.id));
 },30000);
 afterAll(async()=>{
  try{
   for(const id of branches){admin(`DELETE FROM dbo.CHECKIN WHERE branch_id=${id}; DELETE FROM dbo.PT_APPOINTMENT WHERE branch_id=${id}; DELETE FROM dbo.WORK_ASSIGNMENT WHERE branch_id=${id}; DELETE FROM dbo.ACCESS_GATE WHERE branch_id=${id}; DELETE FROM dbo.BRANCH_PHONE WHERE branch_id=${id}; DELETE FROM dbo.BRANCH_SERVICE WHERE branch_id=${id}; DELETE FROM dbo.BRANCH_AMENITY WHERE branch_id=${id}; DELETE FROM dbo.STOCK WHERE branch_id=${id}; DELETE FROM dbo.BRANCH WHERE branch_id=${id} AND name LIKE '${prefix}%';`);}
   for(const id of staffIds)admin(`DELETE FROM dbo.STAFF WHERE staff_id=${id} AND full_name=N'${prefix}';`);
   if(member){admin(`DELETE FROM dbo.MEMBER_PLAN WHERE member_id=${member.member_id};`);await request(app).delete('/api/members/'+member.member_id);}
   if(product)await request(app).delete('/api/products/'+product.product_id);
   if(amenity)await request(app).delete('/api/amenities/'+amenity.amenity_id);
   if(originalPairs)expect(admin('SELECT branch_id,service_id FROM dbo.BRANCH_SERVICE ORDER BY branch_id,service_id FOR JSON PATH;')).toBe(originalPairs);
  }finally{if(pool)await pool.close();}
 },30000);
 it('creates real zero-stock pairs and edits branch phones/amenities',async()=>{
  const branch=await create('create');
  expect(count(`SELECT COUNT(*) FROM dbo.STOCK WHERE branch_id=${branch.branch_id};`)).toBe(count('SELECT COUNT(*) FROM dbo.PRODUCT;'));
  expect(count(`SELECT SUM(quantity) FROM dbo.STOCK WHERE branch_id=${branch.branch_id};`)).toBe(0);
  const r=await update(branch,{name:prefix+'-updated',phones:['028 8765 4321'],amenities:[{amenity_id:amenity.amenity_id,quantity:7}]});expect(r.status,r.body.message).toBe(200);expect(r.body.phones).toEqual(['02887654321']);expect(r.body.amenities[0].quantity).toBe(7);
  expect((await request(app).get('/api/branches/'+branch.branch_id)).body.name).toBe(prefix+'-updated');
 });
 it('rejects invalid/dangling input and rolls back the full branch insert',async()=>{
  let r=await request(app).post('/api/branches').send({...input('invalid'),open_time:'23:00',close_time:'06:00'});expect(r.status).toBe(400);
  r=await request(app).post('/api/branches').send({...input('bad-reference'),amenities:[{amenity_id:2147483647,quantity:1}]});expect(r.status).toBe(400);
  expect(count(`SELECT COUNT(*) FROM dbo.BRANCH WHERE name=N'${prefix}-bad-reference';`)).toBe(0);
 });
 it('creates an open branch and changes status without gates, managers or services',async()=>{
  const branch=await create('opening',{status:'Mở cửa',service_ids:[]});
  expect(branch.status).toBe('Mở cửa');expect(branch.gate_count).toBe(0);expect(branch.manager_count).toBe(0);
  expect((await request(app).get('/api/branches/'+branch.branch_id)).body.status).toBe('Mở cửa');
  let r=await update(branch,{status:'Tạm đóng'});expect(r.status,r.body.message).toBe(200);expect(r.body.status).toBe('Tạm đóng');
  r=await update(r.body,{status:'Mở cửa',service_ids:[gym.service_id]});expect(r.status,r.body.message).toBe(200);
  r=await update(r.body,{service_ids:[],confirm_service_removal:true});expect(r.status,r.body.message).toBe(200);expect(r.body.service_ids).toEqual([]);
 });
 it('requires an active-member warning confirmation and rolls back other edits on rejection',async()=>{
  const branch=await create('warning');
  let r=await update(branch,{name:prefix+'-must-rollback',service_ids:[pt.service_id]});expect(r.status).toBe(409);expect(r.body.message).toContain('xác nhận');
  expect((await request(app).get('/api/branches/'+branch.branch_id)).body.name).toBe(branch.name);
  r=await update(branch,{service_ids:[pt.service_id],confirm_service_removal:true});expect(r.status,r.body.message).toBe(200);
  expect(count(`SELECT COUNT(*) FROM dbo.MEMBER_PLAN WHERE member_id=${member.member_id};`)).toBe(1);
 });
 it('enforces the same removal warning through the existing Services API',async()=>{
  const branch=await create('legacy-service');
  const services=(await request(app).get('/api/services')).body;const service=services.find(x=>x.service_id===gym.service_id);
  const payload={name:service.name,description:service.description,image_url:service.image_url,branch_ids:service.branch_ids.filter(id=>id!==branch.branch_id)};
  let r=await request(app).put('/api/services/'+service.service_id).send(payload);expect(r.status).toBe(409);
  expect(count(`SELECT COUNT(*) FROM dbo.BRANCH_SERVICE WHERE branch_id=${branch.branch_id} AND service_id=${gym.service_id};`)).toBe(1);
  r=await request(app).put('/api/services/'+service.service_id).send({...payload,confirm_service_removal:true});expect(r.status,r.body.message).toBe(200);
  r=await request(app).delete('/api/services/'+service.service_id);expect(r.status).toBe(409);
 });
 it('allows status, hours and service changes without modifying staff, gates or booked PT appointments',async()=>{
  const branch=await openBranch('independent-status');
  const fixture=JSON.parse(admin(`BEGIN TRAN; DECLARE @plan INT,@appointment INT; INSERT dbo.MEMBER_PLAN(member_id,plan_code,start_date,remaining_sessions,status) VALUES(${member.member_id},'PT01',CAST(GETDATE() AS DATE),10,N'Còn hiệu lực'); SELECT @plan=MAX(member_plan_id) FROM dbo.MEMBER_PLAN WHERE member_id=${member.member_id}; SELECT @appointment=COALESCE(MAX(appointment_id),0)+1 FROM dbo.PT_APPOINTMENT WITH(TABLOCKX,HOLDLOCK); INSERT dbo.PT_APPOINTMENT(appointment_id,member_plan_id,trainer_id,branch_id,appt_date,start_time,status) SELECT @appointment,@plan,MIN(staff_id),${branch.branch_id},'2099-12-30','07:00',N'Đã đặt' FROM dbo.TRAINER; COMMIT; SELECT @plan AS plan_id,@appointment AS appointment_id FOR JSON PATH;`))[0];planIds.push(fixture.plan_id);appointmentIds.push(fixture.appointment_id);
  const before=admin(`SELECT * FROM dbo.WORK_ASSIGNMENT WHERE branch_id=${branch.branch_id} FOR JSON PATH;`);
  const appointmentBefore=admin(`SELECT * FROM dbo.PT_APPOINTMENT WHERE appointment_id=${fixture.appointment_id} FOR JSON PATH;`);
  let r=await update(branch,{status:'Tạm đóng'});expect(r.status,r.body.message).toBe(200);expect(r.body.status).toBe('Tạm đóng');
  r=await update(r.body,{status:'Mở cửa',open_time:'09:00',service_ids:[],confirm_service_removal:true});expect(r.status,r.body.message).toBe(200);expect(r.body.status).toBe('Mở cửa');expect(r.body.service_ids).toEqual([]);
  expect(admin(`SELECT * FROM dbo.WORK_ASSIGNMENT WHERE branch_id=${branch.branch_id} FOR JSON PATH;`)).toBe(before);
  expect(admin(`SELECT * FROM dbo.PT_APPOINTMENT WHERE appointment_id=${fixture.appointment_id} FOR JSON PATH;`)).toBe(appointmentBefore);
  expect(count(`SELECT COUNT(*) FROM dbo.ACCESS_GATE WHERE branch_id=${branch.branch_id};`)).toBe(1);
  r=await update(r.body,{status:'Tạm đóng'});expect(r.status,r.body.message).toBe(200);
  r=await request(app).delete('/api/branches/'+branch.branch_id);expect(r.status).toBe(409);
 });
 it('saves amenity allocations atomically, rejects zero quantities, and removes allocations on delete',async()=>{
  const branch=await create('amenity');
  let r=await request(app).post('/api/amenities').send({name:prefix+'-locker',description:'Tủ đồ',branches:[{branch_id:branch.branch_id,quantity:0}]});expect(r.status).toBe(400);
  r=await request(app).post('/api/amenities').send({name:prefix+'-locker',description:'Tủ đồ',branches:[{branch_id:branch.branch_id,quantity:3}]});expect(r.status,r.body.message).toBe(201);const id=r.body.amenity_id;
  try{
   r=await request(app).put('/api/amenities/'+id).send({name:prefix+'-must-rollback',description:'',branches:[{branch_id:2147483647,quantity:4}]});expect(r.status).toBe(400);
   r=await request(app).get('/api/amenities/'+id);expect(r.body.name).toBe(prefix+'-locker');expect(r.body.branches[0].quantity).toBe(3);
  }finally{expect((await request(app).delete('/api/amenities/'+id)).status).toBe(204);}
  expect(count(`SELECT COUNT(*) FROM dbo.BRANCH_AMENITY WHERE amenity_id=${id};`)).toBe(0);
 });
 it('deletes only an unused closed branch and its zero-stock/configuration rows',async()=>{
  const branch=await create('delete');const r=await request(app).delete('/api/branches/'+branch.branch_id);expect(r.status,r.body.message).toBe(204);
  expect(count(`SELECT COUNT(*) FROM dbo.STOCK WHERE branch_id=${branch.branch_id};`)).toBe(0);
  expect((await request(app).get('/api/branches/'+branch.branch_id)).status).toBe(404);
 });
 it('keeps every branch/product stock pair consistent during concurrent creation',async()=>{
  let [branchResult,productResult]=await Promise.all([
   request(app).post('/api/branches').send(input('concurrent')),
   request(app).post('/api/products').send({name:prefix+'-concurrent',category:'Phụ kiện',price:10000,status:'Đang bán',image_url:null}),
  ]);
  if(branchResult.status===409)branchResult=await request(app).post('/api/branches').send(input('concurrent'));
  if(branchResult.status===201)branches.push(branchResult.body.branch_id);
  if(productResult.status===409)productResult=await request(app).post('/api/products').send({name:prefix+'-concurrent',category:'Phụ kiện',price:10000,status:'Đang bán',image_url:null});
  try{
   expect(branchResult.status,branchResult.body.message).toBe(201);expect(productResult.status,productResult.body.message).toBe(201);
   expect(count(`SELECT COUNT(*) FROM dbo.STOCK WHERE branch_id=${branchResult.body.branch_id} AND product_id=${productResult.body.product_id} AND quantity=0;`)).toBe(1);
   expect(count(`SELECT COUNT(*) FROM dbo.PRODUCT p WHERE NOT EXISTS(SELECT 1 FROM dbo.STOCK s WHERE s.branch_id=${branchResult.body.branch_id} AND s.product_id=p.product_id);`)).toBe(0);
  }finally{if(productResult.status===201)expect((await request(app).delete('/api/products/'+productResult.body.product_id)).status).toBe(204);}
 },15000);
});
