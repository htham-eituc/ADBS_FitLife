import { useState } from 'react';
import { Link } from 'react-router';
import { getPagePath } from '@/layouts/routes';
import type { MemberBranchCatalog } from '@/api/catalog';
import { useResource } from '@/hooks/use-resource';
import { selectBranch } from '@/data/active-branch';
import { useActiveMember, type MemberCharacter } from '@/data/member-characters';
import type { Invoice } from '@/api/invoices';
import { getFacilitiesDefaultBranch } from './facilities-branch';
import { PageHeading } from '@/components/shared/MemberPage';
import { BranchSelect, ResourceState } from '@/components/shared/CatalogForm';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { BuildingIcon } from '@/icons/building';
import { AmenityIcon } from '@/icons/amenity';
import { ClockIcon } from '@/icons/clock';
import { PhoneIcon } from '@/icons/phone';

function ServicePhoto({src,name,branchName}:{src:string|null;name:string;branchName:string}) {
  const [failed,setFailed]=useState(false);
  return <div className="relative flex aspect-[1.55] items-center justify-center overflow-hidden rounded-xl bg-[#F2F0F1]">
    {src&&!failed?<img src={src} alt={'Dịch vụ '+name} loading="lazy" className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03] motion-reduce:transform-none" onError={()=>setFailed(true)}/>:<div className="flex flex-col items-center gap-2 text-black/40"><BuildingIcon className="size-12"/><span className="text-sm">{name}</span></div>}
    <span className="absolute bottom-3 left-3 inline-flex max-w-[calc(100%-1.5rem)] items-center gap-1.5 rounded-full bg-white/90 px-2.5 py-1 text-xs text-black"><BuildingIcon aria-hidden="true" className="size-3.5 shrink-0"/><span className="truncate">{branchName}</span></span>
  </div>;
}
export default function Facilities() {
  const member = useActiveMember();
  return member ? <MemberFacilities key={member.id} member={member}/> : null;
}
function MemberFacilities({member}:{member:MemberCharacter}) {
  const resource=useResource<MemberBranchCatalog>('/branch-catalog');
  const invoices=useResource<Invoice[]>('/invoices?member_phone='+encodeURIComponent(member.phone.replace(/[\s.-]/g,'')));
  const [chosenBranch,setChosenBranch]=useState<number|null>(null);
  const [query,setQuery]=useState('');
  const [category,setCategory]=useState<'all'|'group'|'private'>('all');
  const [showFilters,setShowFilters]=useState(false);
  const branches=resource.data?.branches??[];
  const defaultBranch=getFacilitiesDefaultBranch(invoices.data??[],branches);
  const branch=branches.find(item=>item.branch_id===(chosenBranch??defaultBranch));
  const chooseBranch=(id:number)=>{setChosenBranch(id);if(id>0)selectBranch(id);};
  const reload=()=>{resource.reload();invoices.reload();};
  const serviceList=(resource.data?.services??[]).filter(item=>item.branch_ids.includes(branch?.branch_id??0));
  const amenityList=(resource.data?.amenities??[]).filter(item=>item.branches.some(entry=>entry.branch_id===branch?.branch_id));
  const search=query.trim().toLocaleLowerCase('vi');
  const matches=(item:{name:string;description:string|null})=>[item.name,item.description??''].some(value=>value.toLocaleLowerCase('vi').includes(search));
  const services=serviceList.filter(matches).filter(service=>category==='all'||(category==='group'?['Yoga','GroupX'].includes(service.name):service.name==='PT'));
  const amenities=amenityList.filter(matches);
  return <div className="space-y-8">
    <PageHeading title="Dịch vụ & tiện ích" description="Khám phá dịch vụ tập luyện và tiện ích tại chi nhánh bạn chọn." action={<Button variant="outline" onClick={reload}>Tải lại</Button>}/>
    <ResourceState loading={resource.loading} error={resource.error} onRetry={resource.reload}/>
    {!resource.loading&&branches.length>0&&<div className="space-y-2 sm:max-w-lg">
      <BranchSelect branches={branches} value={branch?.branch_id??0} onChange={chooseBranch} id="facilities-branch"/>
      <p role="status" className="text-sm text-gray-500">
        {chosenBranch!==null ? 'Bạn có thể đổi chi nhánh để xem dịch vụ và tiện ích tại nơi khác.'
          : invoices.loading ? 'Đang tìm chi nhánh mua gói gần nhất…'
          : invoices.error ? 'Chưa tải được lịch sử mua gói. Bạn vẫn có thể tự chọn chi nhánh.'
          : defaultBranch ? 'Đang hiển thị chi nhánh của lần mua gói đã thanh toán gần nhất. Bạn có thể chọn chi nhánh khác.'
          : 'Chưa có thông tin chi nhánh mua gói. Chọn chi nhánh để xem dịch vụ và tiện ích.'}
      </p>
      {invoices.error&&<Button variant="outline" size="sm" onClick={invoices.reload}>Tải lại lịch sử mua gói</Button>}
    </div>}
    {!resource.loading&&!resource.error&&branches.length>0&&!branch&&<p className="rounded-lg border border-gray-200 p-5 text-sm text-gray-500">Vui lòng chọn chi nhánh ở trên để xem dịch vụ và tiện ích.</p>}
    {branch&&<div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/10 pb-5">
      <div className="space-y-1"><div className="flex flex-wrap items-center gap-3"><h2 className="text-lg font-semibold">{branch.name}</h2><Badge color={branch.status==='Mở cửa'?'success':'gray'}>{branch.status}</Badge></div><p className="text-sm text-black/60">{[branch.street,branch.ward,branch.city].join(', ')}</p></div>
      <div className="flex flex-wrap gap-x-8 gap-y-3 text-sm">
        <div className="flex items-start gap-2.5"><ClockIcon className="mt-0.5 size-4 text-black/50"/><div><p className="text-xs text-black/50">Giờ hoạt động</p><p className="mt-1 font-medium"><time dateTime={branch.open_time}>{branch.open_time.slice(0,5)}</time> – <time dateTime={branch.close_time}>{branch.close_time.slice(0,5)}</time></p></div></div>
        {branch.phones.length>0&&<div className="flex items-start gap-2.5"><PhoneIcon className="mt-0.5 size-4 text-black/50"/><div><p className="text-xs text-black/50">Điện thoại</p><div className="mt-1 flex flex-col gap-1">{branch.phones.map(phone=><a key={phone} href={'tel:'+phone} className="font-medium underline-offset-4 hover:underline">{phone.replace(/^(\d{3})(\d{3,4})(\d{4})$/,'$1 $2 $3')}</a>)}</div></div></div>}
      </div>
      {branch.status!=='Mở cửa'&&<p role="status" className="w-full text-sm text-amber-700">Chi nhánh đang tạm đóng. Bạn có thể chọn chi nhánh khác ở ô Chi nhánh phía trên.</p>}
    </div>}
    {!resource.loading&&!resource.error&&!branches.length&&<p role="status" className="rounded-[24px] border border-black/10 p-6 text-sm text-black/60">Chưa có chi nhánh để hiển thị dịch vụ và tiện ích.</p>}
    {branch&&<>
      <section aria-labelledby="facilities-services" className="space-y-5">
        <h2 id="facilities-services" className="text-2xl font-bold">Dịch vụ</h2>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div role="group" aria-label="Loại dịch vụ" className="flex flex-wrap gap-2">
            {([{value:'all',label:'Tất cả dịch vụ'},{value:'group',label:'Lớp nhóm'},{value:'private',label:'PT 1-1'}] as const).map(item=><button key={item.value} type="button" aria-pressed={category===item.value} onClick={()=>setCategory(item.value)} className={'rounded-full px-4 py-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black '+(category===item.value?'bg-black text-white':'text-black/70 hover:bg-[#F2F0F1]')}>{item.label}</button>)}
          </div>
          <Button type="button" variant="outline" size="sm" aria-expanded={showFilters} aria-controls="facilities-filters" onClick={()=>setShowFilters(value=>!value)}>
            Bộ lọc{search?' · 1':''}<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-4"><path d="M4 7h6m4 0h6M4 17h10m4 0h2"/><circle cx="12" cy="7" r="2"/><circle cx="16" cy="17" r="2"/></svg>
          </Button>
        </div>
        {showFilters&&<div id="facilities-filters" className="rounded-2xl bg-[#F7F7F7] p-4">
          <div className="flex flex-col gap-2"><label htmlFor="facilities-search" className="text-sm font-medium">Tìm kiếm</label><Input id="facilities-search" placeholder="Tên dịch vụ hoặc tiện ích…" value={query} onChange={event=>setQuery(event.target.value)}/></div>
        </div>}
        <div className="grid gap-x-8 gap-y-10 sm:grid-cols-2 xl:grid-cols-3">
          {services.map(service=><article key={service.service_id} data-service-id={service.service_id} className="group flex min-w-0 flex-col gap-3">
            <ServicePhoto key={service.image_url??'none'} src={service.image_url} name={service.name} branchName={branch.name}/>
            <div className="space-y-1.5"><h3 className="text-lg font-semibold">{service.name}</h3><p className="line-clamp-2 break-words text-sm leading-6 text-black/60">{service.description||'Chưa có mô tả cho dịch vụ này.'}</p></div>
            <Link to={getPagePath('member','orders')} onClick={()=>selectBranch(branch.branch_id)} aria-label={'Đi tới cửa hàng từ dịch vụ '+service.name} className="inline-flex h-10 items-center justify-center gap-4 self-start rounded-full border border-black/60 px-4 text-sm font-medium transition-colors hover:bg-black hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black">
              Đi tới cửa hàng<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-4"><path d="M4 12h15m-6-6 6 6-6 6"/></svg>
            </Link>
          </article>)}
        </div>
        {!services.length&&<p className="rounded-2xl bg-[#F7F7F7] p-5 text-sm text-black/60">{search?'Không tìm thấy dịch vụ phù hợp.':category!=='all'?'Không có dịch vụ thuộc nhóm này tại chi nhánh.':'Chi nhánh chưa có dịch vụ trong danh mục.'}</p>}
      </section>
      <section aria-labelledby="facilities-amenities" className="space-y-5">
        <h2 id="facilities-amenities" className="text-2xl font-bold">Tiện ích</h2>
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {amenities.map(amenity=><article key={amenity.amenity_id} data-amenity-id={amenity.amenity_id} className="flex items-start gap-4 rounded-[24px] border border-black/10 bg-white p-5">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-[#F0F0F0]"><AmenityIcon name={amenity.name} className="size-6"/></span>
            <div className="min-w-0 space-y-2"><h3 className="break-words text-lg font-semibold">{amenity.name}</h3><p className="line-clamp-2 break-words text-sm leading-6 text-black/60">{amenity.description||'Tiện ích phục vụ hội viên tại chi nhánh.'}</p></div>
          </article>)}
        </div>
        {!amenities.length&&<p className="rounded-2xl bg-[#F7F7F7] p-5 text-sm text-black/60">{search?'Không tìm thấy tiện ích phù hợp.':'Chi nhánh chưa có tiện ích trong danh mục.'}</p>}
      </section>
    </>}
  </div>;
}
