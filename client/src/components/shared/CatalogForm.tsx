import { selectControlClass as selectClass } from '@/components/ui/form-styles';
import {useEffect,useRef,useState,type FormEvent,type ReactNode} from 'react';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from '@/components/ui/dialog';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {CheckIcon} from '@/icons/check';
import {productApi} from '@/api/products';
import {effectiveStaff,type Branch,type Options} from '@/api/catalog';

export function CatalogForm({title,description,onClose,onSave,disabled=false,actionLabel='Lưu',children}:{title:string;description?:string;onClose:()=>void;onSave:()=>Promise<void>;disabled?:boolean;actionLabel?:string;children:ReactNode}){
 const [busy,setBusy]=useState(false),[error,setError]=useState('');
 const submit=async(event:FormEvent)=>{event.preventDefault();if(busy||disabled)return;setBusy(true);setError('');try{await onSave();}catch(cause){setError(cause instanceof Error?cause.message:'Không lưu được dữ liệu.');}finally{setBusy(false);}};
 return <Dialog open onOpenChange={open=>{if(!open&&!busy)onClose();}}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>{title}</DialogTitle>{description&&<DialogDescription>{description}</DialogDescription>}</DialogHeader><form onSubmit={submit} className="space-y-4"><fieldset disabled={busy} className="space-y-4">{children}</fieldset>{error&&<p role="alert" className="text-sm text-red-600">{error}</p>}<div className="flex justify-end gap-3"><Button type="button" variant="outline" disabled={busy} onClick={onClose}>Hủy</Button><Button type="submit" disabled={busy||disabled}>{busy?'Đang lưu…':actionLabel}</Button></div></form></DialogContent></Dialog>;
}
export function CatalogField({label,id,children}:{label:string;id:string;children:ReactNode}){return <div className="flex flex-col gap-2"><label htmlFor={id} className="block text-sm font-medium leading-5">{label}</label>{children}</div>;}
export function BranchSelect({branches,value,onChange,id='branch-select'}:{branches:Pick<Branch,'branch_id'|'name'>[];value:number;onChange:(id:number)=>void;id?:string}){return <CatalogField label="Chi nhánh" id={id}><select id={id} required value={value||''} onChange={e=>onChange(Number(e.target.value))} className={selectClass}><option value="">Chọn chi nhánh</option>{branches.map(b=><option key={b.branch_id} value={b.branch_id}>{b.name}</option>)}</select></CatalogField>;}
export function StaffSelect({options,branch,value,onChange}:{options:Options|null;branch:number;value:number;onChange:(id:number)=>void}){const staff=(options?.staff??[]).filter(s=>s.branch_id===branch);return <CatalogField label="Nhân viên thực hiện" id="catalog-staff"><select id="catalog-staff" required value={effectiveStaff(options,branch,value)||''} onChange={e=>onChange(Number(e.target.value))} className={selectClass}><option value="">Chọn nhân viên</option>{staff.map(s=><option key={s.staff_id} value={s.staff_id}>{s.full_name} — {s.position}</option>)}</select></CatalogField>;}
export function ImageUploadField({label,id,file,previewUrl,disabled=false,onChoose,onRemove}:{label:string;id:string;file:File|null;previewUrl:string|null;disabled?:boolean;onChoose:(file:File)=>void;onRemove:()=>void}){
 const inputRef=useRef<HTMLInputElement>(null),[dragging,setDragging]=useState(false);
 const choose=(selected?:File)=>{if(selected&&!disabled)onChoose(selected);};
 const preview=previewUrl;
 const extension=(file?.name.split('.').pop()||preview?.split('?')[0].split('.').pop()||'ẢNH').toUpperCase();
 const size=file?(file.size<1024*1024?`${Math.max(1,Math.round(file.size/1024))} KB`:`${(file.size/1024/1024).toFixed(1)} MB`):'Ảnh hiện có';
 const filename=file?.name||decodeURIComponent(preview?.split('/').pop()?.split('?')[0]||'Ảnh đã tải lên');
 return <section className="space-y-3 rounded-xl border border-black/10 p-4">
  <p className="text-sm font-medium text-gray-900">{label}</p>
  {preview?<div className="flex flex-wrap items-center gap-4">
   <div className="flex h-24 w-40 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-black/10 bg-white p-1"><img key={preview} src={preview} alt={`Xem trước ${label.toLocaleLowerCase('vi')}`} className="size-full rounded-lg object-contain"/></div>
   <div className="min-w-0 flex-1 space-y-2">
    <p className="break-all text-sm font-medium text-gray-900">{filename}</p>
    <p className="text-sm text-gray-500">{size} · {extension}</p>
    <div className="flex flex-wrap items-center gap-4">
     <Button type="button" size="sm" variant="outline" disabled={disabled} onClick={()=>inputRef.current?.click()}>Thay đổi ảnh</Button>
     <button type="button" disabled={disabled} onClick={onRemove} className="text-sm text-red-600 hover:text-red-700 disabled:opacity-50">Xóa ảnh</button>
    </div>
   </div>
  </div>:<button type="button" disabled={disabled} aria-label={`Chọn tệp ${label.toLocaleLowerCase('vi')}`}
   onClick={()=>inputRef.current?.click()} onDragEnter={event=>{event.preventDefault();setDragging(true);}} onDragOver={event=>{event.preventDefault();setDragging(true);}} onDragLeave={event=>{event.preventDefault();setDragging(false);}} onDrop={event=>{event.preventDefault();setDragging(false);choose(event.dataTransfer.files?.[0]);}}
   className={`flex min-h-32 w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-lg border border-dashed px-4 py-5 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-black disabled:cursor-not-allowed disabled:opacity-50 ${dragging?'border-black bg-gray-50':'border-gray-300 hover:bg-gray-50'}`}>
   <svg aria-hidden="true" className="size-7 text-gray-600" fill="none" stroke="currentColor" viewBox="0 0 24 24" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M12 16V4m-4 4 4-4 4 4M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3"/></svg>
   <span className="text-sm text-gray-700"><span className="font-medium">Chọn tệp</span> hoặc kéo thả ảnh vào đây</span>
   <span className="text-sm text-gray-500">PNG, JPG, WEBP (tối đa 5 MB)</span>
  </button>}
  <input ref={inputRef} id={id} type="file" aria-label={`Tải lên ${label.toLocaleLowerCase('vi')}`} className="sr-only" accept=".png,.jpg,.jpeg,.webp" disabled={disabled} onChange={event=>{choose(event.target.files?.[0]);event.target.value='';}}/>
  <p className="text-sm text-gray-500"></p>
 </section>;
}
export function ImageInput({value,onChange,onBusy,uploadImage=productApi.uploadImage}:{value:string|null;onChange:(url:string|null)=>void;onBusy:(busy:boolean)=>void;uploadImage?:(file:File)=>Promise<{image_url:string}>}){
 const [error,setError]=useState(''),[file,setFile]=useState<File|null>(null),[previewUrl,setPreviewUrl]=useState<string|null>(null),[busy,setBusy]=useState(false);
 useEffect(()=>()=>{if(previewUrl)URL.revokeObjectURL(previewUrl);},[previewUrl]);
 const upload=async(selected:File)=>{if(selected.size>5*1024*1024){setError('Ảnh tối đa 5 MB.');return;}if((selected.type&&!['image/jpeg','image/png','image/webp'].includes(selected.type))||(!selected.type&&!/\.(jpe?g|png|webp)$/i.test(selected.name))){setError('Chọn ảnh JPG, PNG hoặc WebP.');return;}setFile(selected);setPreviewUrl(URL.createObjectURL(selected));setBusy(true);onBusy(true);setError('');try{onChange((await uploadImage(selected)).image_url);}catch(cause){setError(cause instanceof Error?cause.message:'Không tải được ảnh.');}finally{setBusy(false);onBusy(false);}};
 const remove=()=>{setFile(null);setPreviewUrl(null);onChange(null);setError('');};
 return <div className="space-y-2"><ImageUploadField label="Hình ảnh gói dịch vụ" id="catalog-image-file" file={file} previewUrl={previewUrl||value} disabled={busy} onChoose={selected=>void upload(selected)} onRemove={remove}/><CatalogField label="Đường dẫn ảnh (tùy chọn)" id="catalog-image-url"><Input id="catalog-image-url" className={selectClass} maxLength={2048} placeholder="Nhập URL ảnh hoặc chọn tệp ở trên" value={value??''} onChange={event=>{setFile(null);setPreviewUrl(null);onChange(event.target.value||null);}}/></CatalogField>{error&&<p role="alert" className="text-sm text-red-600">{error}</p>}</div>;
}
export function ResourceState({loading,error,onRetry}:{loading:boolean;error:string;onRetry:()=>void}){return <>{loading&&<p role="status" className="py-4 text-sm text-black/60">Đang tải…</p>}{error&&<div role="alert" className="flex items-center gap-3 py-4 text-sm text-red-600">{error}<Button size="sm" variant="outline" onClick={onRetry}>Thử lại</Button></div>}</>;}
export function BranchAssignments({branches,value,onChange,quantities=false}:{branches:Branch[];value:{branch_id:number;quantity:number}[];onChange:(value:{branch_id:number;quantity:number}[])=>void;quantities?:boolean}) {
  return <AssignmentList title="Chi nhánh sử dụng" items={branches.map(branch=>({id:branch.branch_id,name:branch.name}))}
    value={value.map(entry=>({id:entry.branch_id,quantity:entry.quantity}))}
    onChange={entries=>onChange(entries.map(entry=>({branch_id:entry.id,quantity:entry.quantity})))} quantities={quantities}
    quantityPrefix="tại " emptyMessage="Chưa có chi nhánh để phân bổ."/>;
}
export function AssignmentList({title,items,value,onChange,quantities=false,quantityPrefix='',emptyMessage='Chưa có dữ liệu để chọn.'}:{
  title:string;items:{id:number;name:string}[];value:{id:number;quantity:number}[];
  onChange:(value:{id:number;quantity:number}[])=>void;quantities?:boolean;quantityPrefix?:string;emptyMessage?:string;
}) {
  return <fieldset className="space-y-2">
    <legend className="mb-2 text-sm font-medium">{title}</legend>
    <div className="max-h-64 space-y-1 overflow-y-auto rounded-2xl border border-black/10 p-2 [scrollbar-width:thin]">
      {items.map(branch=>{
        const item=value.find(entry=>entry.id===branch.id);
        const updateQuantity=(quantity:number)=>onChange(value.map(entry=>entry.id===branch.id?{...entry,quantity}:entry));
        return <div key={branch.id} data-branch-assignment={branch.id}
          className={'flex min-h-14 items-center gap-3 rounded-xl border px-3 py-2 transition-colors '+(item?'border-black/10 bg-[#F7F7F7]':'border-transparent hover:bg-[#FAFAFA]')}>
          <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-3 py-1.5 text-sm">
            <input type="checkbox" className="peer sr-only" checked={!!item}
              onChange={event=>onChange(event.target.checked?[...value,{id:branch.id,quantity:1}]:value.filter(entry=>entry.id!==branch.id))}/>
            <span aria-hidden="true" className="flex size-5 shrink-0 items-center justify-center rounded-md border border-black/25 bg-white text-transparent transition-colors peer-checked:border-black peer-checked:bg-black peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-black/25 peer-focus-visible:ring-offset-2 peer-disabled:opacity-40">
              <CheckIcon className="size-3.5" style={{color:'inherit'}}/>
            </span>
            <span className="min-w-0 break-words leading-5">{branch.name}</span>
          </label>
          {quantities&&item&&<div role="group" aria-label={'Số lượng '+quantityPrefix+branch.name}
            className="flex h-9 shrink-0 items-center overflow-hidden rounded-lg border border-black/15 bg-white transition-shadow focus-within:border-black/40 focus-within:ring-2 focus-within:ring-black/10">
            <button type="button" aria-label={'Giảm số lượng '+quantityPrefix+branch.name} disabled={item.quantity<=1}
              onClick={()=>updateQuantity(Math.max(1,item.quantity-1))}
              className="flex size-8 items-center justify-center text-black/60 transition-colors hover:bg-[#F0F0F0] hover:text-black focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-black/40 disabled:cursor-not-allowed disabled:opacity-25">
              <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-3.5"><path d="M3 8h10"/></svg>
            </button>
            <input aria-label={'Số lượng '+quantityPrefix+branch.name} type="number" inputMode="numeric" min={1} max={2147483647} step={1} required
              value={item.quantity||''} onChange={event=>updateQuantity(Number(event.target.value))}
              className="h-8 w-11 min-w-0 border-0 bg-transparent p-0 text-center text-sm font-medium tabular-nums outline-none [appearance:textfield] focus:ring-0 [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"/>
            <button type="button" aria-label={'Tăng số lượng '+quantityPrefix+branch.name} disabled={item.quantity>=2147483647}
              onClick={()=>updateQuantity(Math.min(2147483647,item.quantity+1))}
              className="flex size-8 items-center justify-center text-black/60 transition-colors hover:bg-[#F0F0F0] hover:text-black focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-black/40 disabled:cursor-not-allowed disabled:opacity-25">
              <svg aria-hidden="true" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" className="size-3.5"><path d="M3 8h10M8 3v10"/></svg>
            </button>
          </div>}
        </div>;
      })}
      {!items.length&&<p className="p-3 text-sm text-black/50">{emptyMessage}</p>}
    </div>
  </fieldset>;
}
