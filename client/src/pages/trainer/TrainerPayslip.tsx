import {useEffect,useState} from 'react';
import {ptApi,staffApi,type Commission,type Staff} from '@/api/staff-pt';
import {useActiveBranch} from '@/data/active-branch';
import {PageHeading,InfoTable,InfoCell} from '@/components/shared/MemberPage';
import {SectionCard,StatCard} from '@/components/shared/StaffPage';
import {TableRow} from '@/components/ui/table';
const now=new Date();
export default function TrainerPayslip(){
 const branch=useActiveBranch(),[trainers,setTrainers]=useState<Staff[]>([]),[id,setId]=useState(0),[year,setYear]=useState(now.getFullYear()),[month,setMonth]=useState(now.getMonth()+1),[rows,setRows]=useState<Commission[]>([]),[error,setError]=useState('');
 useEffect(()=>{staffApi.list(branch).then(all=>{const t=all.filter(s=>s.position==='HLV');setTrainers(t);setId(t[0]?.staff_id??0);}).catch(e=>setError(e.message));},[branch]);
 useEffect(()=>{ptApi.commissions(year,month).then(setRows).catch(e=>setError(e.message));},[year,month]);
 const mine=rows.filter(r=>r.trainer_id===id),total=mine.reduce((n,r)=>n+(r.commission??0),0),sessions=mine.reduce((n,r)=>n+r.completed_sessions,0);
 return <div className="space-y-6"><PageHeading title="Hoa hồng PT" description="Số buổi hoàn thành và mức hoa hồng của kỳ."/>
 <div className="flex flex-wrap gap-3"><label>HLV<select className="ml-2 rounded border p-2" value={id} onChange={e=>setId(Number(e.target.value))}>{trainers.map(t=><option key={t.staff_id} value={t.staff_id}>{t.full_name}</option>)}</select></label><label>Tháng<input className="ml-2 w-20 rounded border p-2" type="number" min="1" max="12" value={month} onChange={e=>setMonth(Number(e.target.value))}/></label><label>Năm<input className="ml-2 w-24 rounded border p-2" type="number" min="1" value={year} onChange={e=>setYear(Number(e.target.value))}/></label></div>
 {error&&<p role="alert" className="text-red-600">{error}</p>}<div className="grid gap-4 sm:grid-cols-2"><StatCard label="Buổi hoàn thành" value={sessions}/><StatCard label="Hoa hồng dự tính" value={total.toLocaleString('vi-VN')+' ₫'}/></div>
 <SectionCard title="Theo chi nhánh"><InfoTable headers={['Chi nhánh','Số buổi','Mức mỗi buổi','Hoa hồng']}>{mine.map(r=><TableRow key={r.branch_id}><InfoCell>{r.branch_name}</InfoCell><InfoCell>{r.completed_sessions}</InfoCell><InfoCell>{r.rate?.toLocaleString('vi-VN')??'Chưa đặt mức'}</InfoCell><InfoCell>{r.commission?.toLocaleString('vi-VN')??'—'}</InfoCell></TableRow>)}</InfoTable></SectionCard></div>;
}
