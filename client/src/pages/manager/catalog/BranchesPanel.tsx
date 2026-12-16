import GateManagement from '@/components/shared/GateManagement';
import { Toast } from "@base-ui/react/toast";
import { selectControlClass as selectClass } from '@/components/ui/form-styles';
import { useState } from 'react';
import { branchApi, type BranchDetail, type BranchInput } from '@/api/branches';
import type { Service, Amenity } from '@/api/catalog';
import { useResource } from '@/hooks/use-resource';
import { CatalogForm, CatalogField, ResourceState, AssignmentList } from '@/components/shared/CatalogForm';
import { SectionCard } from '@/components/shared/StaffPage';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';

function Editor({ item, services, amenities, onClose, onSaved }: {
  item: BranchDetail | null; services: Service[]; amenities: Amenity[];
  onClose: () => void; onSaved: (message: string) => void;
}) {
  const [draft,setDraft] = useState<BranchInput>(item ? {
    name:item.name,street:item.street,ward:item.ward,city:item.city,
    open_time:item.open_time,close_time:item.close_time,capacity:item.capacity,status:item.status,
    phones:item.phones,service_ids:item.service_ids,
    amenities:item.amenities.map(({amenity_id,quantity})=>({amenity_id,quantity})),
  } : {name:'',street:'',ward:'',city:'',open_time:'06:00',close_time:'22:00',capacity:100,status:'Tạm đóng',phones:[],service_ids:[],amenities:[]});
  const [phones,setPhones]=useState(item?.phones.join(', ')??'');
  const removed=services.filter(service=>item?.service_ids.includes(service.service_id)&&!draft.service_ids.includes(service.service_id));
  const warnings=removed.filter(service=>service.active_member_count>0);
  const setText=(key:'name'|'street'|'ward'|'city')=>(event:React.ChangeEvent<HTMLInputElement>)=>setDraft({...draft,[key]:event.target.value});
  return <CatalogForm title={item?'Chỉnh sửa chi nhánh':'Thêm chi nhánh'}
    description={item?'Cập nhật thông tin và danh mục chi nhánh.':'Chọn dịch vụ, tiện ích và trạng thái. Hệ thống sẽ tạo quản lý và nhân viên bán hàng mới cho chi nhánh.'}
    onClose={onClose} onSave={async()=>{
      const saved=await branchApi.save(item?.branch_id??null,{...draft,phones:phones.split(/[,;\n]+/).map(value=>value.trim()).filter(Boolean)});
      onSaved('Đã lưu chi nhánh '+saved.name+(item?'.':'. Đã tạo quản lý '+saved.manager_names+', nhân viên bán hàng và tồn kho.'));onClose();
    }}>
    {item&&<GateManagement branchId={item.branch_id}/>}
    {item&&<p className="text-sm text-gray-600">Quản lý hiện tại: {item.manager_names||'Chưa có quản lý'}</p>}
    <CatalogField label="Tên chi nhánh" id="branch-name"><Input id="branch-name" required maxLength={150} value={draft.name} onChange={setText('name')}/></CatalogField>
    <CatalogField label="Đường / số nhà" id="branch-street"><Input id="branch-street" required maxLength={200} value={draft.street} onChange={setText('street')}/></CatalogField>
    <div className="grid gap-4 sm:grid-cols-2">
      <CatalogField label="Phường / xã" id="branch-ward"><Input id="branch-ward" required maxLength={100} value={draft.ward} onChange={setText('ward')}/></CatalogField>
      <CatalogField label="Tỉnh / thành phố" id="branch-city"><Input id="branch-city" required maxLength={100} value={draft.city} onChange={setText('city')}/></CatalogField>
      <CatalogField label="Giờ mở cửa" id="branch-open"><Input id="branch-open" type="time" step={1} required value={draft.open_time} onChange={e=>setDraft({...draft,open_time:e.target.value})}/></CatalogField>
      <CatalogField label="Giờ đóng cửa" id="branch-close"><Input id="branch-close" type="time" step={1} required value={draft.close_time} onChange={e=>setDraft({...draft,close_time:e.target.value})}/></CatalogField>
      <CatalogField label="Sức chứa" id="branch-capacity"><Input id="branch-capacity" type="number" min={1} max={2147483647} step={1} required value={draft.capacity} onChange={e=>setDraft({...draft,capacity:Number(e.target.value)})}/></CatalogField>
      <CatalogField label="Trạng thái" id="branch-status">
        <select id="branch-status" className={selectClass} value={draft.status} onChange={e=>setDraft({...draft,status:e.target.value as BranchInput['status']})}><option>Tạm đóng</option><option>Mở cửa</option></select>
      </CatalogField>
    </div>
    <CatalogField label="Điện thoại (ngăn cách bằng dấu phẩy)" id="branch-phones"><Input id="branch-phones" value={phones} onChange={e=>setPhones(e.target.value)} placeholder="02812345678, 0901234567"/></CatalogField>
    <AssignmentList title="Dịch vụ cung cấp" items={services.map(service=>({id:service.service_id,name:service.name}))}
      value={draft.service_ids.map(id=>({id,quantity:1}))}
      onChange={entries=>setDraft({...draft,confirm_service_removal:false,service_ids:entries.map(entry=>entry.id)})}
      emptyMessage="Chưa có dịch vụ. Thêm tại tab Dịch vụ."/>
    {warnings.length>0&&<div className="space-y-2 rounded-xl border border-amber-300 p-3 text-sm">
      <p role="status">Đang gỡ {warnings.map(service=>service.name+' ('+service.active_member_count+' hội viên có gói còn hiệu lực)').join(', ')}. Gói của hội viên vẫn được giữ khi gỡ dịch vụ khỏi chi nhánh.</p>
      <label className="flex items-start gap-2"><input type="checkbox" required checked={!!draft.confirm_service_removal} onChange={e=>setDraft({...draft,confirm_service_removal:e.target.checked})}/>Tôi đã đọc cảnh báo và xác nhận gỡ dịch vụ.</label>
    </div>}
    <AssignmentList title="Tiện ích và số lượng" quantities items={amenities.map(amenity=>({id:amenity.amenity_id,name:amenity.name}))}
      value={draft.amenities.map(entry=>({id:entry.amenity_id,quantity:entry.quantity}))}
      onChange={entries=>setDraft({...draft,amenities:entries.map(entry=>({amenity_id:entry.id,quantity:entry.quantity}))})}
      emptyMessage="Chưa có tiện ích. Thêm tại tab Tiện ích."/>
  </CatalogForm>;
}
export default function BranchesPanel() {
  const resource=useResource<BranchDetail[]>('/branches'),services=useResource<Service[]>('/services'),amenities=useResource<Amenity[]>('/amenities');
  const [query,setQuery]=useState(''),[status,setStatus]=useState('');
  const toast = Toast.useToastManager();
  const notify = (description: string) => { toast.add({ title: "Thành công", description }); };
  const [editor,setEditor]=useState<{item:BranchDetail|null}|null>(null),[removing,setRemoving]=useState<BranchDetail|null>(null);
  const reload=()=>{resource.reload();services.reload();amenities.reload();};
  const ready=!!services.data&&!!amenities.data;
  const search=query.trim().toLocaleLowerCase('vi');
  const rows=(resource.data??[]).filter(row=>(!status||row.status===status)&&[row.name,String(row.branch_id),row.street,row.city].some(text=>text.toLocaleLowerCase('vi').includes(search)));
  return <><SectionCard title="Chi nhánh" description="Quản lý thông tin, giờ hoạt động, trạng thái, dịch vụ và tiện ích."
    action={<div className="flex gap-2"><Button size="sm" variant="outline" onClick={reload}>Tải lại</Button><Button size="sm" disabled={!ready} onClick={()=>setEditor({item:null})}>Thêm chi nhánh</Button></div>}>
    <ResourceState loading={resource.loading||services.loading||amenities.loading} error={resource.error||services.error||amenities.error} onRetry={reload}/>
    <div className="mb-4 flex flex-wrap gap-3"><Input aria-label="Tìm chi nhánh" className="sm:max-w-sm" placeholder="Tìm tên, mã hoặc địa chỉ…" value={query} onChange={e=>setQuery(e.target.value)}/><select aria-label="Lọc trạng thái chi nhánh" className={selectClass+' sm:max-w-48'} value={status} onChange={e=>setStatus(e.target.value)}><option value="">Tất cả trạng thái</option><option>Mở cửa</option><option>Tạm đóng</option></select></div>
    <div className="hidden lg:block">
      <table className="w-full table-fixed text-left text-sm">
        <colgroup><col className="w-[36%]"/><col className="w-[19%]"/><col className="w-[17%]"/><col className="w-[28%]"/></colgroup>
        <thead className="bg-[#F0F0F0]"><tr>{['Chi nhánh','Giờ mở cửa','Trạng thái','Thao tác'].map(label=><th key={label} className="px-4 py-4 font-semibold">{label}</th>)}</tr></thead>
        <tbody className="divide-y divide-black/5">{rows.map(row=><tr key={row.branch_id}>
          <td className="px-4 py-4"><p className="break-words font-medium">{row.name}</p><p className="mt-1 text-xs text-black/50">CN{row.branch_id}</p><p className="mt-1 break-words text-xs text-gray-500">Quản lý: {row.manager_names||'Chưa có'}</p></td>
          <td className="px-4 py-4 tabular-nums">{row.open_time.slice(0,5)} – {row.close_time.slice(0,5)}</td>
          <td className="px-4 py-4"><Badge color={row.status==='Mở cửa'?'success':'gray'}>{row.status}</Badge></td>
          <td className="px-4 py-4"><div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" disabled={!ready} onClick={()=>setEditor({item:row})}>Chi tiết / Sửa</Button>
            <Button size="sm" variant="destructive" disabled={row.status==='Mở cửa'} onClick={()=>setRemoving(row)}>Xóa</Button>
          </div></td>
        </tr>)}</tbody>
      </table>
    </div>
    <div className="space-y-3 lg:hidden">{rows.map(row=><article key={row.branch_id} className="space-y-4 rounded-2xl border border-black/10 p-4">
      <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="break-words font-medium">{row.name}</p><p className="mt-1 text-xs text-black/50">CN{row.branch_id}</p><p className="mt-1 break-words text-xs text-gray-500">Quản lý: {row.manager_names||'Chưa có'}</p></div><Badge color={row.status==='Mở cửa'?'success':'gray'}>{row.status}</Badge></div>
      <p className="text-sm text-black/60">Giờ mở cửa: <span className="tabular-nums">{row.open_time.slice(0,5)} – {row.close_time.slice(0,5)}</span></p>
      <div className="flex flex-wrap gap-2"><Button size="sm" variant="outline" disabled={!ready} onClick={()=>setEditor({item:row})}>Chi tiết / Sửa</Button><Button size="sm" variant="destructive" disabled={row.status==='Mở cửa'} onClick={()=>setRemoving(row)}>Xóa</Button></div>
    </article>)}</div>
    {!resource.loading&&!resource.error&&!rows.length&&<p className="py-4 text-sm text-black/60">Không có chi nhánh phù hợp.</p>}
  </SectionCard>
  {editor&&ready&&<Editor item={editor.item} services={services.data!} amenities={amenities.data!} onClose={()=>setEditor(null)} onSaved={notify}/>}
  {removing&&<CatalogForm title="Xóa chi nhánh?" actionLabel="Xác nhận xóa" onClose={()=>setRemoving(null)} onSave={async()=>{await branchApi.remove(removing.branch_id);notify('Đã xóa chi nhánh '+removing.name);setRemoving(null);}}><p className="text-sm">Chỉ xóa {removing.name} nếu chưa có lịch sử nghiệp vụ, phân công nhân sự, cửa kiểm soát hoặc hàng tồn. Chi nhánh đã hoạt động cần giữ lịch sử và dùng Tạm đóng.</p></CatalogForm>}
  </>;
}
