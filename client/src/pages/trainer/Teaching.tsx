import {useEffect,useState} from 'react';
import {ptApi,type Appointment} from '@/api/staff-pt';
import {useEmployeeAccounts} from '@/data/employee-accounts';
import {Button} from '@/components/ui/button';
import {PageHeading,InfoTable,InfoCell} from '@/components/shared/MemberPage';
import {SectionCard} from '@/components/shared/StaffPage';
import {TableRow} from '@/components/ui/table';
import AppointmentCalendar from '@/components/shared/AppointmentCalendar';
export default function Teaching(){
 const {active}=useEmployeeAccounts('trainer');
 const trainer=active?.staff_id??0;
 const [rows,setRows]=useState<Appointment[]>([]),[error,setError]=useState('');
 const load=()=>{if(trainer)ptApi.appointments({trainer_id:trainer}).then(setRows).catch(e=>setError(e.message));};
 useEffect(()=>{if(trainer)load();else Promise.resolve().then(()=>setRows([]));},[trainer]);
 const act=async(row:Appointment,kind:'cancel'|'complete')=>{try{if(kind==='cancel')await ptApi.cancel(row.appointment_id);else await ptApi.complete(row.appointment_id,trainer);await load();window.dispatchEvent(new Event('fitlife:pt-changed'));}catch(e){setError(e instanceof Error?e.message:'Không cập nhật được lịch.');}};
 return <div className="space-y-6"><PageHeading title="Lịch dạy" description="HLV ghi nhận buổi tập đã hoàn thành."/>
 <p>Huấn luyện viên: <strong>{active?.full_name??'Chưa chọn nhân viên'}</strong></p>
 {error&&<p role="alert" className="text-red-600">{error}</p>}
 <AppointmentCalendar key={trainer} rows={rows} showMember trainerId={trainer} onChanged={load}/>
 <SectionCard title="Buổi PT"><InfoTable headers={['Ngày','Giờ','Hội viên','Chi nhánh','Gói','Trạng thái','']}>{rows.map(r=><TableRow key={r.appointment_id}><InfoCell>{r.appt_date}</InfoCell><InfoCell>{r.start_time}</InfoCell><InfoCell>{r.member_name}</InfoCell><InfoCell>{r.branch_name}</InfoCell><InfoCell>{r.plan_name}</InfoCell><InfoCell>{r.status}</InfoCell><InfoCell>{r.status==='Đã đặt'&&<div className="flex gap-2"><Button size="sm" onClick={()=>act(r,'complete')}>Hoàn thành</Button><Button size="sm" variant="outline" onClick={()=>act(r,'cancel')}>Hủy</Button></div>}</InfoCell></TableRow>)}</InfoTable></SectionCard></div>;
}
