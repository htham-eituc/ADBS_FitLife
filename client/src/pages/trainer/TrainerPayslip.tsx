import {useEffect,useState} from 'react';
import {ptApi,type Commission} from '@/api/staff-pt';
import {useEmployeeAccounts} from '@/data/employee-accounts';
import {PageHeading,InfoTable,InfoCell} from '@/components/shared/MemberPage';
import {SectionCard,StatCard} from '@/components/shared/StaffPage';
import {TableRow} from '@/components/ui/table';
import {FlowbiteInput} from '@/components/shared/FlowbiteForm';
import {inputControlClass} from '@/components/ui/form-styles';
const now=new Date();
export default function TrainerPayslip(){
 const {active}=useEmployeeAccounts('trainer');
 const id=active?.staff_id??0;
 const [year,setYear]=useState(now.getFullYear()),[month,setMonth]=useState(now.getMonth()+1),[rows,setRows]=useState<Commission[]>([]),[error,setError]=useState('');
 useEffect(()=>{ptApi.commissions(year,month).then(setRows).catch(e=>setError(e.message));},[year,month]);
 const mine=rows.filter(r=>r.trainer_id===id),total=mine.reduce((n,r)=>n+(r.commission??0),0),sessions=mine.reduce((n,r)=>n+r.completed_sessions,0);
 return <div className="space-y-6"><PageHeading title="Hoa hồng PT" description="Số buổi hoàn thành và mức hoa hồng của kỳ."/>
 <div className="flex flex-wrap items-end gap-4"><p className="pb-3">HLV: <strong>{active?.full_name??'Chưa chọn nhân viên'}</strong></p><label className="flex flex-col gap-2 text-sm font-medium text-gray-900">Tháng<FlowbiteInput className={`${inputControlClass} w-24`} type="number" min="1" max="12" value={month} onChange={e=>setMonth(Number(e.target.value))}/></label><label className="flex flex-col gap-2 text-sm font-medium text-gray-900">Năm<FlowbiteInput className={`${inputControlClass} w-28`} type="number" min="1" value={year} onChange={e=>setYear(Number(e.target.value))}/></label></div>
 {error&&<p role="alert" className="text-red-600">{error}</p>}<div className="grid gap-4 sm:grid-cols-2"><StatCard label="Buổi hoàn thành" value={sessions}/><StatCard label="Hoa hồng dự tính" value={total.toLocaleString('vi-VN')+' ₫'}/></div>
 <SectionCard title="Theo chi nhánh"><InfoTable headers={['Chi nhánh','Số buổi','Mức mỗi buổi','Hoa hồng']}>{mine.map(r=><TableRow key={r.branch_id}><InfoCell>{r.branch_name}</InfoCell><InfoCell>{r.completed_sessions}</InfoCell><InfoCell>{r.rate?.toLocaleString('vi-VN')??'Chưa đặt mức'}</InfoCell><InfoCell>{r.commission?.toLocaleString('vi-VN')??'—'}</InfoCell></TableRow>)}</InfoTable></SectionCard></div>;
}
