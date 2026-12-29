import { selectControlClass } from '@/components/ui/form-styles';
import { cn } from '@/utils';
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
import { memberCode } from '@/api/members';

type DraftLine=InvoiceLineInput&{key:string;name:string;price:number};
type CatalogItem = {
  key: string;
  name: string;
  price: number;
  product_id?: number;
  plan_code?: string;
  stock?: number;
  unavailableReason: string;
};
const normalizeSearch = (value: string) => value.trim().toLocaleLowerCase('vi')
  .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
export default function PointOfSale() {
  const branch=useActiveBranch();
  const options=useResource<Options>('/catalog/options');
  const members=useResource<InvoiceMember[]>('/invoice-members');
  const invoices=useResource<Invoice[]>('/invoices?branch_id='+branch+'&limit=10');
  const products=useProducts(branch);
  const plans=useResource<Plan[]>('/service-plans'),services=useResource<Service[]>('/services');
  const [memberId,setMemberId]=useState(0);
  const [memberQuery,setMemberQuery]=useState('');
  const [itemKey,setItemKey]=useState('');
  const [quantity,setQuantity]=useState(1);
  const [lines,setLines]=useState<DraftLine[]>([]);
  const [selected,setSelected]=useState<Invoice|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const branchOpen=options.data?.branches.some(b=>b.branch_id===branch&&b.status==='Mở cửa')??false;
  const productOptions: CatalogItem[] = products.products.map(p => ({
    key: 'product:' + p.product_id, name: p.name, price: p.price,
    product_id: p.product_id, stock: p.stock_quantity ?? 0,
    unavailableReason: p.status !== 'Đang bán' ? 'Ngừng bán'
      : !branchOpen ? 'Chi nhánh tạm đóng'
      : !p.available ? 'Hết hàng tại chi nhánh' : '',
  }));
  const planOptions: CatalogItem[] = (plans.data ?? []).map(p => ({
    key: 'plan:' + p.plan_code, name: p.name, price: p.price, plan_code: p.plan_code,
    unavailableReason: p.status !== 'Đang bán' ? 'Ngừng bán'
      : !branchOpen ? 'Chi nhánh tạm đóng'
      : !services.data?.some(s => s.service_id === p.service_id && s.branch_ids.includes(branch))
        ? 'Chi nhánh không cung cấp dịch vụ này' : '',
  }));
  const catalog = [...productOptions, ...planOptions];
  const item=catalog.find(p=>p.key===itemKey);
  const search = normalizeSearch(memberQuery);
  const idSearch = search.match(/^(?:hv\s*)?(\d+)$/);
  const matchingMembers = (members.data ?? []).filter(m => !search || (idSearch
    ? m.member_id === Number(idSearch[1])
    : normalizeSearch(m.full_name).includes(search)));
  const exactMember = search && matchingMembers.length===1 &&
    (idSearch || normalizeSearch(matchingMembers[0].full_name)===search) ? matchingMembers[0] : undefined;
  const member=members.data?.find(m=>m.member_id===memberId) ?? exactMember;
  const subtotal=lines.reduce((sum,line)=>sum+line.price*line.quantity,0);
  const discount=Math.round(subtotal*(member?.discount_pct??0))/100;
  const loadError=options.error||members.error||invoices.error||products.error||plans.error||services.error;
  const loading=options.loading||members.loading||invoices.loading||products.loading||plans.loading||services.loading;
  const reload=()=>{options.reload();members.reload();invoices.reload();products.reload();plans.reload();services.reload();};
  return <div className="space-y-6">
    <PageHeading title="Bán hàng" description="Tiếp nhận đơn đặt hàng, lập hóa đơn và xác nhận thanh toán tại chi nhánh."/>
    <BranchSelect branches={options.data?.branches??[]} value={branch} onChange={value=>{selectBranch(value);setItemKey('');setQuantity(1);setLines([]);setSelected(null);setError('');}}/>
    <ResourceState loading={loading} error={loadError} onRetry={reload}/>
    {!loading&&!branchOpen&&<p role="alert" className="text-sm text-red-600">Chi nhánh đang tạm đóng, chưa thể bán hàng.</p>}
    <SectionCard title="Đơn đặt hàng và hóa đơn">
      <InfoTable headers={['Mã hóa đơn','Hội viên','Tổng tiền','Trạng thái','Thao tác']}>
        {(invoices.data??[]).map(invoice=><tr key={invoice.invoice_id} data-invoice-id={invoice.invoice_id}>
          <InfoCell>HD{invoice.invoice_id}</InfoCell><InfoCell>{invoice.member_name} - {invoice.phone}</InfoCell>
          <InfoCell>{money(invoice.total)}</InfoCell><InfoCell><StatusBadge status={invoice.status}/></InfoCell>
          <InfoCell><Button size="sm" variant="outline" onClick={()=>setSelected(invoice)}>{invoice.status==='Chờ thanh toán'?'Xác nhận thanh toán':'Xem'}</Button></InfoCell>
        </tr>)}
      </InfoTable>
      {!loading&&!invoices.data?.length&&<p className="text-sm text-black/60">Chưa có hóa đơn tại chi nhánh này.</p>}
    </SectionCard>
    <SectionCard title="Lập hóa đơn tại quầy">
      <div className="flex flex-col gap-2">
        <label htmlFor="pos-member-search" className="block text-sm font-medium leading-5">Hội viên</label>
        <Input id="pos-member-search" type="search" placeholder="Nhập ID hoặc tên hội viên, ví dụ: HV0001, 1, Nguyễn An"
          className="rounded-lg border border-gray-300 bg-white placeholder:text-gray-400 focus:border-gray-500 focus:ring-gray-200" value={memberQuery}
          disabled={busy || members.loading} autoComplete="off"
          onChange={e=>{setMemberQuery(e.target.value);setMemberId(0);}}
          onKeyDown={e=>{
            if(e.key==='Enter' && !member && search && matchingMembers.length===1){
              e.preventDefault();
              setMemberId(matchingMembers[0].member_id);
              setMemberQuery(memberCode(matchingMembers[0].member_id));
            }
          }}
          aria-describedby="pos-member-result" />
        {search && !member && !members.loading && !members.error && matchingMembers.length>0 && (
          <ul aria-label="Kết quả tìm hội viên" className="max-h-60 divide-y overflow-y-auto rounded-lg border border-gray-200">
            {matchingMembers.slice(0,10).map(m=><li key={m.member_id}>
              <button type="button" disabled={busy} className="w-full px-4 py-3 text-left text-sm hover:bg-gray-100 focus-visible:bg-gray-100 focus-visible:outline-2 focus-visible:outline-gray-500 disabled:opacity-50"
                onClick={()=>{setMemberId(m.member_id);setMemberQuery(memberCode(m.member_id));}}>
                {memberCode(m.member_id)} - {m.full_name} - {m.phone}
              </button>
            </li>)}
          </ul>
        )}
        <p id="pos-member-result" role="status" className="text-sm text-gray-500">
          {members.loading ? 'Đang tải hội viên…' : members.error ? 'Chưa tải được danh sách hội viên.'
            : member ? `Đã chọn: ${memberCode(member.member_id)} - ${member.full_name} - ${member.phone}`
            : !search ? 'Nhập ID hoặc tên để tìm hội viên.'
            : !matchingMembers.length ? 'Không tìm thấy hội viên phù hợp.'
            : matchingMembers.length>10 ? `Tìm thấy ${matchingMembers.length} hội viên, đang hiển thị 10 kết quả. Nhập cụ thể hơn để tìm đúng người.`
            : matchingMembers.length===1 ? 'Bấm vào kết quả hoặc nhấn Enter để chọn hội viên.'
            : 'Bấm vào đúng hội viên trong kết quả tìm kiếm.'}
        </p>
      </div>
      <div className="grid gap-3 md:grid-cols-[1fr_8rem_auto] md:items-end">
        <div className="flex flex-col gap-2"><label htmlFor="pos-item" className="block text-sm font-medium leading-5">Mặt hàng</label>
          <select id="pos-item" disabled={loading || busy || !branchOpen}
            className={cn(selectControlClass, !itemKey && 'text-gray-400')}
            value={itemKey} onChange={e=>{setItemKey(e.target.value);setQuantity(1);setError('');}}>
            <option value="" disabled>Chọn sản phẩm hoặc gói dịch vụ</option>
            <optgroup label="Sản phẩm" className="text-black">
              {!productOptions.length && <option disabled>Chưa có sản phẩm</option>}
              {productOptions.map(p=><option key={p.key} value={p.key} disabled={!!p.unavailableReason}>
                SP{p.product_id} - {p.name} - {money(p.price)} - {p.unavailableReason || ('Còn '+p.stock)}
              </option>)}
            </optgroup>
            <optgroup label="Gói dịch vụ" className="text-black">
              {!planOptions.length && <option disabled>Chưa có gói dịch vụ</option>}
              {planOptions.map(p=><option key={p.key} value={p.key} disabled={!!p.unavailableReason}>
                {p.plan_code} - {p.name} - {money(p.price)}{p.unavailableReason ? ' - '+p.unavailableReason : ''}
              </option>)}
            </optgroup>
          </select>
        </div>
        <div className="flex flex-col gap-2"><label htmlFor="pos-quantity" className="block text-sm font-medium leading-5">Số lượng</label><Input id="pos-quantity" type="number" min={1} max={item?.plan_code?100:2147483647} value={quantity} onChange={e=>setQuantity(Number(e.target.value))}/></div>
        <Button variant="outline" disabled={!item||!!item.unavailableReason||loading||busy||!branchOpen||!Number.isInteger(quantity)||quantity<1} onClick={()=>{
          if(!item||item.unavailableReason||!branchOpen)return;
          const totalQty=quantity+(lines.find(l=>l.key===item.key)?.quantity??0);
          if((item.stock!==undefined&&totalQty>item.stock)||(item.plan_code&&totalQty>100)){setError('Số lượng vượt tồn kho hoặc giới hạn gói.');return;}
          setLines(current=>current.some(l=>l.key===item.key)?current.map(l=>l.key===item.key?{...l,quantity:totalQty}:l):[...current,{...item,quantity}]);setError('');setQuantity(1);
        }}>Thêm vào hóa đơn</Button>
      </div>
      <InfoTable headers={['Mặt hàng','Số lượng','Đơn giá','Thao tác']}>
        {lines.map(line=><tr key={line.key}><InfoCell>{line.name}</InfoCell><InfoCell>{line.quantity}</InfoCell><InfoCell>{money(line.price)}</InfoCell><InfoCell><Button variant="outline" size="sm" disabled={busy} onClick={()=>setLines(current=>current.filter(l=>l.key!==line.key))}>Bỏ dòng</Button></InfoCell></tr>)}
      </InfoTable>
      <p>Ưu đãi {member?.tier_name??'Silver'}: {money(discount)} - Tổng tạm tính: <strong>{money(subtotal-discount)}</strong></p>
      {error&&<p role="alert" className="text-sm text-red-600">{error}</p>}
      <Button disabled={busy||loading||!!loadError} onClick={async()=>{
        if(busy)return;
        if(!branchOpen){setError('Chi nhánh đang tạm đóng, chưa thể lập hóa đơn.');return;}
        if(!member){setError('Nhập đúng ID hoặc tên đầy đủ của hội viên, hoặc chọn hồ sơ trong kết quả tìm kiếm.');return;}
        if(!lines.length){setError('Chọn sản phẩm hoặc gói dịch vụ rồi bấm "Thêm vào hóa đơn" trước khi lưu.');return;}
        setBusy(true);setError('');
        try{const invoice=await invoiceApi.create({branch_id:branch,member_id:member.member_id,lines:lines.map(line=>({product_id:line.product_id,plan_code:line.plan_code,quantity:line.quantity}))});setLines([]);setSelected(invoice);invoices.reload();}
        catch(cause){setError(cause instanceof Error?cause.message:'Không lập được hóa đơn.');reload();}finally{setBusy(false);}
      }}>{busy?'Đang lưu…':'Lưu hóa đơn'}</Button>
    </SectionCard>
    {selected&&<PaymentConfirmation key={selected.invoice_id} initial={selected} onClose={()=>{setSelected(null);invoices.reload();}}/>}
  </div>;
}
