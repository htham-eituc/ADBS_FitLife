import {useResource} from '@/hooks/use-resource';
import {useActiveBranch,selectBranch} from '@/data/active-branch';
import type {Options,Service,Amenity} from '@/api/catalog';
import {BranchSelect,ResourceState} from '@/components/shared/CatalogForm';
import {SectionCard} from '@/components/shared/StaffPage';
export default function BranchOverview(){
 const branchId=useActiveBranch(),options=useResource<Options>('/catalog/options'),services=useResource<Service[]>('/services'),amenities=useResource<Amenity[]>('/amenities');
 const branch=options.data?.branches.find(b=>b.branch_id===branchId);
 return <div className="space-y-5"><BranchSelect branches={options.data?.branches??[]} value={branchId} onChange={selectBranch}/><ResourceState loading={options.loading} error={options.error||services.error||amenities.error} onRetry={()=>{options.reload();services.reload();amenities.reload();}}/>{branch&&<SectionCard title={branch.name}><dl className="grid gap-4 text-sm sm:grid-cols-2"><div><dt className="text-black/60">Địa chỉ</dt><dd>{[branch.street,branch.ward,branch.city].join(', ')}</dd></div><div><dt className="text-black/60">Sức chứa</dt><dd>{branch.capacity} người</dd></div><div><dt className="text-black/60">Trạng thái</dt><dd>{branch.status}</dd></div><div><dt className="text-black/60">Dịch vụ</dt><dd>{services.data?.filter(s=>s.branch_ids.includes(branchId)).map(s=>s.name).join(', ')||'—'}</dd></div><div><dt className="text-black/60">Tiện ích</dt><dd>{amenities.data?.flatMap(a=>a.branches.filter(b=>b.branch_id===branchId).map(b=>a.name+': '+b.quantity)).join(', ')||'—'}</dd></div></dl></SectionCard>}</div>;
}
