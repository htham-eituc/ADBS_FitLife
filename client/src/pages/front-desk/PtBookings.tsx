import {useEffect,useState} from 'react';
import {ptApi,type Appointment} from '@/api/staff-pt';
import {useActiveBranch} from '@/data/active-branch';
import {Button} from '@/components/ui/button';
import {PageHeading,InfoTable,InfoCell} from '@/components/shared/MemberPage';
import {SectionCard} from '@/components/shared/StaffPage';
import {TableRow} from '@/components/ui/table';
import BookingDialog from '../schedule/BookingDialog';
export default function PtBookings(){
 const branch=useActiveBranch(),[rows,setRows]=useState<Appointment[]>([]),[open,setOpen]=useState(false),[error,setError]=useState('');
 const load=()=>ptApi.appointments({branch_id:branch}).then(setRows).catch(e=>setError(e.message));
 useEffect(()=>{load();const refresh=()=>load();window.addEventListener('fitlife:pt-changed',refresh);return()=>window.removeEventListener('fitlife:pt-changed',refresh);},[branch]);
 const cancel=async(row:Appointment)=>{if(!window.confirm(`Hủy lịch ${row.appointment_id}?`))return;try{await ptApi.cancel(row.appointment_id);await load();}catch(e){setError(e instanceof Error?e.message:'Không hủy được.');}};
 return <div className="space-y-6"><PageHeading title="Lịch PT" description="Đặt và quản lý lịch PT tại chi nhánh." action={<Button onClick={()=>setOpen(true)}>Đặt lịch hộ hội viên</Button>}/>{error&&<p role="alert" className="text-red-600">{error}</p>}
 <SectionCard title="Lịch hẹn"><InfoTable headers={['Mã','Ngày','Giờ','Hội viên','HLV','Gói','Trạng thái','']}>{rows.map(r=><TableRow key={r.appointment_id}><InfoCell>{r.appointment_id}</InfoCell><InfoCell>{r.appt_date}</InfoCell><InfoCell>{r.start_time}</InfoCell><InfoCell>{r.member_name}</InfoCell><InfoCell>{r.trainer_name}</InfoCell><InfoCell>{r.plan_name}</InfoCell><InfoCell>{r.status}</InfoCell><InfoCell>{r.status==='Đã đặt'&&<Button size="sm" variant="outline" onClick={()=>cancel(r)}>Hủy</Button>}</InfoCell></TableRow>)}</InfoTable></SectionCard>
 {open && <BookingDialog open={open} onOpenChange={setOpen} forMember onBooked={load}/>}</div>;
}
