import { Toast } from "@base-ui/react/toast";
import { useState } from 'react';
import { catalogApi, type Amenity, type AmenityInput, type Options } from '@/api/catalog';
import { useResource } from '@/hooks/use-resource';
import { BranchAssignments, CatalogForm, CatalogField, ResourceState } from '@/components/shared/CatalogForm';
import { SectionCard } from '@/components/shared/StaffPage';
import { InfoTable, InfoCell } from '@/components/shared/MemberPage';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
function Editor({item,options,onClose,onSaved}:{item:Amenity|null;options:Options;onClose:()=>void;onSaved:(text:string)=>void}) {
  const [draft,setDraft]=useState<AmenityInput>({name:item?.name??'',description:item?.description??'',branches:item?.branches.map(({branch_id,quantity})=>({branch_id,quantity}))??[]});
  return <CatalogForm title={item?'Chỉnh sửa tiện ích':'Thêm tiện ích'} onClose={onClose} onSave={async()=>{await catalogApi.saveAmenity(item?.amenity_id??null,draft);onSaved('Đã lưu tiện ích '+draft.name);onClose();}}>
    <CatalogField label="Tên tiện ích" id="amenity-name"><Input id="amenity-name" required maxLength={150} value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})}/></CatalogField>
    <CatalogField label="Mô tả" id="amenity-description"><Input id="amenity-description" maxLength={300} value={draft.description??''} onChange={e=>setDraft({...draft,description:e.target.value})}/></CatalogField>
    <BranchAssignments branches={options.branches} value={draft.branches} quantities onChange={branches=>setDraft({...draft,branches})}/>
    <p className="text-sm text-black/60">Mỗi chi nhánh có số lượng riêng. Bỏ chọn để gỡ tiện ích tại chi nhánh đó.</p>
  </CatalogForm>;
}
export default function AmenitiesPanel() {
  const resource=useResource<Amenity[]>('/amenities'),options=useResource<Options>('/catalog/options');
  const [query,setQuery]=useState('');
  const toast = Toast.useToastManager();
  const notify = (description: string) => { toast.add({ title: "Thành công", description }); };
  const [editor,setEditor]=useState<{item:Amenity|null}|null>(null),[removing,setRemoving]=useState<Amenity|null>(null);
  const reload=()=>{resource.reload();options.reload();};
  const search=query.trim().toLocaleLowerCase('vi');
  const rows=(resource.data??[]).filter(item=>[item.name,item.description??'',String(item.amenity_id)].some(text=>text.toLocaleLowerCase('vi').includes(search)));
  return <><SectionCard title="Tiện ích" description="Danh mục tiện ích và số lượng phân bổ cho từng chi nhánh."
    action={<div className="flex gap-2"><Button size="sm" variant="outline" onClick={reload}>Tải lại</Button><Button size="sm" disabled={!options.data} onClick={()=>setEditor({item:null})}>Thêm tiện ích</Button></div>}>
    <ResourceState loading={resource.loading||options.loading} error={resource.error||options.error} onRetry={reload}/>
    <Input aria-label="Tìm tiện ích" className="mb-4 sm:max-w-sm" placeholder="Tìm mã, tên hoặc mô tả…" value={query} onChange={e=>setQuery(e.target.value)}/>
    <InfoTable headers={['Mã','Tên','Mô tả','Chi nhánh','Số lượng','Thao tác']} centeredColumns={[4]}>
      {rows.map(item=><tr key={item.amenity_id}><InfoCell>{item.amenity_id}</InfoCell><InfoCell>{item.name}</InfoCell><InfoCell>{item.description||'—'}</InfoCell><InfoCell>{item.branches.map(entry=><p key={entry.branch_id} className="leading-6">{options.data?.branches.find(branch=>branch.branch_id===entry.branch_id)?.name??entry.branch_id}</p>)}{!item.branches.length&&'Chưa phân bổ'}</InfoCell><InfoCell>{item.branches.map(entry=><p key={entry.branch_id} className="text-center leading-6 tabular-nums">{entry.quantity}</p>)}{!item.branches.length&&'—'}</InfoCell><InfoCell><div className="flex gap-2"><Button size="sm" variant="outline" disabled={!options.data} onClick={()=>setEditor({item})}>Sửa</Button><Button size="sm" variant="destructive" onClick={()=>setRemoving(item)}>Xóa</Button></div></InfoCell></tr>)}
    </InfoTable>
    {!resource.loading&&!resource.error&&!rows.length&&<p className="py-4 text-sm text-black/60">Không có tiện ích phù hợp.</p>}
  </SectionCard>
  {editor&&options.data&&<Editor item={editor.item} options={options.data} onClose={()=>setEditor(null)} onSaved={notify}/>}
  {removing&&<CatalogForm title="Xóa tiện ích?" actionLabel="Xác nhận xóa" onClose={()=>setRemoving(null)} onSave={async()=>{await catalogApi.deleteAmenity(removing.amenity_id);notify('Đã xóa tiện ích '+removing.name);setRemoving(null);}}><p className="text-sm">Xóa {removing.name} sẽ gỡ tiện ích này khỏi tất cả {removing.branches.length} chi nhánh đang sử dụng. Nếu chỉ gỡ ở một nơi, chọn Sửa và bỏ chọn chi nhánh.</p></CatalogForm>}
  </>;
}
