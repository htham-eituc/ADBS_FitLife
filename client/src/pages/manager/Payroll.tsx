import {useEffect,useState} from 'react';
import {ptApi,type Commission} from '@/api/staff-pt';
import {useActiveBranch} from '@/data/active-branch';
import {Button} from '@/components/ui/button';
import {PageHeading,InfoTable,InfoCell} from '@/components/shared/MemberPage';
import {SectionCard,StatCard} from '@/components/shared/StaffPage';
import {TableRow} from '@/components/ui/table';
const now=new Date();
export default function Payroll(){
 const branch=useActiveBranch(),[year,setYear]=useState(now.getFullYear()),[month,setMonth]=useState(now.getMonth()+1),[rate,setRate]=useState(''),[rows,setRows]=useState<Commission[]>([]),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const load=()=>ptApi.commissions(year,month).then(setRows).catch(e=>setError(e.message));
 useEffect(()=>{load();ptApi.rates().then(all=>setRate(String(all.find(r=>r.year===year&&r.month===month)?.rate??''))).catch(e=>setError(e.message));},[year,month]);
 const save=async()=>{setBusy(true);setError('');try{await ptApi.setRate(year,month,Number(rate));await load();}catch(e){setError(e instanceof Error?e.message:'Không lưu được mức hoa hồng.');}finally{setBusy(false);}};
 const filtered=rows.filter(r=>r.branch_id===branch),total=filtered.reduce((n,r)=>n+(r.commission??0),0);
 return <div className="space-y-6"><PageHeading title="Hoa hồng PT" description="Dữ liệu đầu vào để tính hoa hồng theo buổi PT hoàn thành."/>
 <div className="flex flex-wrap items-end gap-3"><label>Tháng<input className="block w-20 rounded border p-2" type="number" min="1" max="12" value={month} onChange={e=>setMonth(Number(e.target.value))}/></label><label>Năm<input className="block w-24 rounded border p-2" type="number" min="1" value={year} onChange={e=>setYear(Number(e.target.value))}/></label><label>Mức mỗi buổi (₫)<input className="block w-40 rounded border p-2" type="number" min="0" value={rate} onChange={e=>setRate(e.target.value)}/></label><Button onClick={save} disabled={busy||!rate}>Lưu mức</Button></div>
 {error&&<p role="alert" className="text-red-600">{error}</p>}<StatCard label="Hoa hồng dự tính tại chi nhánh" value={total.toLocaleString('vi-VN')+' ₫'}/>
 <SectionCard title="Buổi hoàn thành theo HLV"><InfoTable headers={['HLV','Chi nhánh','Số buổi','Mức mỗi buổi','Hoa hồng']}>{filtered.map(r=><TableRow key={r.trainer_id+'-'+r.branch_id}><InfoCell>{r.trainer_name}</InfoCell><InfoCell>{r.branch_name}</InfoCell><InfoCell>{r.completed_sessions}</InfoCell><InfoCell>{r.rate?.toLocaleString('vi-VN')??'Chưa đặt mức'}</InfoCell><InfoCell>{r.commission?.toLocaleString('vi-VN')??'—'}</InfoCell></TableRow>)}</InfoTable></SectionCard></div>;
}
