import {useEffect,useState} from 'react';
import {ptApi,staffApi,type Commission,type Staff} from '@/api/staff-pt';
import {Button} from '@/components/ui/button';
import {PageHeading} from '@/components/shared/MemberPage';
import {FlowbiteField,FlowbiteInput} from '@/components/shared/FlowbiteForm';
import PtCommissionBreakdown from '@/components/shared/PtCommissionBreakdown';
import {inputControlClass} from '@/components/ui/form-styles';
const now=new Date();
export default function Payroll(){
 const [year,setYear]=useState(now.getFullYear()),[month,setMonth]=useState(now.getMonth()+1);
 const [trainerId,setTrainerId]=useState(0),[staff,setStaff]=useState<Staff[]>([]);
 const [rate,setRate]=useState(''),[rows,setRows]=useState<Commission[]>([]);
 const [error,setError]=useState(''),[staffError,setStaffError]=useState('');
 const [loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[refresh,setRefresh]=useState(0);
 useEffect(()=>{let active=true;staffApi.list().then(data=>{if(active)setStaff(data);}).catch(e=>{if(active)setStaffError(e.message);});return()=>{active=false;};},[]);
 useEffect(()=>{
  let active=true;setRows([]);setRate('');setError('');setLoading(true);
  if(!Number.isInteger(year)||year<1||year>9999||!Number.isInteger(month)||month<1||month>12){
   setError('Chọn tháng từ 1 đến 12 và năm từ 1 đến 9999.');setLoading(false);return;
  }
  Promise.all([ptApi.commissions(year,month),ptApi.rates()]).then(([data,rates])=>{
   if(active){setRows(data);setRate(String(rates.find(r=>r.year===year&&r.month===month)?.rate??''));}
  }).catch(e=>{if(active)setError(e.message);}).finally(()=>{if(active)setLoading(false);});
  return()=>{active=false;};
 },[year,month,refresh]);
 const options=new Map<number,string>();
 staff.filter(s=>s.position==='HLV').forEach(s=>options.set(s.staff_id,s.full_name));
 // Include historical trainers returned by payroll even if no longer an active HLV.
 rows.forEach(r=>options.set(r.trainer_id,r.trainer_name));
 const trainers=[...options].sort((a,b)=>a[1].localeCompare(b[1],'vi'));
 const selected=trainerId||trainers[0]?.[0]||0;
 const save=async()=>{setBusy(true);setError('');try{await ptApi.setRate(year,month,Number(rate));setRefresh(n=>n+1);}catch(e){setError(e instanceof Error?e.message:'Không lưu được mức hoa hồng.');}finally{setBusy(false);}};
 return <div className="space-y-6">
  <PageHeading title="Hoa hồng PT" description="Chọn HLV và tháng/năm để xem tất cả chi nhánh phải trả hoa hồng. Chi nhánh tính theo phân công có hiệu lực vào ngày buổi tập, kể cả khi buổi tập tổ chức ở nơi khác."/>
  <div className="flex flex-wrap items-end gap-4">
   <FlowbiteField label="HLV" id="commission-trainer"><select id="commission-trainer" className={inputControlClass} value={selected} onChange={e=>setTrainerId(Number(e.target.value))}>
    {!selected&&<option value={0}>Chưa có HLV</option>}
    {selected&&!options.has(selected)&&<option value={selected}>HLV #{selected}</option>}
    {trainers.map(([id,name])=><option key={id} value={id}>{name} (#{id})</option>)}
   </select></FlowbiteField>
   <FlowbiteField label="Tháng" id="commission-month"><FlowbiteInput id="commission-month" className={`${inputControlClass} w-24`} type="number" min="1" max="12" value={month} onChange={e=>setMonth(Number(e.target.value))}/></FlowbiteField>
   <FlowbiteField label="Năm" id="commission-year"><FlowbiteInput id="commission-year" className={`${inputControlClass} w-28`} type="number" min="1" max="9999" value={year} onChange={e=>setYear(Number(e.target.value))}/></FlowbiteField>
  </div>
  {staffError&&<p role="alert" className="text-red-600">Không tải được danh sách nhân viên: {staffError}</p>}
  <PtCommissionBreakdown rows={rows} trainerId={selected} loading={loading} error={error}/>
  <div className="flex flex-wrap items-end gap-4">
   <FlowbiteField label="Mức mỗi buổi của tháng (áp dụng toàn hệ thống)" id="commission-rate"><FlowbiteInput id="commission-rate" className={`${inputControlClass} w-44`} type="number" min="0" step="0.01" value={rate} onChange={e=>setRate(e.target.value)}/></FlowbiteField>
   <Button onClick={save} disabled={busy||loading||rate===''||!Number.isFinite(Number(rate))||Number(rate)<0||year<1||year>9999||month<1||month>12}>Lưu mức</Button>
  </div>
 </div>;
}
