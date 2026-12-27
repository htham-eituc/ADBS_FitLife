import {useEffect,useState} from 'react';
import FormDialog from '@/components/shared/FormDialog';
import {ptApi,type Slot} from '@/api/staff-pt';
import {memberApi,type Member,type MemberPlan} from '@/api/members';
import {request} from '@/api/http';
import {useActiveMember} from '@/data/member-characters';
import {useActiveBranch} from '@/data/active-branch';
import type {PtSlotSelection} from '@/data/pt-availability';

const today=()=>new Date().toLocaleDateString('sv-SE');
export default function BookingDialog({open,onOpenChange,forMember=false,onBooked}:{open:boolean;onOpenChange:(open:boolean)=>void;selection?:PtSlotSelection;onSelectionChange?:(selection:PtSlotSelection)=>void;forMember?:boolean;onBooked?:()=>void}){
 const active=useActiveMember(),activeBranch=useActiveBranch();
 const [branches,setBranches]=useState<{branch_id:number;name:string}[]>([]),[selectedBranch,setBranch]=useState(activeBranch),[date,setDate]=useState(today()),[slots,setSlots]=useState<Slot[]>([]);
 const branch=branches.find(b=>b.branch_id===selectedBranch)?.branch_id??branches[0]?.branch_id??0;
 const [members,setMembers]=useState<Member[]>([]),[member,setMember]=useState(0),[plans,setPlans]=useState<MemberPlan[]>([]),[plan,setPlan]=useState(0),[trainer,setTrainer]=useState(0),[time,setTime]=useState('');
 const [error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [slotKey,setSlotKey]=useState(''),[planKey,setPlanKey]=useState('');
 useEffect(()=>{if(!open||!member||!branch)return;let current=true;setSlotKey('');setSlots([]);setTrainer(0);setTime('');setError('');ptApi.availability(branch,date,member).then(rows=>{if(!current)return;setSlots(rows);setTrainer(rows[0]?.trainer_id??0);setTime(rows[0]?.start_time??'');setSlotKey(`${branch}/${date}/${member}`);}).catch(e=>{if(current)setError(e.message);});return()=>{current=false;};},[open,branch,date,member]);
 useEffect(()=>{if(!open)return;request<{branch_id:number;name:string}[]>('/pt/branches').then(setBranches).catch(e=>setError(e.message));if(forMember)memberApi.list().then(rows=>{setMembers(rows);setMember(rows[0]?.member_id??0);}).catch(e=>setError(e.message));else Promise.resolve().then(()=>setMember(active?Number(active.id.replace(/\D/g,'')):0));},[open,forMember,active]);
 useEffect(()=>{if(!open||!member)return;let current=true;memberApi.plans(member).then(rows=>{if(!current)return;const eligible=rows.filter(p=>p.plan_type==='Gói PT'&&p.start_date<=date&&(p.remaining_sessions??0)>(p.booked_sessions??0)&&(!p.end_date||p.end_date>=date));setPlans(eligible);setPlan(eligible[0]?.member_plan_id??0);setPlanKey(`${member}/${date}`);}).catch(e=>{if(current)setError(e.message);});return()=>{current=false;};},[open,member,date]);
 const trainers=[...new Map(slots.map(s=>[s.trainer_id,s.trainer_name])).entries()];
 const times=slots.filter(s=>s.trainer_id===trainer);
 const slotsLoaded=!!branch&&!!member&&slotKey===`${branch}/${date}/${member}`;
 const ready=slotsLoaded&&planKey===`${member}/${date}`;
 const book=async()=>{if(busy||!ready||!plan||!trainer||!time)return;setBusy(true);setError('');try{await ptApi.book({member_plan_id:plan,trainer_id:trainer,branch_id:branch,appt_date:date,start_time:time});onOpenChange(false);onBooked?.();window.dispatchEvent(new Event('fitlife:pt-changed'));}catch(e){setError(e instanceof Error?e.message:'Không đặt được lịch.');}finally{setBusy(false);}};
 return <FormDialog open={open} onOpenChange={value=>{if(!busy)onOpenChange(value);}} title={forMember?'Đặt lịch PT hộ hội viên':'Đặt lịch PT'} actionLabel="Xác nhận đặt lịch" onSubmit={event=>{event.preventDefault();void book();}} submitting={busy} submitDisabled={!ready||!plan||!trainer||!time}>
 {error&&<p role="alert" className="text-red-600">{error}</p>}
 {forMember&&<label>Hội viên<select className="block w-full rounded border p-2" value={member} onChange={e=>{setMember(Number(e.target.value));setPlan(0);setPlans([]);}}>{members.map(m=><option key={m.member_id} value={m.member_id}>{m.full_name}</option>)}</select></label>}
 <label>Chi nhánh<select className="block w-full rounded border p-2" value={branch} onChange={e=>setBranch(Number(e.target.value))}>{branches.map(b=><option key={b.branch_id} value={b.branch_id}>{b.name}</option>)}</select></label>
 <label>Ngày tập<input className="block w-full rounded border p-2" type="date" min={today()} value={date} onChange={e=>setDate(e.target.value)}/></label>
 <label>Huấn luyện viên<select className="block w-full rounded border p-2" value={trainer} onChange={e=>{const id=Number(e.target.value);setTrainer(id);setTime(slots.find(s=>s.trainer_id===id)?.start_time??'');}}>{trainers.map(([id,name])=><option key={id} value={id}>{name}</option>)}</select></label>
 <label>Giờ bắt đầu<select className="block w-full rounded border p-2" value={time} onChange={e=>setTime(e.target.value)}>{times.map(s=><option key={s.start_time}>{s.start_time}</option>)}</select></label>
 <label>Gói PT<select className="block w-full rounded border p-2" value={plan} onChange={e=>setPlan(Number(e.target.value))}>{plans.map(p=><option key={p.member_plan_id} value={p.member_plan_id}>{p.plan_name} – còn {p.remaining_sessions} buổi</option>)}</select></label>
 {planKey===`${member}/${date}`&&!plans.length&&<p>Hội viên chưa có gói PT còn hiệu lực.</p>}{!error&&!slotsLoaded&&<p role="status">Đang tải lịch HLV...</p>}{!error&&slotsLoaded&&!slots.length&&<p>Không có HLV trống ngày này.</p>}
 </FormDialog>;
}
