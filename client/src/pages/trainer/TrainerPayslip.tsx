import {useEffect,useState} from 'react';
import {ptApi,type Commission} from '@/api/staff-pt';
import {useEmployeeAccounts,selectEmployee} from '@/data/employee-accounts';
import {PageHeading} from '@/components/shared/MemberPage';
import PtCommissionBreakdown from '@/components/shared/PtCommissionBreakdown';
import {FlowbiteField,FlowbiteInput} from '@/components/shared/FlowbiteForm';
import {inputControlClass} from '@/components/ui/form-styles';
const now=new Date();
export default function TrainerPayslip(){
 const {active,candidates,error:accountError}=useEmployeeAccounts('trainer');
 const id=active?.staff_id??0;
 const [year,setYear]=useState(now.getFullYear()),[month,setMonth]=useState(now.getMonth()+1);
 const [rows,setRows]=useState<Commission[]>([]),[error,setError]=useState(''),[loading,setLoading]=useState(true);
 useEffect(()=>{
  let current=true;setRows([]);setError('');setLoading(true);
  if(!Number.isInteger(year)||year<1||year>9999||!Number.isInteger(month)||month<1||month>12){
   setError('Chọn tháng từ 1 đến 12 và năm từ 1 đến 9999.');setLoading(false);return;
  }
  ptApi.commissions(year,month).then(data=>{if(current)setRows(data);}).catch(e=>{if(current)setError(e.message);}).finally(()=>{if(current)setLoading(false);});
  return()=>{current=false;};
 },[year,month]);
 return <div className="space-y-6">
  <PageHeading title="Hoa hồng PT" description="Chọn HLV và tháng/năm để xem tất cả chi nhánh phải trả hoa hồng, theo phân công có hiệu lực vào ngày buổi tập."/>
  <div className="flex flex-wrap items-end gap-4">
   <FlowbiteField label="HLV" id="payslip-trainer"><select id="payslip-trainer" className={inputControlClass} value={id} onChange={e=>selectEmployee('trainer',Number(e.target.value))}>
    {!id&&<option value={0}>Chưa chọn HLV</option>}
    {candidates.map(s=><option key={s.staff_id} value={s.staff_id}>{s.full_name} (#{s.staff_id})</option>)}
   </select></FlowbiteField>
   <FlowbiteField label="Tháng" id="payslip-month"><FlowbiteInput id="payslip-month" className={`${inputControlClass} w-24`} type="number" min="1" max="12" value={month} onChange={e=>setMonth(Number(e.target.value))}/></FlowbiteField>
   <FlowbiteField label="Năm" id="payslip-year"><FlowbiteInput id="payslip-year" className={`${inputControlClass} w-28`} type="number" min="1" max="9999" value={year} onChange={e=>setYear(Number(e.target.value))}/></FlowbiteField>
  </div>
  <PtCommissionBreakdown rows={rows} trainerId={id} loading={loading} error={error||accountError}/>
 </div>;
}
