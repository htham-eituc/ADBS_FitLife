import { Link } from 'react-router';
import { useResource } from '@/hooks/use-resource';
import { useActiveBranch, selectBranch } from '@/data/active-branch';
import type { Options } from '@/api/catalog';
import type { GateContext, Visit } from '@/api/gate';
import { PageHeading } from '@/components/shared/MemberPage';
import { BranchSelect, ResourceState } from '@/components/shared/CatalogForm';
import { SectionCard, StatCard } from '@/components/shared/StaffPage';
import { Button } from '@/components/ui/button';
import VisitTable from '@/components/shared/VisitTable';
export default function CheckIns(){
 const branch=useActiveBranch();
 const options=useResource<Options>('/catalog/options');
 const context=useResource<GateContext>('/gate-context?branch_id='+branch);
 const visits=useResource<Visit[]>('/check-ins?branch_id='+branch);
 const reload=()=>{context.reload();visits.reload();options.reload();};
 return <div className="space-y-6">
  <PageHeading title="Ra vào" description="Lượt quét được ghi nhận từ cửa kiểm soát, đọc trực tiếp từ DB." action={<Button variant="outline" onClick={reload}>Tải lại</Button>}/>
  <BranchSelect branches={options.data?.branches??[]} value={branch} onChange={selectBranch}/>
  <ResourceState loading={options.loading||context.loading||visits.loading} error={options.error||context.error||visits.error} onRetry={reload}/>
  <div className="grid gap-4 sm:grid-cols-3"><StatCard label="Đang trong chi nhánh" value={context.data?.present_count??0}/><StatCard label="Sức chứa" value={context.data?.capacity??0}/><StatCard label="Lượt vào hôm nay" value={context.data?.today_count??0}/></div>
  <Link className="inline-block rounded-lg border border-gray-300 px-4 py-3 text-sm" to="/gate">Mở cửa kiểm soát để quét thẻ</Link>
  <SectionCard title="Lượt ra vào gần đây" description="Tối đa 200 lượt gần nhất. Thiết bị lỗi cần khôi phục rồi quét lại, không ghi lượt thủ công."><VisitTable visits={visits.data??[]}/></SectionCard>
 </div>;
}
