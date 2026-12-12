import {useState} from 'react';
import {catalogApi,type Service,type ServiceInput,type Options} from '@/api/catalog';
import {useResource} from '@/hooks/use-resource';
import {CatalogForm,CatalogField,BranchAssignments,ImageInput,ResourceState,selectClass} from '@/components/shared/CatalogForm';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {InfoTable,InfoCell} from '@/components/shared/MemberPage';
import {SectionCard} from '@/components/shared/StaffPage';
const TYPES=['Gym','Yoga','GroupX','PT','Spa'];
function Editor({item,services,options,onClose}:{item:Service|null;services:Service[];options:Options;onClose:()=>void}){
 const available=TYPES.filter(name=>name===item?.name||!services.some(s=>s.name===name));
 const [draft,setDraft]=useState<ServiceInput>({name:item?.name??available[0]??'Gym',description:item?.description??'',image_url:item?.image_url??null,branch_ids:item?.branch_ids??[]});
 const [uploading,setUploading]=useState(false);
 const removedBranches=(item?.branch_ids??[]).filter(id=>!draft.branch_ids.includes(id));
 const warn=removedBranches.length>0&&(item?.active_member_count??0)>0;
 return <CatalogForm title={item?'Chỉnh sửa loại dịch vụ':'Thêm loại dịch vụ'} onClose={onClose} disabled={uploading} onSave={async()=>{await catalogApi.saveService(item?.service_id??null,draft);onClose();}}>
  <CatalogField label="Loại dịch vụ" id="service-name"><select id="service-name" className={selectClass} required disabled={!!item?.plan_count} value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})}>{available.map(name=><option key={name}>{name}</option>)}</select></CatalogField>
  <CatalogField label="Mô tả" id="service-description"><Input id="service-description" maxLength={300} value={draft.description??''} onChange={e=>setDraft({...draft,description:e.target.value})}/></CatalogField>
  <ImageInput uploadImage={catalogApi.uploadServiceImage} value={draft.image_url} onChange={image_url=>setDraft({...draft,image_url})} onBusy={setUploading}/>
  {warn&&<div className="space-y-2 rounded-xl border border-amber-300 p-3 text-sm"><p>Dịch vụ đang có {item?.active_member_count} hội viên có gói còn hiệu lực. Gỡ khỏi {removedBranches.length} chi nhánh không hủy gói của hội viên.</p><label className="flex items-start gap-2"><input type="checkbox" required checked={!!draft.confirm_service_removal} onChange={e=>setDraft({...draft,confirm_service_removal:e.target.checked})}/>Tôi đã đọc cảnh báo và xác nhận gỡ dịch vụ.</label></div>}
  <BranchAssignments branches={options.branches} value={draft.branch_ids.map(branch_id=>({branch_id,quantity:1}))} onChange={values=>setDraft({...draft,confirm_service_removal:false,branch_ids:values.map(v=>v.branch_id)})}/>
 </CatalogForm>;
}
export default function ServicesPanel(){
 const resource=useResource<Service[]>('/services'),options=useResource<Options>('/catalog/options');
 const [editor,setEditor]=useState<{item:Service|null}|null>(null),[removing,setRemoving]=useState<Service|null>(null);
 const services=resource.data??[],full=TYPES.every(name=>services.some(s=>s.name===name));
 return <><SectionCard title="Loại dịch vụ" description="Gym, Yoga, GroupX, PT và Spa theo đặc tả. Chọn chi nhánh cung cấp từng loại. Danh mục gói tập do phần Hội viên và Gói dịch vụ quản lý." action={<Button size="sm" disabled={full||resource.loading||!options.data} onClick={()=>setEditor({item:null})}>Thêm loại dịch vụ</Button>}>
  <ResourceState loading={resource.loading||options.loading} error={resource.error||options.error} onRetry={()=>{resource.reload();options.reload();}}/>
  {full&&<p className="mb-4 text-sm text-black/60">Đã có đủ 5 loại dịch vụ. Bạn có thể sửa thông tin hoặc thêm gói dịch vụ mới.</p>}
  <InfoTable headers={['Ảnh','Loại','Mô tả','Chi nhánh','Số gói / Hội viên còn hiệu lực','Thao tác']}>{services.map(item=><tr key={item.service_id} data-service-id={item.service_id}><InfoCell>{item.image_url?<img src={item.image_url} alt="" className="size-12 rounded-lg object-cover"/>:'—'}</InfoCell><InfoCell>{item.name}</InfoCell><InfoCell>{item.description}</InfoCell><InfoCell>{item.branch_ids.map(id=>options.data?.branches.find(b=>b.branch_id===id)?.name??id).join(', ')||'Chưa chọn chi nhánh'}</InfoCell><InfoCell>{item.plan_count} gói · {item.active_member_count} hội viên</InfoCell><InfoCell><div className="flex gap-2"><Button size="sm" variant="outline" disabled={!options.data} onClick={()=>setEditor({item})}>Chỉnh sửa</Button><Button size="sm" variant="destructive" disabled={item.plan_count>0} onClick={()=>setRemoving(item)}>Xóa</Button></div></InfoCell></tr>)}</InfoTable>
 </SectionCard>{editor&&options.data&&<Editor item={editor.item} services={services} options={options.data} onClose={()=>setEditor(null)}/>} {removing&&<CatalogForm actionLabel="Xác nhận xóa" title="Xóa loại dịch vụ?" description={'Gỡ '+removing.name+' khỏi các chi nhánh. Chỉ xóa được loại chưa có gói.'} onClose={()=>setRemoving(null)} onSave={async()=>{await catalogApi.deleteService(removing.service_id);setRemoving(null);}}><p className="text-sm">Mã dịch vụ được database quản lý tự động.</p></CatalogForm>}</>;
}
