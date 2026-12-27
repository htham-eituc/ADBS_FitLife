import { selectControlClass as selectClass } from '@/components/ui/form-styles';
import {useState} from 'react';
import {catalogApi,type Plan,type PlanInput,type Service} from '@/api/catalog';
import {useResource} from '@/hooks/use-resource';
import {CatalogForm,CatalogField,ImageInput,ResourceState} from '@/components/shared/CatalogForm';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {InfoTable,InfoCell} from '@/components/shared/MemberPage';
import {SectionCard,StatusBadge} from '@/components/shared/StaffPage';
import {money} from '@/data/member';
const writable=(item:Plan):PlanInput=>({service_id:item.service_id,name:item.name,price:item.price,status:item.status,image_url:item.image_url,duration_months:item.duration_months,session_count:item.session_count});
function Editor({item,services,onClose}:{item:Plan|null;services:Service[];onClose:()=>void}){
 const [draft,setDraft]=useState<PlanInput>(item?writable(item):{service_id:services[0]?.service_id??0,name:'',price:0,status:'Đang bán',image_url:null,duration_months:services[0]?.name==='Spa'?null:3,session_count:services[0]?.name==='PT'?10:null});
 const [uploading,setUploading]=useState(false);
 const type=services.find(s=>s.service_id===draft.service_id)?.name,locked=!!item?.usage_count;
 return <CatalogForm title={item?'Chỉnh sửa gói dịch vụ':'Thêm gói dịch vụ'} description={item?'Mã gói: '+item.plan_code:'Mã gói được sinh tự động.'} onClose={onClose} disabled={uploading||!services.length} onSave={async()=>{await catalogApi.savePlan(item?.plan_code??null,draft);onClose();}}>
  <CatalogField label="Tên gói" id="plan-name"><Input id="plan-name" className={selectClass} required maxLength={150} value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})}/></CatalogField>
  <CatalogField label="Loại dịch vụ" id="plan-service"><select id="plan-service" className={selectClass} required value={draft.service_id} disabled={locked} onChange={e=>{const service_id=Number(e.target.value),name=services.find(s=>s.service_id===service_id)?.name;setDraft({...draft,service_id,duration_months:name==='Spa'?null:3,session_count:name==='PT'?10:null});}}>{services.map(s=><option key={s.service_id} value={s.service_id}>{s.name}</option>)}</select></CatalogField>
  <CatalogField label="Giá bán (VNĐ)" id="plan-price"><Input id="plan-price" className={selectClass} type="number" min="0.01" step="0.01" required value={draft.price||''} onChange={e=>setDraft({...draft,price:Number(e.target.value)})}/></CatalogField>
  {type==='PT'&&<CatalogField label="Thời hạn (tháng)" id="plan-months"><Input id="plan-months" type="number" min={1} max={2147483647} step={1} required className={selectClass} disabled={locked} value={draft.duration_months??''} onChange={e=>setDraft({...draft,duration_months:Number(e.target.value)})}/></CatalogField>}
  {type!=='Spa'&&type!=='PT'&&<CatalogField label="Thời hạn" id="plan-months"><select id="plan-months" required className={selectClass} disabled={locked} value={draft.duration_months??3} onChange={e=>setDraft({...draft,duration_months:Number(e.target.value)})}>{[3,6,12].map(n=><option key={n} value={n}>{n} tháng</option>)}</select></CatalogField>}
  {type==='PT'&&<CatalogField label="Số buổi PT" id="plan-sessions"><Input id="plan-sessions" className={selectClass} type="number" min={1} step={1} required disabled={locked} value={draft.session_count??''} onChange={e=>setDraft({...draft,session_count:Number(e.target.value)})}/></CatalogField>}
  {type==='Spa'&&<p className="text-sm text-black/60">Vé Spa 1 lượt, không có thời hạn sử dụng.</p>}
  {locked&&<p className="text-sm text-black/60">Gói đã được mua: giữ nguyên loại, thời hạn và số buổi để không thay đổi quyền lợi cũ.</p>}
  <CatalogField label="Trạng thái" id="plan-status"><select id="plan-status" className={selectClass} value={draft.status} onChange={e=>setDraft({...draft,status:e.target.value})}><option>Đang bán</option><option>Ngừng bán</option></select></CatalogField>
  <ImageInput value={draft.image_url} onChange={image_url=>setDraft({...draft,image_url})} onBusy={setUploading}/>
 </CatalogForm>;
}
export default function PlansPanel(){
 const resource=useResource<Plan[]>('/service-plans'),services=useResource<Service[]>('/services');
 const [query,setQuery]=useState(''),[editor,setEditor]=useState<{item:Plan|null}|null>(null),[action,setAction]=useState<{item:Plan;remove:boolean}|null>(null);
 const [status,setStatus]=useState('Đang bán');
 const rows=(resource.data??[]).filter(p=>(!status||p.status===status)&&(p.name+' '+p.plan_code+' '+p.service_name).toLocaleLowerCase('vi').includes(query.trim().toLocaleLowerCase('vi')));
 return <><SectionCard title="Gói dịch vụ" description="Các gói bán cho hội viên, đọc và lưu trực tiếp từ database." action={<Button size="sm" disabled={resource.loading||!services.data?.length} onClick={()=>setEditor({item:null})}>Thêm gói dịch vụ</Button>}>
  <ResourceState loading={resource.loading||services.loading} error={resource.error||services.error} onRetry={()=>{resource.reload();services.reload();}}/>
  <Input aria-label="Tìm gói dịch vụ" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Tìm tên, loại hoặc mã gói" className="mb-4"/>
  <CatalogField label="Trạng thái" id="catalog-plan-status"><select id="catalog-plan-status" className={selectClass+' mb-4'} value={status} onChange={event=>setStatus(event.target.value)}><option value="Đang bán">Đang bán</option><option value="Ngừng bán">Ngừng bán</option><option value="">Tất cả trạng thái</option></select></CatalogField>
  <InfoTable headers={['Ảnh','Mã gói','Tên','Loại','Thời hạn','Số buổi/lượt','Giá','Trạng thái','Thao tác']}>{rows.map(item=><tr key={item.plan_code} data-plan-code={item.plan_code}><InfoCell>{item.image_url?<img src={item.image_url} alt="" className="size-12 rounded-lg object-cover"/>:'—'}</InfoCell><InfoCell>{item.plan_code}</InfoCell><InfoCell>{item.name}</InfoCell><InfoCell>{item.service_name}</InfoCell><InfoCell>{item.duration_months?item.duration_months+' tháng':'Không hạn'}</InfoCell><InfoCell>{item.service_name==='Spa'?1:item.session_count??'—'}</InfoCell><InfoCell>{money(item.price)}</InfoCell><InfoCell><StatusBadge status={item.status}/></InfoCell><InfoCell><div className="flex gap-2"><Button size="sm" variant="outline" onClick={()=>setEditor({item})}>Chỉnh sửa</Button><Button size="sm" variant="outline" disabled={item.status==='Ngừng bán'} onClick={()=>setAction({item,remove:false})}>Ngừng bán</Button><Button size="sm" variant="destructive" disabled={item.usage_count>0} onClick={()=>setAction({item,remove:true})}>Xóa</Button></div></InfoCell></tr>)}</InfoTable>
 </SectionCard>{editor&&services.data&&<Editor item={editor.item} services={services.data} onClose={()=>setEditor(null)}/>} {action&&<CatalogForm actionLabel={action.remove?'Xác nhận xóa':'Xác nhận ngừng bán'} title={action.remove?'Xóa gói dịch vụ?':'Ngừng bán gói?'} onClose={()=>setAction(null)} onSave={async()=>{if(action.remove)await catalogApi.deletePlan(action.item.plan_code);else await catalogApi.savePlan(action.item.plan_code,{...writable(action.item),status:'Ngừng bán'});setAction(null);}}><p className="text-sm">{action.item.name}. Gói đã được mua chỉ được ngừng bán; quyền lợi và lịch sử cũ được giữ nguyên.</p></CatalogForm>}</>;
}
