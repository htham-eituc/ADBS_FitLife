import { useState } from 'react';
import { Toast } from '@base-ui/react/toast';
import { useActiveMember } from '@/data/member-characters';
import type { MemberPlan } from '@/api/members';
import { gateApi } from '@/api/gate';
import { useResource } from '@/hooks/use-resource';
import { PageHeading, InfoTable, InfoCell } from '@/components/shared/MemberPage';
import { ResourceState } from '@/components/shared/CatalogForm';
import { SectionCard, StatusBadge } from '@/components/shared/StaffPage';
import { Button } from '@/components/ui/button';
import { formatDate } from '@/data/member';
import { Link } from 'react-router';
export default function Plans({embedded=false}:{embedded?:boolean}){
 const member=useActiveMember()!;
 const id=Number(member.id.replace(/^HV/,''));
 const plans=useResource<MemberPlan[]>('/members/'+id+'/plans');
 const [busy,setBusy]=useState<number|null>(null);const [error,setError]=useState('');const toast=Toast.useToastManager();
 const consumeSpa=async(plan:MemberPlan)=>{
  if(busy!==null||!window.confirm('Xác nhận đã sử dụng vé Spa '+plan.plan_name+'? Vé sẽ bị trừ 1 lượt.'))return;
  setBusy(plan.member_plan_id);setError('');
  try{await gateApi.useSpa(id,plan.member_plan_id);plans.reload();toast.add({title:'Vé Spa',description:'Đã ghi nhận sử dụng vé và trừ đúng một lượt.'});}catch(cause){setError(cause instanceof Error?cause.message:'Không sử dụng được vé.');}finally{setBusy(null);}
 };
 return <div className="space-y-6">
  {embedded?<h2 className="text-2xl font-bold">Gói dịch vụ của bạn</h2>:<PageHeading title="Gói dịch vụ" description="Gói và vé đã mua, đọc trực tiếp từ DB."/>}
  <ResourceState loading={plans.loading} error={plans.error} onRetry={plans.reload}/>
  {error&&<p role="alert" className="text-sm text-red-600">{error}</p>}
  <SectionCard title="Gói đã mua" action={<Button variant="outline" size="sm" onClick={plans.reload}>Tải lại</Button>}>
   <InfoTable headers={['Gói / Mã sở hữu','Dịch vụ','Bắt đầu','Hết hạn','Buổi/lượt còn','Trạng thái','Thao tác']}>
    {(plans.data??[]).map(plan=><tr key={plan.member_plan_id}><InfoCell>{plan.plan_name}<p className="text-xs text-gray-500">MP{plan.member_plan_id} - {plan.plan_code}</p></InfoCell><InfoCell>{plan.service_name}</InfoCell><InfoCell>{formatDate(plan.start_date)}</InfoCell><InfoCell>{plan.end_date?formatDate(plan.end_date):'Không hết hạn'}</InfoCell><InfoCell>{plan.remaining_sessions??'Không giới hạn'}</InfoCell><InfoCell><StatusBadge status={plan.status}/></InfoCell><InfoCell>{plan.service_name==='Spa'&&<Button size="sm" variant="outline" disabled={busy!==null||plan.status!=='Còn hiệu lực'||plan.remaining_sessions!==1} onClick={()=>{void consumeSpa(plan);}}>{busy===plan.member_plan_id?'Đang lưu…':'Đã sử dụng'}</Button>}</InfoCell></tr>)}
   </InfoTable>
   {!plans.loading&&!plans.error&&!plans.data?.length&&<p className="py-4 text-sm text-gray-500">Bạn chưa có gói đã mua. Gói chỉ được cấp sau thanh toán.</p>}
  </SectionCard>
  <p className="text-sm text-gray-500">Quét qua cổng không trừ vé Spa hoặc buổi PT. Gói gia hạn cùng dịch vụ bắt đầu sau gói trước, không chồng lấn.</p>
  <Link className="inline-block rounded-lg border border-gray-300 px-4 py-3 text-sm" to="/member/orders?tab=plans">Mua gói tại cửa hàng</Link>
 </div>;
}
