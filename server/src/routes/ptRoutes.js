const express=require('express');
const {sql,poolPromise}=require('../config/database');
const AppError=require('../errors/AppError');
const router=express.Router();
const request=async()=> (await poolPromise).request();
const positive=v=>Number.isInteger(Number(v))&&Number(v)>0&&Number(v)<=2147483647;
const date=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&!Number.isNaN(Date.parse(v))&&new Date(v).toISOString().slice(0,10)===v;
const time=v=>typeof v==='string'&&/^\d{2}:00$/.test(v)&&Number(v.slice(0,2))<24;
const dbError=e=>{
 if(e instanceof AppError)return e;
 if(e.number===50001)return new AppError(400,e.message);
 if([50002,2601,2627,547].includes(e.number))return new AppError(409,e.message);
 if(e.number===50004)return new AppError(404,e.message);
 return e;
};
const wrap=fn=>async(req,res,next)=>{try{await fn(req,res);}catch(e){next(dbError(e));}};
const appointmentSelect=`SELECT a.appointment_id,a.member_plan_id,a.trainer_id,a.branch_id,
 CONVERT(char(10),a.appt_date,23) AS appt_date,CONVERT(char(5),a.start_time,108) AS start_time,
 a.status,a.completed_at,m.member_id,m.full_name AS member_name,s.full_name AS trainer_name,
 b.name AS branch_name,p.name AS plan_name,mp.remaining_sessions,r.rating,r.comment
 FROM dbo.PT_APPOINTMENT a JOIN dbo.MEMBER_PLAN mp ON mp.member_plan_id=a.member_plan_id
 JOIN dbo.MEMBER m ON m.member_id=mp.member_id JOIN dbo.STAFF s ON s.staff_id=a.trainer_id
 JOIN dbo.BRANCH b ON b.branch_id=a.branch_id JOIN dbo.SERVICE_PLAN p ON p.plan_code=mp.plan_code
 LEFT JOIN dbo.TRAINER_REVIEW r ON r.appointment_id=a.appointment_id`;
router.get('/pt/branches',wrap(async(req,res)=>{const r=await (await request()).query('SELECT branch_id,name,CONVERT(char(5),open_time,108) AS open_time,CONVERT(char(5),close_time,108) AS close_time FROM dbo.BRANCH ORDER BY branch_id');res.json(r.recordset);}));
router.get('/pt/appointments',wrap(async(req,res)=>{
 const {branch_id,member_id,trainer_id}=req.query;
 if([branch_id,member_id,trainer_id].some(v=>v!==undefined&&!positive(v)))throw new AppError(400,'Bộ lọc không hợp lệ.');
 const r=await (await request()).input('branch',sql.Int,branch_id??null).input('member',sql.Int,member_id??null).input('trainer',sql.Int,trainer_id??null)
 .query(`${appointmentSelect} WHERE (@branch IS NULL OR a.branch_id=@branch) AND (@member IS NULL OR m.member_id=@member) AND (@trainer IS NULL OR a.trainer_id=@trainer) ORDER BY a.appt_date DESC,a.start_time DESC`);
 res.json(r.recordset);
}));
router.get('/pt/availability',wrap(async(req,res)=>{
 const {branch_id,appt_date,member_id}=req.query;
 if(!positive(branch_id)||!date(appt_date)||(member_id!==undefined&&!positive(member_id)))throw new AppError(400,'Chi nhánh, hội viên hoặc ngày không hợp lệ.');
 const r=await (await request()).input('branch',sql.Int,branch_id).input('date',sql.Date,appt_date).input('member',sql.Int,member_id??null).query(`
 SELECT t.staff_id AS trainer_id,s.full_name AS trainer_name,CONVERT(char(5),slot.start_time,108) AS start_time,t.avg_rating
 FROM dbo.TRAINER t JOIN dbo.STAFF s ON s.staff_id=t.staff_id
 JOIN dbo.BRANCH b ON b.branch_id=@branch AND b.status=N'Mở cửa'
 CROSS APPLY (SELECT DATEADD(hour,n.n,CONVERT(time(0),'00:00')) AS start_time FROM (VALUES(0),(1),(2),(3),(4),(5),(6),(7),(8),(9),(10),(11),(12),(13),(14),(15),(16),(17),(18),(19),(20),(21),(22)) n(n)) slot
 WHERE @date>=CONVERT(date,SYSDATETIME()) AND slot.start_time>=b.open_time AND DATEADD(hour,1,slot.start_time)<=b.close_time
 AND slot.start_time<b.close_time
 AND EXISTS(SELECT 1 FROM dbo.WORK_ASSIGNMENT w WHERE w.staff_id=t.staff_id AND w.position=N'HLV' AND w.start_date<=@date AND (w.end_date IS NULL OR w.end_date>=@date))
 AND EXISTS(SELECT 1 FROM dbo.BRANCH_SERVICE bs JOIN dbo.SERVICE s ON s.service_id=bs.service_id WHERE bs.branch_id=b.branch_id AND s.name=N'PT')
 AND (@date>CONVERT(date,SYSDATETIME()) OR slot.start_time>CONVERT(time(0),SYSDATETIME()))
 AND NOT EXISTS(SELECT 1 FROM dbo.PT_APPOINTMENT a WHERE a.trainer_id=t.staff_id AND a.appt_date=@date AND a.start_time=slot.start_time AND a.status<>N'Hủy')
 AND NOT EXISTS(SELECT 1 FROM dbo.PT_APPOINTMENT a JOIN dbo.MEMBER_PLAN mp ON mp.member_plan_id=a.member_plan_id WHERE mp.member_id=@member AND a.appt_date=@date AND a.start_time=slot.start_time AND a.status<>N'Hủy')
 ORDER BY s.full_name,slot.start_time`);
 res.json(r.recordset);
}));
router.post('/pt/appointments',wrap(async(req,res)=>{
 const v=req.body;if(!positive(v.member_plan_id)||!positive(v.trainer_id)||!positive(v.branch_id)||!date(v.appt_date)||!time(v.start_time))throw new AppError(400,'Dữ liệu đặt lịch không hợp lệ.');
 const r=await (await request()).input('member_plan_id',sql.Int,v.member_plan_id).input('trainer_id',sql.Int,v.trainer_id).input('branch_id',sql.Int,v.branch_id).input('appt_date',sql.Date,v.appt_date).input('start_time',sql.Time(0),new Date(`1970-01-01T${v.start_time}:00Z`)).execute('dbo.usp_CreatePtAppointment');
 res.status(201).json(r.recordset[0]);
}));
router.post('/pt/appointments/:id/cancel',wrap(async(req,res)=>{
 if(!positive(req.params.id))throw new AppError(400,'Mã lịch không hợp lệ.');
 await (await request()).input('appointment_id',sql.Int,req.params.id).execute('dbo.usp_CancelPtAppointment');res.status(204).end();
}));
router.post('/pt/appointments/:id/complete',wrap(async(req,res)=>{
 if(!positive(req.params.id)||!positive(req.body.trainer_id))throw new AppError(400,'Mã lịch hoặc HLV không hợp lệ.');
 await (await request()).input('appointment_id',sql.Int,req.params.id).input('trainer_id',sql.Int,req.body.trainer_id).execute('dbo.usp_CompletePtAppointment');res.status(204).end();
}));
router.post('/pt/appointments/:id/review',wrap(async(req,res)=>{
 if(!positive(req.params.id)||!positive(req.body.member_id)||!Number.isInteger(req.body.rating)||req.body.rating<1||req.body.rating>5|| (req.body.comment!=null&&(typeof req.body.comment!=='string'||req.body.comment.length>2000)))throw new AppError(400,'Đánh giá không hợp lệ.');
 await (await request()).input('appointment_id',sql.Int,req.params.id).input('member_id',sql.Int,req.body.member_id).input('rating',sql.TinyInt,req.body.rating).input('comment',sql.NVarChar(2000),req.body.comment??null).execute('dbo.usp_ReviewTrainer');res.status(204).end();
}));
router.get('/pt/trainers/:id/reviews',wrap(async(req,res)=>{
 if(!positive(req.params.id))throw new AppError(400,'Mã HLV không hợp lệ.');
 const r=await (await request()).input('id',sql.Int,req.params.id).query(`SELECT r.appointment_id,r.rating,r.comment,r.reviewed_at,m.full_name AS member_name FROM dbo.TRAINER_REVIEW r JOIN dbo.PT_APPOINTMENT a ON a.appointment_id=r.appointment_id JOIN dbo.MEMBER_PLAN mp ON mp.member_plan_id=a.member_plan_id JOIN dbo.MEMBER m ON m.member_id=mp.member_id WHERE a.trainer_id=@id ORDER BY r.reviewed_at DESC`);res.json(r.recordset);
}));
router.get('/pt/commissions',wrap(async(req,res)=>{
 const year=Number(req.query.year),month=Number(req.query.month);
 if(!Number.isInteger(year)||year<1||year>9999||!Number.isInteger(month)||month<1||month>12)throw new AppError(400,'Kỳ hoa hồng không hợp lệ.');
 const r=await (await request()).input('year',sql.SmallInt,year).input('month',sql.TinyInt,month).query(`
 DECLARE @from_date date=DATEFROMPARTS(@year,@month,1);
 DECLARE @to_date date=EOMONTH(@from_date);
 EXEC dbo.usp_GetPtCommissions @from_date=@from_date,@to_date=@to_date;
 `);res.json(r.recordset);
}));
router.get('/pt/commission-rates',wrap(async(req,res)=>{const r=await (await request()).query('SELECT [year],[month],rate FROM dbo.COMMISSION_RATE ORDER BY [year] DESC,[month] DESC');res.json(r.recordset);}));
router.put('/pt/commission-rates/:year/:month',wrap(async(req,res)=>{
 const year=Number(req.params.year),month=Number(req.params.month),rate=req.body.rate;
 if(!Number.isInteger(year)||year<1||year>9999||!Number.isInteger(month)||month<1||month>12||typeof rate!=='number'||!Number.isFinite(rate)||rate<0)throw new AppError(400,'Mức hoa hồng không hợp lệ.');
 await (await request()).input('year',sql.SmallInt,year).input('month',sql.TinyInt,month).input('rate',sql.Decimal(19,2),rate).query(`SET XACT_ABORT ON; BEGIN TRAN; UPDATE dbo.COMMISSION_RATE WITH (UPDLOCK,SERIALIZABLE) SET rate=@rate WHERE [year]=@year AND [month]=@month; IF @@ROWCOUNT=0 INSERT dbo.COMMISSION_RATE([year],[month],rate) VALUES(@year,@month,@rate); COMMIT;`);
 res.json({year,month,rate});
}));
module.exports=router;
