import {useEffect,useState} from 'react';
import {ptApi,staffApi,type Appointment,type Staff} from '@/api/staff-pt';
import {useActiveBranch} from '@/data/active-branch';
import {Button} from '@/components/ui/button';
import {PageHeading,InfoTable,InfoCell} from '@/components/shared/MemberPage';
import {SectionCard} from '@/components/shared/StaffPage';
import {TableRow} from '@/components/ui/table';
export default function Teaching(){
 const branch=useActiveBranch(),[trainers,setTrainers]=useState<Staff[]>([]),[trainer,setTrainer]=useState(0),[rows,setRows]=useState<Appointment[]>([]),[error,setError]=useState('');
 useEffect(()=>{staffApi.list(branch).then(all=>{const t=all.filter(s=>s.position==='HLV');setTrainers(t);setTrainer(current=>t.some(x=>x.staff_id===current)?current:t[0]?.staff_id??0);}).catch(e=>setError(e.message));},[branch]);
 const load=()=>{if(trainer)ptApi.appointments({trainer_id:trainer}).then(setRows).catch(e=>setError(e.message));};
 useEffect(()=>{load();},[trainer]);
 const act=async(row:Appointment,kind:'cancel'|'complete')=>{try{if(kind==='cancel')await ptApi.cancel(row.appointment_id);else await ptApi.complete(row.appointment_id,trainer);await load();window.dispatchEvent(new Event('fitlife:pt-changed'));}catch(e){setError(e instanceof Error?e.message:'Không cập nhật được lịch.');}};
 return <div className="space-y-6"><PageHeading title="Lịch dạy" description="HLV ghi nhận buổi tập đã hoàn thành."/>
 <label>Huấn luyện viên<select className="ml-2 rounded border p-2" value={trainer} onChange={e=>setTrainer(Number(e.target.value))}>{trainers.map(t=><option key={t.staff_id} value={t.staff_id}>{t.full_name}</option>)}</select></label>
 {error&&<p role="alert" className="text-red-600">{error}</p>}
 <SectionCard title="Buổi PT"><InfoTable headers={['Ngày','Giờ','Hội viên','Chi nhánh','Gói','Trạng thái','']}>{rows.map(r=><TableRow key={r.appointment_id}><InfoCell>{r.appt_date}</InfoCell><InfoCell>{r.start_time}</InfoCell><InfoCell>{r.member_name}</InfoCell><InfoCell>{r.branch_name}</InfoCell><InfoCell>{r.plan_name}</InfoCell><InfoCell>{r.status}</InfoCell><InfoCell>{r.status==='Đã đặt'&&<div className="flex gap-2"><Button size="sm" onClick={()=>act(r,'complete')}>Hoàn thành</Button><Button size="sm" variant="outline" onClick={()=>act(r,'cancel')}>Hủy</Button></div>}</InfoCell></TableRow>)}</InfoTable></SectionCard></div>;
}
