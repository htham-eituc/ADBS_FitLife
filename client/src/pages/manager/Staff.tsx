import {useEffect,useState,type FormEvent} from 'react';
import {staffApi,type Staff,type StaffHistory} from '@/api/staff-pt';
import {request} from '@/api/http';
import {useActiveBranch} from '@/data/active-branch';
import {Button} from '@/components/ui/button';
import {PageHeading,InfoTable,InfoCell} from '@/components/shared/MemberPage';
import {SectionCard} from '@/components/shared/StaffPage';
import {TableRow} from '@/components/ui/table';

const positions=['Quản lý chi nhánh','Lễ tân','Nhân viên bán hàng','HLV'];
type Branch={branch_id:number;name:string};
const today=()=>new Date().toLocaleDateString('sv-SE');
export default function Staff(){
 const activeBranch=useActiveBranch();
 const [rows,setRows]=useState<Staff[]>([]),[branches,setBranches]=useState<Branch[]>([]),[selected,setSelected]=useState<Staff|null>(null),[history,setHistory]=useState<StaffHistory|null>(null);
 const [mode,setMode]=useState<'create'|'edit'|'transfer'|'end'|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const [form,setForm]=useState({full_name:'',phone:'',position:'HLV',branch_id:activeBranch,start_date:today(),base_salary:'',effective_date:today(),end_date:today()});
 const load=()=>staffApi.list().then(setRows).catch(e=>setError(e.message));
 useEffect(()=>{load();request<Branch[]>('/pt/branches').then(setBranches).catch(()=>{});},[]);
 useEffect(()=>{if(selected)staffApi.history(selected.staff_id).then(setHistory).catch(e=>setError(e.message));},[selected]);
 const open=(next:typeof mode,row?:Staff)=>{setMode(next);setError('');setHistory(null);if(row){setSelected(row);setForm({full_name:row.full_name,phone:row.phone,position:row.position??'HLV',branch_id:row.branch_id??activeBranch,start_date:today(),base_salary:'',effective_date:today(),end_date:today()});}else{setSelected(null);setForm({full_name:'',phone:'',position:'HLV',branch_id:activeBranch,start_date:today(),base_salary:'',effective_date:today(),end_date:today()});}};
 const submit=async(e:FormEvent)=>{e.preventDefault();if(busy||!mode)return;setBusy(true);setError('');try{
  if(mode==='create')await staffApi.create({full_name:form.full_name,phone:form.phone,position:form.position,branch_id:form.branch_id,start_date:form.start_date,base_salary:Number(form.base_salary)});
  if(mode==='edit'&&selected)await staffApi.update(selected.staff_id,{full_name:form.full_name,phone:form.phone,base_salary:form.base_salary?Number(form.base_salary):null,effective_date:form.base_salary?form.effective_date:null});
  if(mode==='transfer'&&selected)await staffApi.transfer(selected.staff_id,{branch_id:form.branch_id,position:form.position,start_date:form.start_date});
  if(mode==='end'&&selected)await staffApi.end(selected.staff_id,form.end_date);
  setMode(null);setSelected(null);await load();
 }catch(cause){setError(cause instanceof Error?cause.message:'Không lưu được.');}finally{setBusy(false);}};
 const remove=async(row:Staff)=>{if(!window.confirm(`Xóa hồ sơ ${row.full_name}? Chỉ hồ sơ chưa có giao dịch được xóa.`))return;try{await staffApi.remove(row.staff_id);await load();}catch(e){setError(e instanceof Error?e.message:'Không xóa được.');}};
 return <div className="space-y-6"><PageHeading title="Nhân sự" description="Hồ sơ, phân công và điều chuyển nhân viên." action={<Button onClick={()=>open('create')}>Thêm nhân viên</Button>}/>
 {error&&<p role="alert" className="text-red-600">{error}</p>}
 <SectionCard title="Nhân viên"><InfoTable headers={['Mã','Họ tên','Điện thoại','Chức vụ','Chi nhánh','Lương cơ bản','']}>{rows.map(row=><TableRow key={row.staff_id}><InfoCell>{row.staff_id}</InfoCell><InfoCell>{row.full_name}</InfoCell><InfoCell>{row.phone}</InfoCell><InfoCell>{row.position??'Đã nghỉ'}</InfoCell><InfoCell>{row.branch_name??'—'}</InfoCell><InfoCell>{row.base_salary?.toLocaleString('vi-VN')??'—'}</InfoCell><InfoCell><div className="flex flex-wrap gap-1"><Button size="sm" variant="outline" onClick={()=>{setSelected(row);setMode(null);}}>Xem</Button><Button size="sm" variant="outline" onClick={()=>open('edit',row)}>Sửa</Button>{row.position&&<><Button size="sm" variant="outline" onClick={()=>open('transfer',row)}>Điều chuyển</Button><Button size="sm" variant="outline" onClick={()=>open('end',row)}>Nghỉ việc</Button></>}<Button size="sm" variant="ghost" onClick={()=>remove(row)}>Xóa</Button></div></InfoCell></TableRow>)}</InfoTable></SectionCard>
 {selected&&!mode&&<SectionCard title={`Lịch sử: ${selected.full_name}`}><Button variant="outline" onClick={()=>setSelected(null)}>Đóng</Button><h3 className="mt-4 font-medium">Phân công</h3><ul>{history?.assignments.map(a=><li key={a.start_date}>{a.start_date} – {a.end_date??'hiện tại'}: {a.position}, {a.branch_name}</li>)}</ul><h3 className="mt-4 font-medium">Lương</h3><ul>{history?.salaries.map(s=><li key={s.effective_date}>{s.effective_date}: {s.base_salary.toLocaleString('vi-VN')} ₫</li>)}</ul></SectionCard>}
 {mode&&<SectionCard title={{create:'Thêm nhân viên',edit:'Sửa hồ sơ',transfer:'Điều chuyển',end:'Ghi nhận nghỉ việc'}[mode]}><form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
 {(mode==='create'||mode==='edit')&&<><label>Họ tên<input className="block w-full rounded border p-2" required value={form.full_name} onChange={e=>setForm({...form,full_name:e.target.value})}/></label><label>Điện thoại<input className="block w-full rounded border p-2" required value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})}/></label><label>Lương cơ bản {mode==='edit'&&'(để trống nếu không đổi)'}<input className="block w-full rounded border p-2" type="number" min="1" required={mode==='create'} value={form.base_salary} onChange={e=>setForm({...form,base_salary:e.target.value})}/></label>{mode==='edit'&&<label>Ngày hiệu lực lương<input className="block w-full rounded border p-2" type="date" value={form.effective_date} onChange={e=>setForm({...form,effective_date:e.target.value})}/></label>}</>}
 {(mode==='create'||mode==='transfer')&&<><label>Chức vụ<select className="block w-full rounded border p-2" value={form.position} onChange={e=>setForm({...form,position:e.target.value})}>{positions.map(p=><option key={p}>{p}</option>)}</select></label><label>Chi nhánh<select className="block w-full rounded border p-2" value={form.branch_id} onChange={e=>setForm({...form,branch_id:Number(e.target.value)})}>{branches.map(b=><option key={b.branch_id} value={b.branch_id}>{b.name}</option>)}</select></label><label>Ngày bắt đầu<input className="block w-full rounded border p-2" type="date" required value={form.start_date} onChange={e=>setForm({...form,start_date:e.target.value})}/></label></>}
 {mode==='end'&&<label>Ngày nghỉ<input className="block w-full rounded border p-2" type="date" required value={form.end_date} onChange={e=>setForm({...form,end_date:e.target.value})}/></label>}
 <div className="flex gap-2 sm:col-span-2"><Button type="submit" disabled={busy}>Lưu</Button><Button type="button" variant="outline" onClick={()=>setMode(null)}>Đóng</Button></div></form></SectionCard>}
 </div>;
}
