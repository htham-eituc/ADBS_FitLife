import { useState } from 'react';
import { invoiceApi, type Invoice, type InvoiceMember, type InvoiceLineInput } from '@/api/invoices';
import type { Options, Plan, Service } from '@/api/catalog';
import { useResource } from '@/hooks/use-resource';
import { useProducts } from '@/hooks/use-products';
import { useActiveBranch, selectBranch } from '@/data/active-branch';
import { BranchSelect, ResourceState } from '@/components/shared/CatalogForm';
import { PageHeading, InfoTable, InfoCell } from '@/components/shared/MemberPage';
import { SectionCard, StatusBadge } from '@/components/shared/StaffPage';
import PaymentConfirmation from '@/components/shared/PaymentConfirmation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { money } from '@/data/member';

type DraftLine=InvoiceLineInput&{key:string;name:string;price:number};
export default function PointOfSale() {
  const branch=useActiveBranch();
  const options=useResource<Options>('/catalog/options');
  const members=useResource<InvoiceMember[]>('/invoice-members');
  const invoices=useResource<Invoice[]>('/invoices?branch_id='+branch);
  const products=useProducts(branch);
  const plans=useResource<Plan[]>('/service-plans'),services=useResource<Service[]>('/services');
  const [memberId,setMemberId]=useState(0);
  const [itemKey,setItemKey]=useState('');
  const [quantity,setQuantity]=useState(1);
  const [lines,setLines]=useState<DraftLine[]>([]);
  const [selected,setSelected]=useState<Invoice|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const branchOpen=options.data?.branches.some(b=>b.branch_id===branch&&b.status==='Mở cửa')??false;
  const catalog=[...products.products.filter(p=>p.available).map(p=>({key:'product:'+p.product_id,name:p.name,price:p.price,product_id:p.product_id,plan_code:undefined as string|undefined,stock:p.stock_quantity??0})),
    ...(plans.data??[]).filter(p=>branchOpen&&p.status==='Đang bán'&&services.data?.some(s=>s.service_id===p.service_id&&s.branch_ids.includes(branch)))
      .map(p=>({key:'plan:'+p.plan_code,name:p.name,price:p.price,plan_code:p.plan_code,product_id:undefined as number|undefined,stock:undefined as number|undefined}))];
  const item=catalog.find(p=>p.key===itemKey);
  const member=members.data?.find(m=>m.member_id===memberId);
  const subtotal=lines.reduce((sum,line)=>sum+line.price*line.quantity,0);
  const discount=Math.round(subtotal*(member?.discount_pct??0))/100;
  const loadError=options.error||members.error||invoices.error||products.error||plans.error||services.error;
  const loading=options.loading||members.loading||invoices.loading||products.loading||plans.loading||services.loading;
  const reload=()=>{options.reload();members.reload();invoices.reload();products.reload();plans.reload();services.reload();};
  return <div className="space-y-6">
    <PageHeading title="Bán hàng" description="Tiếp nhận đơn đặt hàng, lập hóa đơn và xác nhận thanh toán tại chi nhánh."/>
    <BranchSelect branches={options.data?.branches??[]} value={branch} onChange={value=>{selectBranch(value);setLines([]);setSelected(null);setError('');}}/>
    <ResourceState loading={loading} error={loadError} onRetry={reload}/>
    {!loading&&!branchOpen&&<p role="alert" className="text-sm text-red-600">Chi nhánh đang tạm đóng, chưa thể bán hàng.</p>}
    <SectionCard title="Đơn đặt hàng và hóa đơn">
      <InfoTable headers={['Mã hóa đơn','Hội viên','Tổng tiền','Trạng thái','Thao tác']}>
        {(invoices.data??[]).map(invoice=><tr key={invoice.invoice_id} data-invoice-id={invoice.invoice_id}>
          <InfoCell>HD{invoice.invoice_id}</InfoCell><InfoCell>{invoice.member_name} — {invoice.phone}</InfoCell>
          <InfoCell>{money(invoice.total)}</InfoCell><InfoCell><StatusBadge status={invoice.status}/></InfoCell>
          <InfoCell><Button size="sm" variant="outline" onClick={()=>setSelected(invoice)}>{invoice.status==='Chờ thanh toán'?'Xác nhận thanh toán':'Xem'}</Button></InfoCell>
        </tr>)}
      </InfoTable>
      {!loading&&!invoices.data?.length&&<p className="text-sm text-black/60">Chưa có hóa đơn tại chi nhánh này.</p>}
    </SectionCard>
    <SectionCard title="Lập hóa đơn tại quầy">
      <label htmlFor="pos-member" className="text-sm font-medium">Hội viên</label>
      <select id="pos-member" className="w-full rounded-lg border p-3" value={memberId} onChange={e=>setMemberId(Number(e.target.value))}>
        <option value={0}>Chọn hội viên trong database</option>
        {members.data?.map(m=><option key={m.member_id} value={m.member_id}>{m.full_name} — {m.phone}</option>)}
      </select>
      <div className="grid gap-3 md:grid-cols-[1fr_8rem_auto] md:items-end">
        <div><label htmlFor="pos-item" className="text-sm font-medium">Mặt hàng</label><select id="pos-item" className="w-full rounded-lg border p-3" value={itemKey} onChange={e=>setItemKey(e.target.value)}>
          <option value="">Chọn sản phẩm hoặc gói</option>{catalog.map(p=><option key={p.key} value={p.key}>{p.product_id??p.plan_code} — {p.name} — {money(p.price)}{p.stock===undefined?'':' — Còn '+p.stock}</option>)}
        </select></div>
        <div><label htmlFor="pos-quantity" className="text-sm font-medium">Số lượng</label><Input id="pos-quantity" type="number" min={1} max={item?.plan_code?100:2147483647} value={quantity} onChange={e=>setQuantity(Number(e.target.value))}/></div>
        <Button variant="outline" disabled={!item||loading||!Number.isInteger(quantity)||quantity<1} onClick={()=>{
          if(!item)return;
          const totalQty=quantity+(lines.find(l=>l.key===item.key)?.quantity??0);
          if((item.stock!==undefined&&totalQty>item.stock)||(item.plan_code&&totalQty>100)){setError('Số lượng vượt tồn kho hoặc giới hạn gói.');return;}
          setLines(current=>current.some(l=>l.key===item.key)?current.map(l=>l.key===item.key?{...l,quantity:totalQty}:l):[...current,{...item,quantity}]);setError('');setQuantity(1);
        }}>Thêm vào hóa đơn</Button>
      </div>
      <InfoTable headers={['Mặt hàng','Số lượng','Đơn giá','Thao tác']}>
        {lines.map(line=><tr key={line.key}><InfoCell>{line.name}</InfoCell><InfoCell>{line.quantity}</InfoCell><InfoCell>{money(line.price)}</InfoCell><InfoCell><Button variant="outline" size="sm" onClick={()=>setLines(current=>current.filter(l=>l.key!==line.key))}>Bỏ dòng</Button></InfoCell></tr>)}
      </InfoTable>
      <p>Ưu đãi {member?.tier_name??'Silver'}: {money(discount)} · Tổng tạm tính: <strong>{money(subtotal-discount)}</strong></p>
      {error&&<p role="alert" className="text-sm text-red-600">{error}</p>}
      <Button disabled={busy||loading||!branchOpen||!lines.length||!memberId} onClick={async()=>{
        if(busy)return;setBusy(true);setError('');
        try{const invoice=await invoiceApi.create({branch_id:branch,member_id:memberId,lines:lines.map(line=>({product_id:line.product_id,plan_code:line.plan_code,quantity:line.quantity}))});setLines([]);setSelected(invoice);}
        catch(cause){setError(cause instanceof Error?cause.message:'Không lập được hóa đơn.');reload();}finally{setBusy(false);}
      }}>{busy?'Đang lưu…':'Lưu hóa đơn'}</Button>
    </SectionCard>
    {selected&&<PaymentConfirmation key={selected.invoice_id} initial={selected} onClose={()=>{setSelected(null);invoices.reload();}}/>}
  </div>;
}
