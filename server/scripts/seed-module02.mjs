import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import request from 'supertest';
const require=createRequire(import.meta.url);
require('dotenv').config({path:fileURLToPath(new URL('../.env.product-test',import.meta.url)),quiet:true});
if(process.env.DB_NAME!=='fitline_hub_test')throw Error('Module 02 demo seed only supports fitline_hub_test.');
const app=require('../src/app');const {poolPromise}=require('../src/config/database');
const admin=query=>execFileSync('sqlcmd',['-S',process.env.DB_SERVER+','+(process.env.DB_PORT||1433),'-d',process.env.DB_NAME,'-E','-C','-I','-b','-f','65001','-Q','SET NOCOUNT ON; SET XACT_ABORT ON; '+query],{encoding:'utf8',windowsHide:true});
const check=(r,status=200)=>{if(r.status!==status)throw Error(r.status+': '+r.body.message);return r.body;};
try{
 const services=check(await request(app).get('/api/services'));
 const branchRows=check(await request(app).get('/api/branches'));
 async function ensureBranch(label,patch={}){
  const name='DEMO M02 '+label;let branch=branchRows.find(b=>b.name===name);
  if(!branch){branch=check(await request(app).post('/api/branches').send({name,street:'Khu demo Module 02',ward:'Phường demo',city:'TP.HCM',open_time:'00:00:00',close_time:'23:59:59',capacity:3,status:'Mở cửa',phones:[],service_ids:services.map(s=>s.service_id),amenities:[],...patch}),201);branchRows.push(branch);}
  const context=check(await request(app).get('/api/gate-context?branch_id='+branch.branch_id));
  for(const gate_no of [1,2])if(!context.gates.some(g=>g.gate_no===gate_no))check(await request(app).post('/api/branches/'+branch.branch_id+'/gates').send({gate_no}),201);
  return branch;
 }
 const A=await ensureBranch('A - Tất cả dịch vụ');
 const B=await ensureBranch('B - Chỉ Yoga',{service_ids:[services.find(s=>s.name==='Yoga').service_id]});
 const full=await ensureBranch('Sức chứa 1',{capacity:1});
 const closed=await ensureBranch('Tạm đóng',{status:'Tạm đóng'});
 const outside=await ensureBranch('Ngoài giờ',{open_time:'00:00:00',close_time:'00:00:01'});
 const planRows=check(await request(app).get('/api/service-plans'));
 async function ensurePlan(service,label){
  let plan=planRows.find(p=>p.name==='DEMO M02 '+label);
  if(!plan){plan=check(await request(app).post('/api/service-plans').send({name:'DEMO M02 '+label,service_id:services.find(s=>s.name===service).service_id,price:100000,status:'Đang bán',image_url:null,duration_months:service==='Spa'?null:3,session_count:service==='PT'?10:null}),201);planRows.push(plan);}
  return plan;
 }
 const gym=await ensurePlan('Gym','Gym 3 tháng'),pt=await ensurePlan('PT','PT 10 buổi'),spa=await ensurePlan('Spa','Spa 1 lượt');
 const memberRows=check(await request(app).get('/api/members'));
 const fixtures=[['ok','Hợp lệ',gym,'today'],['pt','PT còn buổi',pt,'today'],['spa','Vé Spa',spa,'today'],['none','Chưa có gói',null,'today'],['expired','Gói hết hạn',gym,'expired'],['ptzero','PT hết buổi',pt,'zero'],['future','Gói chưa bắt đầu',gym,'future']];
 const cards=[];
 for(const [index,[key,label,plan,state]] of fixtures.entries()){
  const email='demo.m02.'+key+'@example.test';let member=memberRows.find(m=>m.email===email);
  if(!member){member=check(await request(app).post('/api/members').send({full_name:'DEMO M02 - '+label,phone:'09900002'+String(index+1).padStart(2,'0'),email,national_id:'9900000002'+String(index+1).padStart(2,'0'),gender:'Khác',dob:'2000-01-01'}),201);memberRows.push(member);}
  if(plan){
   const invoices=check(await request(app).get('/api/invoices?member_phone='+member.phone));
   let invoice=invoices.find(i=>i.lines.some(l=>l.plan_code===plan.plan_code));
   if(!invoice)invoice=check(await request(app).post('/api/invoices').send({branch_id:A.branch_id,member_id:member.member_id,lines:[{plan_code:plan.plan_code,quantity:1}]}),201);
   if(invoice.status!=='Đã thanh toán'){
    const paid=check(await request(app).post('/api/invoices/'+invoice.invoice_id+'/confirm-payment').send({method:'Tiền mặt',expected_total:invoice.total,expected_prices:invoice.lines.map(l=>({line_no:l.line_no,unit_price:l.unit_price}))}));
    if(paid.outcome!=='paid'&&paid.outcome!=='already_paid')throw Error('Demo payment did not complete.');
   }
   // Only the reserved demo members receive deliberately invalid entitlement fixtures.
   if(state==='expired')admin(`UPDATE dbo.MEMBER_PLAN SET start_date=DATEADD(year,-3,CAST(GETDATE() AS DATE)),status=N'Còn hiệu lực' WHERE member_id=${member.member_id} AND plan_code='${plan.plan_code}';`);
   if(state==='zero')admin(`UPDATE dbo.MEMBER_PLAN SET remaining_sessions=0,status=N'Đã dùng hết' WHERE member_id=${member.member_id} AND plan_code='${plan.plan_code}';`);
   if(state==='future')admin(`UPDATE dbo.MEMBER_PLAN SET start_date=DATEADD(day,1,CAST(GETDATE() AS DATE)),status=N'Còn hiệu lực' WHERE member_id=${member.member_id} AND plan_code='${plan.plan_code}';`);
  }
  cards.push({member_id:member.member_id,name:member.full_name,card_code:member.card_code,state});
 }
 const doc=`# Module 02 - Dữ liệu và luồng test Web

Web: http://localhost:5173/gate. API dùng DB fitline_hub_test.

## Chi nhánh demo

| Chi nhánh | ID | Điều kiện |
|---|---|---|
| ${A.name} | ${A.branch_id} | Mở gần cả ngày, sức chứa 3, cửa 1/2 |
| ${B.name} | ${B.branch_id} | Chỉ Yoga; gói Gym vẫn qua cổng được |
| ${full.name} | ${full.branch_id} | Chỉ cho 1 người đang ở trong |
| ${closed.name} | ${closed.branch_id} | Không nhận vào mới |
| ${outside.name} | ${outside.branch_id} | Chỉ mở 00:00:00 - 00:00:01; dùng test ngoài giờ |

## Thẻ hội viên

| Hội viên | ID | Mã thẻ | Trạng thái fixture |
|---|---|---|---|
${cards.map(m=>'| '+m.name+' | '+m.member_id+' | '+m.card_code+' | '+m.state+' |').join('\n')}

## Các bước test

| Bước | Thao tác Web | Kỳ vọng |
|---|---|---|
| 1 | /gate → chọn chi nhánh A, cửa 1 → tìm thẻ Hợp lệ → Quét vào | Thành công, có một lượt trong DB và số đang có mặt tăng 1 |
| 2 | Quét vào lại hoặc đổi sang B và quét vào cùng thẻ | Từ chối lượt đang mở trên toàn hệ thống |
| 3 | Quay lại A, cửa 2 → Quét ra | Ghi giờ ra; số đang có mặt giảm |
| 4 | Thẻ Hợp lệ có Gym → vào B chỉ có Yoga → ra ở B | Vẫn thành công vì cổng chung không xét dịch vụ tại CN |
| 5 | Thử thẻ Chưa có gói, Gói hết hạn, PT hết buổi, Gói chưa bắt đầu | Từ chối, không thêm CHECKIN |
| 6 | Dùng thẻ hợp lệ vào CN Tạm đóng / Ngoài giờ | Từ chối đúng lý do |
| 7 | CN Sức chứa 1: một thẻ hợp lệ vào, thẻ PT khác thử vào | Người thứ hai bị chặn; quét ra người thứ nhất để phục hồi |
| 8 | Chọn tài khoản Vé Spa → Hồ sơ → Gói dịch vụ của bạn; xem còn 1 lượt. Qua cổng và ra rồi xem lại | Qua cổng không trừ vé |
| 9 | Ở Hồ sơ → Gói dịch vụ của bạn → Đã sử dụng vé Spa → xác nhận → tải lại | Còn 0 lượt và nút dùng lại bị khóa; dữ liệu đã lưu DB |
| 10 | Lễ tân → Ra vào, chọn đúng CN; hội viên → Lịch sử → Ra vào | Hiện lượt vừa quét từ DB |
| 11 | Quản lý → Danh mục → Chi nhánh → Chi tiết/Sửa → Cửa kiểm soát | Thêm cửa được; không xóa cửa đã có lịch sử |
| 12 | Quản lý → Danh mục → Gói dịch vụ; mua gói ở quầy và thanh toán | Gói chỉ được cấp sau thanh toán; gia hạn thời hạn không chồng lấn |

Các hồ sơ demo, hóa đơn mô phỏng và gói trên được lưu để test. Script không xóa lịch sử quét hoặc cấp lại vé Spa đã dùng. Module 02 kiểm tra thời gian thực của SQL Server, không nhận thời gian tùy ý từ trình duyệt. Hệ thống đang dùng đổi vai demo, chưa có xác thực/phân quyền tài khoản thực tế.
`;
 await writeFile(new URL('../../docs/module-02-demo.md',import.meta.url),doc,'utf8');
 console.log(JSON.stringify({branches:[A,B,full,closed,outside].map(b=>({id:b.branch_id,name:b.name})),cards},null,2));
}finally{await (await poolPromise).close();}
